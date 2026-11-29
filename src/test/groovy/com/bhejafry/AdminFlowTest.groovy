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

    private def call(String method, String path, Object body = null, String token = null, int expect = 200) {
        def req = request(org.springframework.http.HttpMethod.valueOf(method), path).contentType(MediaType.APPLICATION_JSON)
        if (body != null) req.content(json.writeValueAsString(body))
        if (token) req.header('Authorization', "Bearer $token")
        def res = mvc.perform(req).andExpect(status().is(expect)).andReturn().response
        res.contentAsString ? json.readValue(res.contentAsString, Object) : [:]
    }

    private String register(String email, String name = 'U') {
        call('POST', '/api/auth/register', [name: name, email: email, password: 'password123']).token
    }

    @Test
    void 'only admins can use the admin API, and data adds up'() {
        String boss = bossToken()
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
        assert a.series.size() == 30 && a.games.size() == 35 && a.funnel[2].users >= 1 && a.playsByHour.size() == 24
        assert call('GET', '/api/admin/users?sort=bogus;drop', null, boss).sort == 'created'   // sort is whitelisted
    }

    /** Same Spring context (and H2 DB) across tests: register the admin once, then log in. */
    private String bossToken() {
        def req = request(org.springframework.http.HttpMethod.POST, '/api/auth/login').contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString([email: 'boss@test.dev', password: 'password123']))
        def res = mvc.perform(req).andReturn().response
        res.status == 200 ? json.readValue(res.contentAsString, Map).token : register('boss@test.dev', 'Boss')
    }

    @Test
    void 'admin actions: premium grant and revoke, disable and enable, csv export, action log'() {
        String boss = bossToken()
        Map me = call('GET', '/api/me', null, boss)
        String kiran = register('kiran@test.dev', '=Kiran "K" Csv')
        Long kid = call('GET', '/api/me', null, kiran).id as Long

        // non-admins are refused
        call('POST', "/api/admin/users/${me.id}/premium", [days: 30], kiran, 403)
        call('GET', '/api/admin/users.csv', null, kiran, 403)

        // grant premium: validated, stacks, survives as an ADMIN subscription
        call('POST', "/api/admin/users/${kid}/premium", [days: 12], boss, 400)
        call('POST', "/api/admin/users/${kid}/premium", [days: '30'], boss, 400)
        Map d = call('POST', "/api/admin/users/${kid}/premium", [days: 30], boss)
        assert d.user.premium && d.subscriptions.any { it.provider == 'ADMIN' && it.status == 'ACTIVE' }
        assert call('GET', '/api/me', null, kiran).premium
        assert call('GET', '/api/games', null, kiran).every { it.unlocked }
        d = call('POST', "/api/admin/users/${kid}/premium", [days: 7], boss)
        assert java.time.Duration.between(java.time.Instant.now(), java.time.Instant.parse(d.user.premiumUntil as String)).toDays() >= 36

        // revoke ends admin grants
        d = call('DELETE', "/api/admin/users/${kid}/premium", null, boss)
        assert !d.user.premium
        assert call('DELETE', "/api/admin/users/${kid}/premium", null, boss, 409).error == 'NO_GRANT'

        // disable: token stops working at once, and sign-in is refused
        call('POST', "/api/admin/users/${kid}/disabled", [disabled: 'yes'], boss, 400)
        call('POST', "/api/admin/users/${me.id}/disabled", [disabled: true], boss, 400)       // not yourself
        d = call('POST', "/api/admin/users/${kid}/disabled", [disabled: true, reason: 'spam'], boss)
        assert d.user.disabled && d.user.disabledReason == 'spam'
        assert call('GET', '/api/me', null, kiran, 403).error == 'ACCOUNT_DISABLED'
        assert call('POST', '/api/auth/login', [email: 'kiran@test.dev', password: 'password123'], null, 403).error == 'ACCOUNT_DISABLED'
        assert call('GET', '/api/admin/users?q=kiran', null, boss).users[0].disabled == true

        // enable again
        call('POST', "/api/admin/users/${kid}/disabled", [disabled: false], boss)
        String again = call('POST', '/api/auth/login', [email: 'kiran@test.dev', password: 'password123']).token
        assert call('GET', '/api/me', null, again).id == kid

        // CSV: header, quoting, formula guard
        def res = mvc.perform(get('/api/admin/users.csv').param('q', 'kiran').header('Authorization', "Bearer $boss"))
            .andExpect(status().isOk()).andReturn().response
        String csv = res.getContentAsString(java.nio.charset.StandardCharsets.UTF_8)
        assert res.getHeader('Content-Disposition').contains('attachment')
        List<String> lines = csv.replace('\uFEFF', '').trim().split('\r\n') as List
        assert lines[0].startsWith('id,name,email') && lines.size() == 2
        assert lines[1].contains('"\'=Kiran ""K"" Csv"') && lines[1].contains('"kiran@test.dev"')

        // every action is in the log, newest first
        Map log = call('GET', '/api/admin/actions', null, boss)
        List<String> acts = log.actions.findAll { it.targetUserId == kid || it.action == 'EXPORT_USERS' }*.action
        assert acts.take(5) == ['EXPORT_USERS', 'ENABLE_USER', 'DISABLE_USER', 'REVOKE_PREMIUM', 'GRANT_PREMIUM']
        assert log.actions[0].action == 'EXPORT_USERS' && log.actions[0].adminName == 'Boss'
        assert log.actions.find { it.action == 'DISABLE_USER' }.details == 'reason: spam'
        call('GET', '/api/admin/actions', null, kiran, 403)
    }
}
