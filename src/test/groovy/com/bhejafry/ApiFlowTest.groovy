package com.bhejafry

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.MediaType
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles('test')
class ApiFlowTest {
    @Autowired MockMvc mvc
    @Autowired ObjectMapper json

    private Map call(String method, String path, Object body = null, String token = null, int expect = 200) {
        def req = request(org.springframework.http.HttpMethod.valueOf(method), path).contentType(MediaType.APPLICATION_JSON)
        if (body != null) req.content(json.writeValueAsString(body))
        if (token) req.header('Authorization', "Bearer $token")
        def res = mvc.perform(req).andExpect(status().is(expect)).andReturn().response
        res.contentAsString ? json.readValue(res.contentAsString, Object) as Map : [:]
    }

    private List callList(String path, String token) {
        json.readValue(mvc.perform(get(path).header('Authorization', "Bearer $token")).andExpect(status().isOk()).andReturn().response.contentAsString, List)
    }

    private String register(String email) {
        call('POST', '/api/auth/register', [name: 'Test', email: email, password: 'password123']).token
    }

    @Test
    void 'reminder settings: defaults, partial update, validation'() {
        String t = register('remind@test.dev')
        Map r = call('GET', '/api/me/reminders', null, t)
        assert r == [daily: true, time: '09:00', streak: true, weekly: true, quietStart: '22:00', quietEnd: '08:00']
        Map u = call('PUT', '/api/me/reminders', [time: '07:30', streak: false, quietStart: '23:00'], t)
        assert u.reminders == [daily: true, time: '07:30', streak: false, weekly: true, quietStart: '23:00', quietEnd: '08:00']
        call('PUT', '/api/me/reminders', [time: '25:00'], t, 400)
        call('PUT', '/api/me/reminders', [time: 930], t, 400)
        call('PUT', '/api/me/reminders', [daily: 'false'], t, 400)
        assert call('GET', '/api/me', null, t).reminders.time == '07:30'
        assert call('GET', '/api/me', null, t).streakFreeze.usedThisWeek == false
    }

    @Test
    void 'weekly report covers this week so far and past weeks'() {
        String t = register('weekly@test.dev')
        call('POST', '/api/me/goals', [goals: ['MATH', 'FOCUS'], adhdMode: false], t)
        Map pick = call('GET', '/api/daily', null, t).games[0]
        Map s = call('POST', "/api/play/${pick.id}/start", null, t)
        call('POST', "/api/play/sessions/${s.sessionId}/finish", [score: 400, accuracy: 0.9, durationMs: 90000], t)

        Map w = call('GET', '/api/stats/weekly?weeksAgo=-1', null, t)
        assert w.inProgress && w.plays == 1 && w.minutes == 2 && w.daysTrained == 1 && w.days.size() == 7
        assert w.bestGame.id == pick.id && w.bestGame.score == 400
        assert w.bhejaScore.before == 0 && w.bhejaScore.after > 0 && w.skills.size() == 6 && w.headline
        assert java.time.LocalDate.parse(w.from as String).dayOfWeek == java.time.DayOfWeek.MONDAY

        Map past = call('GET', '/api/stats/weekly?weeksAgo=3', null, t)
        assert past.plays == 0 && past.bestGame == null && !past.inProgress
        assert java.time.LocalDate.parse(past.to as String).dayOfWeek == java.time.DayOfWeek.SUNDAY
        assert call('GET', '/api/stats/weekly?weeksAgo=99', null, t).weeksAgo == 12
    }

    @Test
    void 'api requires a token'() {
        mvc.perform(get('/api/games')).andExpect(status().isUnauthorized())
        mvc.perform(get('/api/games').header('Authorization', 'Bearer nope')).andExpect(status().isUnauthorized())
    }

    @Test
    void 'register, login and duplicate email'() {
        register('a@test.dev')
        call('POST', '/api/auth/register', [name: 'X', email: 'A@test.dev', password: 'password123'], null, 409)
        call('POST', '/api/auth/register', [name: 'X', email: 'short@test.dev', password: 'short'], null, 400)
        assert call('POST', '/api/auth/login', [email: 'a@test.dev', password: 'password123']).token
        call('POST', '/api/auth/login', [email: 'a@test.dev', password: 'wrong'], null, 401)
    }

    @Test
    void 'free user gets 3 daily games from different categories and the rest are locked'() {
        String t = register('free@test.dev')
        assert !call('GET', '/api/me', null, t).onboarded
        assert call('POST', '/api/me/goals', [goals: ['MATH', 'LANGUAGE', 'NOPE'], adhdMode: false], t).goals == ['MATH', 'LANGUAGE']

        Map daily = call('GET', '/api/daily', null, t)
        assert daily.games.size() == 3
        assert (daily.games*.category as Set).size() == 3
        assert !('MIND' in daily.games*.category) && !('MOVE' in daily.games*.category)
        assert call('GET', '/api/daily', null, t).games*.id == daily.games*.id   // stable for the day

        List games = callList('/api/games', t)
        def locked = games.find { !it.unlocked }
        assert locked && locked.category != 'MIND'
        assert games.findAll { it.category in ['MIND', 'MOVE'] }.every { it.unlocked }
        assert games.count { it.category == 'MOVE' } == 5 && games.findAll { it.category == 'MOVE' }.every { it.unscored }
        assert call('POST', "/api/play/${locked.id}/start", null, t, 403).error == 'LOCKED'

        // play a pick: high accuracy levels up
        Map s = call('POST', "/api/play/${daily.games[0].id}/start", null, t)
        assert s.level == 1
        Map done = call('POST', "/api/play/sessions/${s.sessionId}/finish", [score: 1500, accuracy: 0.95, durationMs: 60000], t)
        assert done.levelAfter == 2 && done.isBest && done.daily.done == 1
        assert done.nextGameId in daily.games*.id
        call('POST', "/api/play/sessions/${s.sessionId}/finish", [score: 1500, accuracy: 0.95], t, 409)

        Map stats = call('GET', '/api/stats', null, t)
        assert stats.streak == 1 && stats.totalPlays == 1 && stats.bhejaScore > 0
        assert stats.skills.size() == 6 && stats.categories.size() == 5 && stats.history.size() == 30

        // another user's session cannot be finished
        String other = register('other@test.dev')
        Map s2 = call('POST', "/api/play/${daily.games[1].id}/start", null, t)
        call('POST', "/api/play/sessions/${s2.sessionId}/finish", [score: 1, accuracy: 1], other, 404)
    }

    @Test
    void 'dev premium unlocks everything and cancel locks it again'() {
        String t = register('prem@test.dev')
        call('POST', '/api/me/goals', [goals: ['FOCUS'], adhdMode: true], t)
        assert call('POST', '/api/billing/dev/activate', [plan: 'yearly'], t).premium
        assert callList('/api/games', t).every { it.unlocked }
        assert !call('POST', '/api/billing/dev/cancel', [:], t).premium
        assert callList('/api/games', t).any { !it.unlocked }
    }

    @Test
    void 'journal entries are private to their owner'() {
        String t = register('j@test.dev')
        String other = register('j2@test.dev')
        Map e = call('POST', '/api/journal', [kind: 'thought-record', data: [situation: 'exam']], t)
        assert callList('/api/journal?kind=thought-record', t).size() == 1
        assert callList('/api/journal?kind=thought-record', other).isEmpty()
        call('DELETE', "/api/journal/${e.id}", null, other, 404)
        call('DELETE', "/api/journal/${e.id}", null, t, 204)
    }

    @Test
    void 'missed English items come back as review items'() {
        String t = register('review@test.dev')
        call('POST', '/api/billing/dev/activate', [plan: 'yearly'], t)
        Map s = call('POST', '/api/play/proverb-puzzle/start', null, t)
        assert s.review == []
        Map done = call('POST', "/api/play/sessions/${s.sessionId}/finish", [score: 300, accuracy: 0.5, durationMs: 60000,
            stats: [correct: 1, review: [[k: 'A stitch in time', ok: false], [k: 'Practice', ok: true], [k: 'bad', ok: 'yes'], [k: 42, ok: false]]]], t)
        assert done.review == [missed: 1, cleared: 0, mastered: 0]
        Map deck = call('GET', '/api/review', null, t)
        assert deck.totalDue == 0                                    // due tomorrow, not today
        assert deck.games['proverb-puzzle'].learning == 1
        // non-English games ignore review data
        Map s2 = call('POST', '/api/play/make-24/start', null, t)
        assert call('POST', "/api/play/sessions/${s2.sessionId}/finish", [score: 1, accuracy: 1, stats: [review: [[k: 'x', ok: false]]]], t).review == null
    }

    @Test
    void 'daily puzzle is free, the same for everyone, and only the first attempt is ranked'() {
        String a = register('puzzle-a@test.dev'), b = register('puzzle-b@test.dev')
        Map pa = call('GET', '/api/puzzle', null, a)
        assert !pa.played && pa.level == 5 && pa.number > 0
        String id = pa.game.id
        Map sa = call('POST', "/api/play/${id}/start", [puzzle: true], a)
        Map sb = call('POST', "/api/play/${id}/start", [puzzle: true], b)
        assert sa.seed == sb.seed && sa.level == 5 && sa.puzzle.counts && sa.review == []
        String other = (com.bhejafry.service.PuzzleService.POOL - id)[0]
        assert call('POST', "/api/play/${other}/start", [puzzle: true], a, 409).error == 'PUZZLE_CHANGED'

        Map ra = call('POST', "/api/play/sessions/${sa.sessionId}/finish", [score: 900, accuracy: 0.9, durationMs: 50000], a)
        assert ra.puzzle.counted && ra.puzzle.rank == 1 && ra.levelAfter == 1 && ra.nextGameId == null
        Map rb = call('POST', "/api/play/sessions/${sb.sessionId}/finish", [score: 1200, accuracy: 1, durationMs: 50000], b)
        assert rb.puzzle.rank == 1 && rb.puzzle.players == 2 && rb.puzzle.beat == 100

        // a replay is allowed but doesn't change the leaderboard
        Map again = call('POST', "/api/play/${id}/start", [puzzle: true], a)
        assert !again.puzzle.counts
        Map r2 = call('POST', "/api/play/sessions/${again.sessionId}/finish", [score: 5000, accuracy: 1, durationMs: 50000], a)
        assert !r2.puzzle.counted && r2.puzzle.score == 900 && r2.puzzle.rank == 2

        Map view = call('GET', '/api/puzzle', null, a)
        assert view.played && view.result.rank == 2 && view.players == 2
        assert view.top*.score == [1200, 900] && view.top[1].you && !view.top[0].you
        assert view.top[0].name == 'Test'
    }
}
