package com.bhejafry.service

import com.bhejafry.catalog.GameCatalog
import com.bhejafry.catalog.GameDef
import com.bhejafry.domain.*
import com.bhejafry.web.ApiException
import groovy.json.JsonOutput
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

import java.security.SecureRandom
import java.time.Duration
import java.time.Instant
import java.time.LocalDate

@Service
class PlayService {
    static final int MAX_SCORE = 1_000_000
    static final Duration MAX_SESSION = Duration.ofHours(3)

    private final GameCatalog catalog
    private final UserService users
    private final DailyService daily
    private final GameService games
    private final StatsService stats
    private final PlaySessionRepository sessions
    private final GameProgressRepository progressRepo
    private final ReviewService reviews
    private final PuzzleService puzzles
    private final SecureRandom random = new SecureRandom()

    PlayService(GameCatalog catalog, UserService users, DailyService daily, GameService games, StatsService stats,
                PlaySessionRepository sessions, GameProgressRepository progressRepo, ReviewService reviews, PuzzleService puzzles) {
        this.catalog = catalog
        this.users = users
        this.daily = daily
        this.games = games
        this.stats = stats
        this.sessions = sessions
        this.progressRepo = progressRepo
        this.reviews = reviews
        this.puzzles = puzzles
    }

    @Transactional
    Map start(Long userId, String gameId, boolean puzzle = false) {
        User user = users.get(userId)
        GameDef g = catalog.find(gameId)
        if (g == null) throw ApiException.notFound('Unknown game.')
        LocalDate today = stats.today()
        if (puzzle) return startPuzzle(user, g, today)
        List<String> picks = daily.picks(user, today)
        if (!daily.isUnlocked(user, g, picks)) {
            throw new ApiException(HttpStatus.FORBIDDEN, 'LOCKED', "${g.name} isn't on today's thali. Go Premium to play every game, every day.")
        }
        GameProgress p = progressRepo.findByUserIdAndGameId(userId, gameId).orElse(null)
        PlaySession s = sessions.save(new PlaySession(
            id: UUID.randomUUID().toString(), userId: userId, gameId: gameId,
            level: p?.level ?: 1, seed: random.nextInt() & 0x7fffffff, startedAt: Instant.now()))
        [sessionId: s.id, level: s.level, seed: s.seed, review: reviews.due(userId, gameId, today), game: gameView(g)]
    }

    /** Today's shared puzzle: same game, seed and level for everyone, free for all, no review items mixed in. */
    private Map startPuzzle(User user, GameDef g, LocalDate today) {
        Map p = PuzzleService.forDate(today)
        if (p.gameId != g.id) throw new ApiException(HttpStatus.CONFLICT, 'PUZZLE_CHANGED', "Today's puzzle is a different game. Refresh and try again.")
        boolean counts = puzzles.result(user.id, today) == null
        PlaySession s = sessions.save(new PlaySession(
            id: UUID.randomUUID().toString(), userId: user.id, gameId: g.id, level: p.level as int, seed: p.seed as long,
            startedAt: Instant.now(), puzzleDate: today))
        [sessionId: s.id, level: s.level, seed: s.seed, review: [], game: gameView(g),
         puzzle: [number: p.number, date: today.toString(), counts: counts]]
    }

    private static Map gameView(GameDef g) {
        [id: g.id, name: g.name, category: g.category.name(), description: g.description, unscored: g.unscored]
    }

    @Transactional
    Map finish(Long userId, String sessionId, Number score, Number accuracy, Number durationMs, Map statsBody) {
        PlaySession s = sessions.findById(sessionId).orElse(null)
        if (s == null || s.userId != userId) throw ApiException.notFound('Unknown game session.')
        if (s.finishedAt != null) throw new ApiException(HttpStatus.CONFLICT, 'ALREADY_FINISHED', 'This game was already saved.')
        Instant now = Instant.now()
        if (Duration.between(s.startedAt, now) > MAX_SESSION) throw ApiException.badRequest('This game session has expired.')
        User user = users.get(userId)
        Map applied = apply(s, catalog.find(s.gameId), score, accuracy, durationMs, statsBody, now)

        Map day = games.today(user)
        String next = day.games.find { !it.playedToday && it.id != s.gameId }?.id
        Map out = applied + [bhejaScore: stats.summary(userId).bhejaScore, daily: [done: day.done, total: day.total], nextGameId: next]
        if (s.puzzleDate != null) {
            boolean counted = puzzles.record(userId, s.puzzleDate, s.gameId, applied.score as int, applied.accuracy as double, s.durationMs ?: 0L)
            Map p = PuzzleService.forDate(s.puzzleDate)
            out.puzzle = [number: p.number, counted: counted] + (puzzles.result(userId, s.puzzleDate) ?: [:])
            out.nextGameId = null
        }
        out
    }

    /** Records a finished game and moves the player's level/best. Shared by online finishes and offline sync. */
    private Map apply(PlaySession s, GameDef g, Number score, Number accuracy, Number durationMs, Map statsBody, Instant finishedAt) {
        // clamp as double first: casting a huge number straight to int would overflow
        int sc = g.unscored ? 0 : (Math.max(0d, Math.min((double) MAX_SCORE, (score ?: 0) as double)) as int)
        double acc = Math.max(0d, Math.min(1d, (accuracy ?: 0) as double))
        s.score = sc
        s.accuracy = acc
        s.durationMs = Math.max(0d, Math.min((double) MAX_SESSION.toMillis(), (durationMs ?: 0) as double)) as long
        Object review = statsBody?.review
        Map kept = statsBody ? statsBody.findAll { it.key != 'review' } : null
        if (review instanceof List && kept != null) kept.reviewed = (review as List).size()
        String json = kept ? JsonOutput.toJson(kept) : null
        s.statsJson = json && json.length() <= 4000 ? json : null
        s.finishedAt = finishedAt
        s.playDate = LocalDate.ofInstant(finishedAt, stats.zone())
        sessions.save(s)

        GameProgress p = progressRepo.findByUserIdAndGameId(s.userId, s.gameId).orElse(null) ?: new GameProgress(userId: s.userId, gameId: s.gameId, level: s.puzzleDate ? 1 : s.level)
        Integer previousBest = p.bestScore
        int levelBefore = p.level
        p.plays++
        if (p.lastPlayedAt == null || finishedAt.isAfter(p.lastPlayedAt)) p.lastPlayedAt = finishedAt
        if (!g.unscored) {
            p.bestScore = Math.max(previousBest ?: 0, sc)
            // a puzzle is played at a fixed level for everyone, so it doesn't move the player's own level
            if (s.puzzleDate == null) p.level = nextLevel(p.level, acc)
        }
        progressRepo.save(p)
        // no review items in the shared puzzle (it must be the same for everyone)
        Map reviewed = s.puzzleDate == null ? reviews.record(s.userId, s.gameId, review, s.playDate) : null
        [review: reviewed, score: sc, accuracy: acc, best: p.bestScore ?: 0, isBest: !g.unscored && sc > 0 && (previousBest == null || sc > previousBest),
         levelBefore: levelBefore, levelAfter: p.level]
    }

    static final int MAX_SYNC_BATCH = 200
    static final Duration SYNC_MAX_AGE = Duration.ofDays(14)
    static final Duration SYNC_MAX_FUTURE = Duration.ofMinutes(10)

    /**
     * Plays finished offline on Android, uploaded later. Idempotent: the client's uuid becomes the session id,
     * so a retried upload reports DUPLICATE instead of counting twice. Applied oldest first.
     */
    @Transactional
    Map sync(Long userId, List<Map> plays) {
        if (plays == null) plays = []
        if (plays.size() > MAX_SYNC_BATCH) throw ApiException.badRequest("At most ${MAX_SYNC_BATCH} plays per sync.")
        User user = users.get(userId)
        Instant now = Instant.now()
        List<Map> results = []
        // anything that isn't a JSON object is rejected on its own, without failing the rest of the batch
        plays.findAll { !(it instanceof Map) }.each { results << [id: null, status: 'REJECTED', reason: 'Each play must be an object.'] }
        List<Map> entries = plays.findAll { it instanceof Map } as List<Map>
        Set<String> known = sessions.findByIdIn(entries.findResults { it.id instanceof String ? it.id as String : null }).collect { it.id } as Set
        List<Map> ordered = entries.sort(false) { a, b -> (a.finishedAt instanceof String ? a.finishedAt : '') <=> (b.finishedAt instanceof String ? b.finishedAt : '') }
        for (Map play : ordered) {
            String id = play.id instanceof String ? play.id as String : null
            def reject = { String why -> results << [id: id, status: 'REJECTED', reason: why] }
            if (!(id ==~ /[A-Za-z0-9-]{8,36}/)) { reject('Invalid id.'); continue }
            if (id in known) { results << [id: id, status: 'DUPLICATE']; continue }
            GameDef g = catalog.find(play.gameId as String)
            if (g == null) { reject('Unknown game.'); continue }
            Instant finishedAt
            try { finishedAt = Instant.parse(play.finishedAt as String) } catch (Exception ignored) { reject('Invalid finishedAt.'); continue }
            if (finishedAt.isBefore(now - SYNC_MAX_AGE)) { reject('Too old to sync.'); continue }
            if (finishedAt.isAfter(now + SYNC_MAX_FUTURE)) { reject('finishedAt is in the future.'); continue }
            LocalDate day = LocalDate.ofInstant(finishedAt, stats.zone())
            boolean premiumThen = user.premiumUntil != null && finishedAt.isBefore(user.premiumUntil)
            if (!(g.alwaysFree || premiumThen || g.id in daily.picks(user, day))) { reject("${g.name} wasn't unlocked on ${day}."); continue }

            long ms = Math.max(0d, Math.min((double) MAX_SESSION.toMillis(), (play.durationMs instanceof Number ? play.durationMs : 0) as double)) as long
            int level = play.level instanceof Number ? Math.max(1, Math.min(10, (play.level as Number).intValue())) : 1
            PlaySession s = new PlaySession(id: id, userId: userId, gameId: g.id, level: level,
                seed: play.seed instanceof Number ? Math.abs((play.seed as Number).longValue()) : 0L,
                startedAt: finishedAt - Duration.ofMillis(ms))
            apply(s, g, play.score instanceof Number ? play.score as Number : 0, play.accuracy instanceof Number ? play.accuracy as Number : 0,
                ms, play.stats instanceof Map ? play.stats as Map : null, finishedAt)
            known << id
            results << [id: id, status: 'APPLIED']
        }
        [results: results]
    }

    /** Adaptive difficulty: ≥85% accuracy → up a level, <60% → down a level. */
    static int nextLevel(int level, double accuracy) {
        if (accuracy >= 0.85) return Math.min(10, level + 1)
        if (accuracy < 0.6) return Math.max(1, level - 1)
        level
    }
}
