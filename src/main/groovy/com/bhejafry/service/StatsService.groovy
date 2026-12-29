package com.bhejafry.service

import com.bhejafry.catalog.Category
import com.bhejafry.catalog.GameCatalog
import com.bhejafry.catalog.GameDef
import com.bhejafry.catalog.Skill
import com.bhejafry.config.AppProperties
import com.bhejafry.domain.GameProgressRepository
import com.bhejafry.domain.PlaySession
import com.bhejafry.domain.PlaySessionRepository
import org.springframework.stereotype.Service

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

/**
 * Bheja Score maths. Each game's recent form = mean of the best 3 of its last 10 plays, normalised to 0–1000
 * (score / scoreScale * 800, capped). Categories and skills average the games that feed them; the Bheja Score
 * averages the categories the user has played.
 */
@Service
class StatsService {
    private final PlaySessionRepository sessions
    private final GameProgressRepository progressRepo
    private final GameCatalog catalog
    private final AppProperties props

    StatsService(PlaySessionRepository sessions, GameProgressRepository progressRepo, GameCatalog catalog, AppProperties props) {
        this.sessions = sessions
        this.progressRepo = progressRepo
        this.catalog = catalog
        this.props = props
    }

    LocalDate today() { LocalDate.now(props.zoneId()) }

    java.time.ZoneId zone() { props.zoneId() }

    List<PlaySession> finished(Long userId) { sessions.findByUserIdAndFinishedAtIsNotNullOrderByFinishedAtAsc(userId) }

    // ---------- streaks ----------
    // Streak freeze: inside a streak, one missed day per calendar week (Mon–Sun) is forgiven automatically.
    // A freeze keeps the streak alive but doesn't add to it (the streak counts days actually played).
    // Today never counts as missed: it is still open until midnight.

    private static LocalDate weekOf(LocalDate d) { d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)) }

    /** Days strictly between a and b. */
    private static List<LocalDate> between(LocalDate a, LocalDate b) {
        List<LocalDate> out = []
        for (LocalDate d = a.plusDays(1); d.isBefore(b); d = d.plusDays(1)) out << d
        out
    }

    /** A gap can be bridged if it has at most one missed day per week and those weeks haven't used their freeze yet. */
    private static boolean canFreeze(List<LocalDate> gap, Set<LocalDate> frozen) {
        if (gap.isEmpty()) return true
        Set<LocalDate> usedWeeks = frozen.collect { weekOf(it) } as Set
        Map<LocalDate, List<LocalDate>> byWeek = gap.groupBy { weekOf(it) }
        byWeek.every { wk, ds -> ds.size() == 1 && !(wk in usedWeeks) }
    }

    static Map streakInfo(Collection<LocalDate> days, LocalDate today) {
        List<LocalDate> sorted = ((days ?: []).findAll { it != null && !it.isAfter(today) } as Set).sort()
        int best = 0, run = 0
        Set<LocalDate> frozen = [] as Set
        LocalDate prev = null
        for (LocalDate d : sorted) {
            List<LocalDate> gap = prev == null ? null : between(prev, d)
            if (gap != null && canFreeze(gap, frozen)) { run++; frozen.addAll(gap) }
            else { run = 1; frozen = [] as Set }
            best = Math.max(best, run)
            prev = d
        }
        int current = 0
        if (prev != null) {
            List<LocalDate> trailing = between(prev, today)    // missed days after the last play, up to yesterday
            if (canFreeze(trailing, frozen)) { current = run; frozen.addAll(trailing) }
        }
        if (current == 0) frozen = [] as Set
        LocalDate week = weekOf(today)
        boolean usedThisWeek = frozen.any { !it.isBefore(week) }
        boolean playedToday = prev == today
        [
            current: current, best: best,
            frozenDays: frozen.sort()*.toString(),
            freezeUsedThisWeek: usedThisWeek,
            playedToday: playedToday,
            // not played yet today and missing today would end the streak (this week's freeze is gone)
            atRisk: current > 0 && !playedToday && usedThisWeek,
        ]
    }

    static int currentStreak(Collection<LocalDate> days, LocalDate today) { streakInfo(days, today).current as int }

    static int bestStreak(Collection<LocalDate> days) {
        List<LocalDate> d = (days ?: []).findAll { it != null }
        d ? streakInfo(d, (d as List<LocalDate>).max()).best as int : 0
    }

    // ---------- scores ----------
    static int normalise(GameDef g, int score) {
        Math.min(1000, Math.round(score / (double) Math.max(1, g.scoreScale) * 800) as int)
    }

    /** gameId -> 0..1000 recent form, using only plays on or before `upTo` */
    Map<String, Integer> gameForm(List<PlaySession> all, LocalDate upTo = null) {
        Map<String, Integer> out = [:]
        all.findAll { upTo == null || !it.playDate.isAfter(upTo) }
           .groupBy { it.gameId }
           .each { String gameId, List<PlaySession> plays ->
               GameDef g = catalog.find(gameId)
               if (g == null || !g.countsForScore()) return
               List<Integer> lastTen = plays.takeRight(10).collect { normalise(g, it.score ?: 0) }
               List<Integer> top = lastTen.sort(false).reverse().take(3)
               out[gameId] = Math.round(top.sum(0) / top.size()) as int
           }
        out
    }

    Map<Category, Integer> categoryScores(Map<String, Integer> form) {
        Category.scored().collectEntries { Category c ->
            List<Integer> vals = catalog.inCategory(c).findResults { form[it.id] }
            [c, vals ? Math.round(vals.sum(0) / vals.size()) as int : 0]
        }
    }

    Map<Skill, Integer> skillScores(Map<String, Integer> form) {
        Skill.values().collectEntries { Skill s ->
            double total = 0, weight = 0
            form.each { gameId, v ->
                List<Skill> skills = catalog.find(gameId).skills
                int idx = skills.indexOf(s)
                if (idx < 0) return
                double w = idx == 0 ? 1.0 : 0.5
                total += v * w; weight += w
            }
            [s, weight ? Math.round(total / weight) as int : 0]
        }
    }

    int bhejaScore(Map<String, Integer> form) {
        Map<Category, Integer> cats = categoryScores(form)
        List<Integer> played = Category.scored().findAll { c -> catalog.inCategory(c).any { form.containsKey(it.id) } }.collect { cats[it] }
        played ? Math.round(played.sum(0) / played.size()) as int : 0
    }

    // ---------- summaries ----------
    Map summary(Long userId) {
        List<PlaySession> all = finished(userId)
        LocalDate today = today()
        Map st = streakInfo(all*.playDate, today)
        [bhejaScore: bhejaScore(gameForm(all)), streak: st.current, bestStreak: st.best,
         streakFreeze: [usedThisWeek: st.freezeUsedThisWeek, frozenDays: st.frozenDays, atRisk: st.atRisk, playedToday: st.playedToday]]
    }

    Map stats(Long userId) {
        List<PlaySession> all = finished(userId)
        LocalDate today = today()
        Map<String, Integer> form = gameForm(all)
        Map<Category, Integer> cats = categoryScores(form)
        Map<Skill, Integer> skills = skillScores(form)
        int score = bhejaScore(form)
        Map streakNow = streakInfo(all*.playDate, today)
        Map<String, Integer> playsByCategory = all.countBy { catalog.find(it.gameId)?.category?.name() ?: '?' }
        def progress = progressRepo.findByUserId(userId).collectEntries { [it.gameId, it] }

        List<Map> history = (29..0).collect { int back ->
            LocalDate d = today.minusDays(back)
            [date: d.toString(), score: bhejaScore(gameForm(all, d))]
        }

        [
            bhejaScore: score,
            tier: Tiers.of(score),
            streak: streakNow.current,
            bestStreak: streakNow.best,
            streakFreeze: [usedThisWeek: streakNow.freezeUsedThisWeek, frozenDays: streakNow.frozenDays, atRisk: streakNow.atRisk],
            totalPlays: all.size(),
            categories: Category.scored().collect { [category: it.name(), label: it.label, score: cats[it], tier: Tiers.of(cats[it]), plays: playsByCategory[it.name()] ?: 0] },
            skills: Skill.values().collect { [skill: it.name(), label: it.label, score: skills[it], tier: Tiers.of(skills[it])] },
            history: history,
            games: catalog.games.findAll { progress[it.id] }.collect { g ->
                def p = progress[g.id]
                [id: g.id, name: g.name, category: g.category.name(), best: p.bestScore, plays: p.plays, level: p.level]
            },
            insights: insights(all, form, skills, cats, today),
        ]
    }

    private List<String> insights(List<PlaySession> all, Map<String, Integer> form, Map<Skill, Integer> skills,
                                  Map<Category, Integer> cats, LocalDate today) {
        List<String> out = []
        if (all.isEmpty()) return ['Play your first game to start your Bheja Map.']
        Map<Category, Integer> weekAgo = categoryScores(gameForm(all, today.minusDays(7)))
        def gains = Category.scored().collect { [it, cats[it] - weekAgo[it], weekAgo[it]] }.findAll { it[1] > 0 && it[2] > 0 }
        if (gains) {
            def top = gains.max { it[1] / (double) it[2] }
            int pct = Math.round(top[1] * 100.0 / top[2]) as int
            if (pct >= 3) out << "Your ${top[0].label} is up ${pct}% this week. Shabash!".toString()
        }
        def played = skills.findAll { it.value > 0 }
        if (played) {
            def best = played.max { it.value }
            out << "${best.key.label} is your strongest skill right now.".toString()
            if (played.size() > 2) {
                def weak = played.min { it.value }
                if (weak.key != best.key) out << "Give ${weak.key.label} a little extra tadka this week.".toString()
            }
        }
        def unplayed = Category.scored().findAll { c -> !catalog.inCategory(c).any { form.containsKey(it.id) } }
        if (unplayed && out.size() < 3) out << "You haven't tried ${unplayed[0].label} games yet. Fancy a new flavour?".toString()
        int streak = currentStreak(all*.playDate, today)
        if (streak >= 3 && out.size() < 3) out << "${streak}-day streak! Your bheja loves the routine.".toString()
        out.take(3)
    }

    // ---------- weekly report ----------
    /**
     * Summary of one Mon–Sun week. weeksAgo = 0 is the week ending on the most recent Sunday (today, on a Sunday),
     * so the report is "ready" on Sunday and stays the current one until the next Sunday. weeksAgo = -1 is this week so far.
     */
    Map weekly(Long userId, int weeksAgo) {
        int back = Math.max(-1, Math.min(12, weeksAgo))
        List<PlaySession> all = finished(userId)
        LocalDate today = today()
        LocalDate to = back < 0 ? today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
                                : today.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY)).minusWeeks(back)
        LocalDate from = to.minusDays(6)
        def inRange = { PlaySession p, LocalDate a, LocalDate b -> !p.playDate.isBefore(a) && !p.playDate.isAfter(b) }
        List<PlaySession> week = all.findAll { inRange(it, from, to) }
        List<PlaySession> prevWeek = all.findAll { inRange(it, from.minusDays(7), from.minusDays(1)) }

        Map<String, Integer> formBefore = gameForm(all, from.minusDays(1))
        Map<String, Integer> formAfter = gameForm(all, to)
        Map<Skill, Integer> skillsBefore = skillScores(formBefore)
        Map<Skill, Integer> skillsAfter = skillScores(formAfter)
        int scoreBefore = bhejaScore(formBefore), scoreAfter = bhejaScore(formAfter)

        long ms = (week.sum(0L) { (it.durationMs ?: 0L) as long }) as long
        long prevMs = (prevWeek.sum(0L) { (it.durationMs ?: 0L) as long }) as long

        // best game = highest normalised score this week among scored games
        PlaySession bestPlay = week.findAll { catalog.find(it.gameId)?.countsForScore() }
                                   .max { normalise(catalog.find(it.gameId), it.score ?: 0) }
        Map bestGame = null
        if (bestPlay) {
            GameDef g = catalog.find(bestPlay.gameId)
            bestGame = [id: g.id, name: g.name, category: g.category.name(), score: bestPlay.score, level: bestPlay.level,
                        rating: normalise(g, bestPlay.score ?: 0)]
        }

        // personal bests beaten this week (needs an earlier score to beat)
        int newBests = 0
        Map<String, Integer> bestSoFar = [:]
        all.findAll { !it.playDate.isAfter(to) }.each { p ->
            int sc = p.score ?: 0
            Integer prior = bestSoFar[p.gameId]
            if (inRange(p, from, to) && prior != null && sc > prior && catalog.find(p.gameId)?.countsForScore()) newBests++
            bestSoFar[p.gameId] = prior == null ? sc : Math.max(prior, sc)
        }

        Map<String, Integer> byCat = week.countBy { catalog.find(it.gameId)?.category?.name() ?: '?' }
        // a skill trained for the first time this week is "new", not an improvement
        List<Map> skillRows = Skill.values().collect { Skill k ->
            int b = skillsBefore[k], a = skillsAfter[k]
            [skill: k.name(), label: k.label, before: b, after: a, change: b > 0 ? a - b : 0, isNew: b == 0 && a > 0]
        }
        def improved = skillRows.findAll { it.before > 0 }.max { it.change }
        Map st = streakInfo(all.findAll { !it.playDate.isAfter(to) }*.playDate, to.isBefore(today) ? to.plusDays(1) : today)
        Set<String> frozenDays = (st.frozenDays as List<String>) as Set

        [
            from: from.toString(), to: to.toString(), weeksAgo: back, inProgress: !to.isBefore(today),
            plays: week.size(), minutes: Math.round(ms / 60000.0) as int, prevMinutes: Math.round(prevMs / 60000.0) as int,
            prevPlays: prevWeek.size(),
            daysTrained: (week*.playDate as Set).size(),
            days: (0..6).collect { int i -> LocalDate d = from.plusDays(i); [date: d.toString(), plays: week.count { it.playDate == d }, frozen: d.toString() in frozenDays] },
            bhejaScore: [before: scoreBefore, after: scoreAfter, change: scoreBefore > 0 ? scoreAfter - scoreBefore : 0, tier: Tiers.of(scoreAfter)],
            newSkills: skillRows.count { it.isNew },
            skills: skillRows,
            topSkill: improved && improved.change > 0 ? improved : null,
            bestGame: bestGame,
            newBests: newBests,
            categories: byCat.collect { k, v -> [category: k, plays: v] }.sort { -(it.plays as int) },
            streak: st.current, bestStreak: st.best,
            headline: weeklyHeadline(week.size(), (week*.playDate as Set).size(), scoreBefore > 0 ? scoreAfter - scoreBefore : 0),
        ]
    }

    private static String weeklyHeadline(int plays, int days, int change) {
        if (plays == 0) return 'A quiet week. Your next train is ready whenever you are.'
        if (days >= 7) return 'Seven days out of seven. Every stop, every day!'
        if (change >= 20) return 'Your Bheja Score climbed this week. Shabash!'
        if (days >= 5) return "${days} days of training this week. That's a habit!".toString()
        if (days >= 3) return "${days} days of practice. Small and steady wins.".toString()
        return 'You showed up this week. Every game counts.'
    }
}
