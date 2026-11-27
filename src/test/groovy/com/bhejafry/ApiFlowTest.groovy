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
        assert !('MIND' in daily.games*.category)
        assert call('GET', '/api/daily', null, t).games*.id == daily.games*.id   // stable for the day

        List games = callList('/api/games', t)
        def locked = games.find { !it.unlocked }
        assert locked && locked.category != 'MIND'
        assert games.findAll { it.category == 'MIND' }.every { it.unlocked }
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
}
