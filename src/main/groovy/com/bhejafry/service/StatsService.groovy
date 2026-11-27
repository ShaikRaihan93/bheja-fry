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

import java.time.LocalDate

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
    static int currentStreak(Collection<LocalDate> days, LocalDate today) {
        Set<LocalDate> set = days as Set
        LocalDate d = set.contains(today) ? today : today.minusDays(1)
        int n = 0
        while (set.contains(d)) { n++; d = d.minusDays(1) }
        n
    }

    static int bestStreak(Collection<LocalDate> days) {
        List<LocalDate> sorted = (days as Set).sort()
        int best = 0, run = 0
        LocalDate prev = null
        for (LocalDate d : sorted) {
            run = (prev != null && prev.plusDays(1) == d) ? run + 1 : 1
            best = Math.max(best, run)
            prev = d
        }
        best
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
        def days = all*.playDate
        [bhejaScore: bhejaScore(gameForm(all)), streak: currentStreak(days, today), bestStreak: bestStreak(days)]
    }

    Map stats(Long userId) {
        List<PlaySession> all = finished(userId)
        LocalDate today = today()
        Map<String, Integer> form = gameForm(all)
        Map<Category, Integer> cats = categoryScores(form)
        Map<Skill, Integer> skills = skillScores(form)
        int score = bhejaScore(form)
        Map<String, Integer> playsByCategory = all.countBy { catalog.find(it.gameId)?.category?.name() ?: '?' }
        def progress = progressRepo.findByUserId(userId).collectEntries { [it.gameId, it] }

        List<Map> history = (29..0).collect { int back ->
            LocalDate d = today.minusDays(back)
            [date: d.toString(), score: bhejaScore(gameForm(all, d))]
        }

        [
            bhejaScore: score,
            tier: Tiers.of(score),
            streak: currentStreak(all*.playDate, today),
            bestStreak: bestStreak(all*.playDate),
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
}
