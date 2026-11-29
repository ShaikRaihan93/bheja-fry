package com.bhejafry.service

import org.springframework.dao.DuplicateKeyException
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service

import java.sql.Date
import java.sql.Timestamp
import java.time.Instant
import java.time.LocalDate

/**
 * Spaced repetition for the English games (Leitner boxes). A missed item goes to box 1 and comes back tomorrow;
 * each correct answer when it's due moves it up a box (3, 7, 16 days later). Correct in box 4 = mastered.
 * Games report what they asked in stats.review = [[k: key, ok: true|false], ...] and get due keys back at start.
 */
@Service
class ReviewService {
    static final Set<String> GAMES = ['proverb-puzzle', 'fill-the-blank', 'synonym-snap'] as Set
    static final int MASTERED = 5
    /** Days until the next review after moving into box 2, 3, 4. */
    static final Map<Integer, Integer> INTERVAL = [1: 1, 2: 3, 3: 7, 4: 16]
    static final int PER_GAME = 4
    static final int MAX_ITEMS = 60
    static final int MAX_KEY = 190

    private final JdbcTemplate jdbc

    ReviewService(JdbcTemplate jdbc) { this.jdbc = jdbc }

    static boolean tracks(String gameId) { gameId in GAMES }

    /** Next [box, dueDate] after an answer, or null when nothing changes (a correct answer on an item that isn't due). */
    static List next(Integer box, LocalDate due, boolean ok, LocalDate day) {
        if (!ok) return [1, day.plusDays(INTERVAL[1])]
        if (box == null || due == null || due.isAfter(day)) return null
        int b = box + 1
        b >= MASTERED ? [MASTERED, null] : [b, day.plusDays(INTERVAL[b])]
    }

    List<String> due(Long userId, String gameId, LocalDate today, int limit = PER_GAME) {
        if (!tracks(gameId)) return []
        jdbc.queryForList('SELECT item_key FROM review_items WHERE user_id = ? AND game_id = ? AND due_date <= ? ORDER BY due_date, updated_at LIMIT ?',
            String, userId, gameId, Date.valueOf(today), limit)
    }

    /** Per English game: due keys (up to PER_GAME), how many are due, still learning and mastered. */
    Map overview(Long userId, LocalDate today) {
        Map<String, Map> games = GAMES.collectEntries { [it, [due: [], dueCount: 0, learning: 0, mastered: 0]] }
        jdbc.queryForList('''SELECT game_id, SUM(CASE WHEN due_date <= ? THEN 1 ELSE 0 END) AS due_count,
                                    SUM(CASE WHEN box < ? THEN 1 ELSE 0 END) AS learning,
                                    SUM(CASE WHEN box >= ? THEN 1 ELSE 0 END) AS mastered
                             FROM review_items WHERE user_id = ? GROUP BY game_id''',
            Date.valueOf(today), MASTERED, MASTERED, userId).each { row ->
            Map g = games[row.game_id as String]
            if (g == null) return
            g.dueCount = (row.due_count ?: 0) as int
            g.learning = (row.learning ?: 0) as int
            g.mastered = (row.mastered ?: 0) as int
            if (g.dueCount) g.due = due(userId, row.game_id as String, today)
        }
        [games: games, totalDue: games.values().sum { it.dueCount } as int]
    }

    /** Applies one game's answers. Returns counts for the results screen, or null when there was nothing to record. */
    Map record(Long userId, String gameId, Object review, LocalDate day) {
        if (!tracks(gameId) || !(review instanceof List)) return null
        // one verdict per key: any miss in the game counts as a miss
        Map<String, Boolean> answers = [:]
        (review as List).take(MAX_ITEMS).each { item ->
            if (!(item instanceof Map)) return
            def k = item.k, ok = item.ok
            if (!(k instanceof String) || !(ok instanceof Boolean)) return
            String key = (k as String).trim()
            if (!key || key.length() > MAX_KEY) return
            answers[key] = answers.containsKey(key) ? (answers[key] && ok) : ok
        }
        if (!answers) return null
        int missed = 0, cleared = 0, mastered = 0
        Timestamp now = Timestamp.from(Instant.now())
        answers.each { String key, Boolean ok ->
            List<Map> rows = jdbc.queryForList('SELECT box, due_date FROM review_items WHERE user_id = ? AND game_id = ? AND item_key = ?', userId, gameId, key)
            Map row = rows ? rows[0] : null
            LocalDate due = row?.due_date ? (row.due_date as Date).toLocalDate() : null
            List n = next(row?.box as Integer, due, ok, day)
            if (n == null) return
            Date nextDue = n[1] ? Date.valueOf(n[1] as LocalDate) : null
            if (row == null) {
                try {
                    jdbc.update('INSERT INTO review_items (user_id, game_id, item_key, box, due_date, lapses, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
                        userId, gameId, key, n[0], nextDue, now)
                } catch (DuplicateKeyException ignored) { return }
            } else {
                jdbc.update('UPDATE review_items SET box = ?, due_date = ?, lapses = lapses + ?, updated_at = ? WHERE user_id = ? AND game_id = ? AND item_key = ?',
                    n[0], nextDue, ok ? 0 : 1, now, userId, gameId, key)
            }
            if (!ok) missed++
            else if (n[0] == MASTERED) mastered++
            else cleared++
        }
        [missed: missed, cleared: cleared, mastered: mastered]
    }
}
