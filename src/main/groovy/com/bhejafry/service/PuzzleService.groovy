package com.bhejafry.service

import com.bhejafry.catalog.GameCatalog
import com.bhejafry.catalog.GameDef
import org.springframework.dao.DuplicateKeyException
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service

import java.sql.Date
import java.sql.Timestamp
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/**
 * The daily puzzle: one game, one seed and one level that are the same for everyone on a given day,
 * so scores can be compared. Free for every player. Only the first finished attempt goes on the leaderboard.
 */
@Service
class PuzzleService {
    static final LocalDate EPOCH = LocalDate.of(2026, 1, 1)
    static final int LEVEL = 5
    static final int TOP = 10
    /** Games whose content comes entirely from the seed, so everyone really gets the same puzzle. */
    static final List<String> POOL = [
        'make-24', 'word-forge', 'sequence-sleuth', 'proverb-puzzle', 'schulte-table', 'target-number',
        'mini-crossword', 'fill-the-blank', 'tower-tadka', 'estimate-it', 'hangman', 'pattern-recall',
        'synonym-snap', 'fraction-line', 'symbol-swap', 'true-false-blitz', 'memory-palace', 'rule-flip',
        'number-rush', 'trail-switch', 'stroop-rush', 'dot-flash',
    ].asImmutable()

    private final JdbcTemplate jdbc
    private final GameCatalog catalog

    PuzzleService(JdbcTemplate jdbc, GameCatalog catalog) {
        this.jdbc = jdbc
        this.catalog = catalog
    }

    /** Puzzle number, game id and seed for a date. Every game appears once per cycle, in a shuffled order. */
    static Map forDate(LocalDate date) {
        int number = (int) ChronoUnit.DAYS.between(EPOCH, date) + 1
        int i = Math.floorMod(number - 1, POOL.size())
        int cycle = Math.floorDiv(number - 1, POOL.size())
        List<String> order = new ArrayList<>(POOL)
        Collections.shuffle(order, new Random(cycle * 7_919L + 17))
        long seed = new Random(date.toEpochDay() * 1_000_003L + 99).nextInt() & 0x7fffffff
        [number: number, date: date, gameId: order[i], seed: seed, level: LEVEL]
    }

    GameDef game(LocalDate date) { catalog.find(forDate(date).gameId as String) }

    /** First finished attempt counts; returns false if this player already has a result for that day. */
    boolean record(Long userId, LocalDate date, String gameId, int score, double accuracy, long durationMs) {
        try {
            jdbc.update('INSERT INTO puzzle_results (user_id, puzzle_date, game_id, score, accuracy, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                userId, Date.valueOf(date), gameId, score, accuracy, durationMs, Timestamp.from(Instant.now()))
            true
        } catch (DuplicateKeyException ignored) {
            false
        }
    }

    /** Today's puzzle for one player: what to play, their result and rank, and the top of the leaderboard. */
    Map view(Long userId, LocalDate date) {
        Map p = forDate(date)
        GameDef g = catalog.find(p.gameId as String)
        Map mine = result(userId, date)
        int players = jdbc.queryForObject('SELECT COUNT(*) FROM puzzle_results WHERE puzzle_date = ?', Integer, Date.valueOf(date))
        List<Map> top = jdbc.queryForList('''SELECT r.user_id, r.score, r.accuracy, u.name FROM puzzle_results r JOIN users u ON u.id = r.user_id
                                             WHERE r.puzzle_date = ? ORDER BY r.score DESC, r.duration_ms ASC, r.created_at ASC LIMIT ?''',
            Date.valueOf(date), TOP)
        int rank = 0
        List<Map> board = top.collect { Map r ->
            rank++
            [rank: rank, name: shortName(r.name as String), score: r.score as int, accuracy: r.accuracy as double, you: (r.user_id as Long) == userId]
        }
        [number: p.number, date: date.toString(), level: p.level,
         game: [id: g.id, name: g.name, category: g.category.name(), description: g.description],
         played: mine != null, result: mine, players: players, top: board]
    }

    /** This player's result for the day with rank among everyone, or null. Ties share a rank. */
    Map result(Long userId, LocalDate date) {
        List<Map> rows = jdbc.queryForList('SELECT score, accuracy FROM puzzle_results WHERE user_id = ? AND puzzle_date = ?', userId, Date.valueOf(date))
        if (!rows) return null
        int score = rows[0].score as int
        int better = jdbc.queryForObject('SELECT COUNT(*) FROM puzzle_results WHERE puzzle_date = ? AND score > ?', Integer, Date.valueOf(date), score)
        int players = jdbc.queryForObject('SELECT COUNT(*) FROM puzzle_results WHERE puzzle_date = ?', Integer, Date.valueOf(date))
        int rank = better + 1
        [score: score, accuracy: rows[0].accuracy as double, rank: rank, players: players, beat: beat(rank, players)]
    }

    /** Percent of other players this rank beat (100 when alone at the top). */
    static int beat(int rank, int players) {
        players <= 1 ? 100 : (int) Math.round((players - rank) * 100d / (players - 1))
    }

    /** "Priya Sharma" -> "Priya S." so the public board doesn't show full names. */
    static String shortName(String name) {
        List<String> parts = (name ?: 'Player').trim().split(/\s+/).toList()
        parts.size() > 1 ? "${parts[0]} ${parts[-1][0].toUpperCase()}." : parts[0]
    }
}
