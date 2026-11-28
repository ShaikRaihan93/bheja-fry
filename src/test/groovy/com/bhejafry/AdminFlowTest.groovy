package com.bhejafry

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.MediaType
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

@SpringBootTest(properties = ['bhejafry.admin.emails=boss@test.dev'])
@AutoConfigureMockMvc
@ActiveProfiles('test')
class AdminFlowTest {
    @Autowired MockMvc mvc
    @Autowired ObjectMapper json

    private Map call(String method, String path, Object body = null, String token = null, int expect = 200) {
        def req = request(org.springframework.http.HttpMethod.valueOf(method), path).contentType(MediaType.APPLICATION_JSON)
        if (body != null) req.content(json.writeValueAsString(body))
        if (token) req.header('Authorization', "Bearer $token")
        def res = mvc.perform(req).andExpect(status().is(expect)).andReturn().response
        res.contentAsString ? json.readValue(res.contentAsString, Map) : [:]
    }

    private String register(String email, String name = 'U') {
        call('POST', '/api/auth/register', [name: name, email: email, password: 'password123']).token
    }

    @Test
    void 'only admins can use the admin API, and data adds up'() {
        String boss = register('boss@test.dev', 'Boss')
        String asha = register('asha@test.dev', 'Asha Admin-Test')
        call('POST', '/api/me/goals', [goals: ['MATH'], adhdMode: true], asha)
        Map pick = call('GET', '/api/daily', null, asha).games[0]
        Map s = call('POST', "/api/play/${pick.id}/start", null, asha)
        call('POST', "/api/play/sessions/${s.sessionId}/finish", [score: 500, accuracy: 0.9, durationMs: 60000], asha)

        assert call('GET', '/api/me', null, boss).admin == true
        assert call('GET', '/api/me', null, asha).admin == false
        assert call('GET', '/api/admin/overview', null, asha, 403).error == 'ADMIN_ONLY'
        mvc.perform(get('/api/admin/overview')).andExpect(status().isUnauthorized())

        Map o = call('GET', '/api/admin/overview', null, boss)
        assert o.users.total >= 2 && o.plays.total >= 1 && o.adhdMode >= 1 && o.goals.MATH >= 1 && o.signInMethods.password >= 2

        Map list = call('GET', '/api/admin/users?q=admin-test&sort=plays', null, boss)
        assert list.total == 1
        Map row = list.users[0]
        assert row.name == 'Asha Admin-Test' && row.plays == 1 && row.lastLoginAt && row.authMethods == ['password'] && row.adhdMode

        Map detail = call('GET', "/api/admin/users/${row.id}", null, boss)
        assert detail.summary.totalPlays == 1 && detail.recentPlays.size() == 1 && detail.progress[0].gameId == pick.id

        Map a = call('GET', '/api/admin/analytics?days=30', null, boss)
        assert a.series.size() == 30 && a.games.size() == 30 && a.funnel[2].users >= 1 && a.playsByHour.size() == 24
        assert call('GET', '/api/admin/users?sort=bogus;drop', null, boss).sort == 'created'   // sort is whitelisted
    }
}
