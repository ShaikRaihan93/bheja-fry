package com.bhejafry.service

import com.bhejafry.catalog.Category
import com.bhejafry.catalog.GameCatalog
import com.bhejafry.config.AppProperties
import com.bhejafry.domain.GameProgressRepository
import com.bhejafry.domain.Subscription
import com.bhejafry.domain.SubscriptionRepository
import com.bhejafry.domain.User
import com.bhejafry.domain.UserRepository
import com.bhejafry.security.DisabledUsers
import com.bhejafry.web.ApiException
import org.springframework.http.HttpStatus
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

import java.sql.Timestamp
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Read-only numbers for the admin panel. Plain SQL (works on MariaDB and on H2 in tests);
 * everything heavier than a GROUP BY is done in Groovy, which is fine at this app's scale.
 */
@Service
class AdminService {
    static final Set<String> SORTS = ['created', 'lastLogin', 'lastSeen', 'plays', 'name'] as Set

    private final JdbcTemplate jdbc
    private final UserService users
    private final StatsService stats
    private final GameCatalog catalog
    private final GameProgressRepository progressRepo
    private final AppProperties props
    private final UserRepository userRepo
    private final SubscriptionRepository subs
    private final BillingService billing
    private final DisabledUsers disabledUsers

    AdminService(JdbcTemplate jdbc, UserService users, StatsService stats, GameCatalog catalog,
                 GameProgressRepository progressRepo, AppProperties props, UserRepository userRepo,
                 SubscriptionRepository subs, BillingService billing, DisabledUsers disabledUsers) {
        this.jdbc = jdbc; this.users = users; this.stats = stats; this.catalog = catalog
        this.progressRepo = progressRepo; this.props = props; this.userRepo = userRepo
        this.subs = subs; this.billing = billing; this.disabledUsers = disabledUsers
    }

    User requireAdmin(Long userId) {
        User u = users.get(userId)
        if (!users.isAdmin(u)) throw new ApiException(HttpStatus.FORBIDDEN, 'ADMIN_ONLY', 'Admins only.')
        u
    }

    private ZoneId zone() { props.zoneId() }
    private static Timestamp ts(Instant i) { Timestamp.from(i) }
    private long count(String sql, Object... args) { (jdbc.queryForObject(sql, Long, args) ?: 0L) as long }
    private static boolean truthy(Object v) { v == true || v == 1 || v == 1L || v == '1' }
    private static Instant inst(Object v) { v == null ? null : v instanceof Timestamp ? ((Timestamp) v).toInstant() : v instanceof java.time.LocalDateTime ? ((java.time.LocalDateTime) v).atZone(ZoneId.of('UTC')).toInstant() : Instant.parse(v.toString()) }

    // ---------------------------------------------------------------- overview (Stats tab)
    Map overview() {
        Instant now = Instant.now()
        LocalDate today = stats.today()
        long total = count('SELECT COUNT(*) FROM users')
        long premium = count('SELECT COUNT(*) FROM users WHERE premium_until > ?', ts(now))
        Map goalCounts = Category.scored().collectEntries { [it.name(), 0] }
        jdbc.queryForList('SELECT goals FROM users WHERE goals IS NOT NULL', String).each { g ->
            g.split(',').each { if (goalCounts.containsKey(it)) goalCounts[it] = (goalCounts[it] as int) + 1 }
        }
        long playsTotal = count('SELECT COUNT(*) FROM play_sessions WHERE finished_at IS NOT NULL')
        long players30 = count('SELECT COUNT(DISTINCT user_id) FROM play_sessions WHERE finished_at >= ?', ts(now - Duration.ofDays(30)))
        [
            users: [
                total: total,
                new7d: count('SELECT COUNT(*) FROM users WHERE created_at >= ?', ts(now - Duration.ofDays(7))),
                new30d: count('SELECT COUNT(*) FROM users WHERE created_at >= ?', ts(now - Duration.ofDays(30))),
                newToday: count('SELECT COUNT(*) FROM users WHERE created_at >= ?', ts(today.atStartOfDay(zone()).toInstant())),
                onboarded: count('SELECT COUNT(*) FROM users WHERE goals IS NOT NULL'),
            ],
            active: [
                // "active" = made any authenticated request (opened the app); "players" = finished a game
                dau: count('SELECT COUNT(*) FROM users WHERE last_seen_at >= ?', ts(now - Duration.ofDays(1))),
                wau: count('SELECT COUNT(*) FROM users WHERE last_seen_at >= ?', ts(now - Duration.ofDays(7))),
                mau: count('SELECT COUNT(*) FROM users WHERE last_seen_at >= ?', ts(now - Duration.ofDays(30))),
                playersToday: count('SELECT COUNT(DISTINCT user_id) FROM play_sessions WHERE play_date = ?', java.sql.Date.valueOf(today)),
                players7d: count('SELECT COUNT(DISTINCT user_id) FROM play_sessions WHERE finished_at >= ?', ts(now - Duration.ofDays(7))),
                players30d: players30,
            ],
            premium: [count: premium, conversionPct: total ? Math.round(premium * 1000.0 / total) / 10.0 : 0.0],
            plays: [
                total: playsTotal,
                today: count('SELECT COUNT(*) FROM play_sessions WHERE play_date = ?', java.sql.Date.valueOf(today)),
                last7d: count('SELECT COUNT(*) FROM play_sessions WHERE finished_at >= ?', ts(now - Duration.ofDays(7))),
                perPlayer30d: players30 ? Math.round(count('SELECT COUNT(*) FROM play_sessions WHERE finished_at >= ?', ts(now - Duration.ofDays(30))) * 10.0 / players30) / 10.0 : 0.0,
            ],
            signInMethods: [
                password: count('SELECT COUNT(*) FROM users WHERE password_hash IS NOT NULL'),
                google: count('SELECT COUNT(*) FROM users WHERE google_sub IS NOT NULL'),
                phone: count('SELECT COUNT(*) FROM users WHERE phone IS NOT NULL'),
            ],
            adhdMode: count('SELECT COUNT(*) FROM users WHERE adhd_mode = TRUE'),
            goals: goalCounts,
            journalEntries: count('SELECT COUNT(*) FROM journal_entries'),
            generatedAt: now.toString(),
        ]
    }

    // ---------------------------------------------------------------- users (Users tab)
    Map listUsers(String q, String sort, String dir, int page, int size) {
        String s = sort in SORTS ? sort : 'created'
        String col = [created: 'u.created_at', lastLogin: 'u.last_login_at', lastSeen: 'u.last_seen_at', plays: 'plays', name: 'LOWER(u.name)'][s]
        String order = dir == 'asc' ? 'ASC' : 'DESC'
        int lim = Math.max(1, Math.min(100, size))
        int off = Math.max(0, page) * lim
        String where = ''
        List args = []
        if (q?.trim()) {
            where = 'WHERE LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR u.phone LIKE ?'
            String like = '%' + q.trim().toLowerCase().replace('%', '').replace('_', '') + '%'
            args = [like, like, like]
        }
        long total = count("SELECT COUNT(*) FROM users u ${where}".toString(), *args)
        String sql = """
            SELECT u.id, u.name, u.email, u.phone, u.role, u.goals, u.adhd_mode, u.disabled, u.created_at, u.last_login_at, u.last_seen_at, u.premium_until,
                   CASE WHEN u.password_hash IS NULL THEN 0 ELSE 1 END AS has_password,
                   CASE WHEN u.google_sub IS NULL THEN 0 ELSE 1 END AS has_google,
                   (SELECT COUNT(*) FROM play_sessions s WHERE s.user_id = u.id AND s.finished_at IS NOT NULL) AS plays,
                   (SELECT MAX(s.finished_at) FROM play_sessions s WHERE s.user_id = u.id) AS last_played
            FROM users u ${where}
            ORDER BY ${col} ${order}, u.id DESC
            LIMIT ${lim} OFFSET ${off}""".toString()
        Instant now = Instant.now()
        def adminEmails = props.admin.emailSet()
        List<Map> rows = jdbc.queryForList(sql, *args).collect { Map r ->
            Instant premiumUntil = inst(r.premium_until)
            [
                id: r.id, name: r.name, email: r.email, phone: r.phone,
                admin: r.role == 'ADMIN' || (r.email && (r.email as String).toLowerCase() in adminEmails),
                authMethods: [truthy(r.has_password) ? 'password' : null, truthy(r.has_google) ? 'google' : null, r.phone ? 'phone' : null].findAll(),
                goals: r.goals ? (r.goals as String).split(',').toList() : [], adhdMode: truthy(r.adhd_mode),
                createdAt: inst(r.created_at)?.toString(), lastLoginAt: inst(r.last_login_at)?.toString(),
                lastSeenAt: inst(r.last_seen_at)?.toString(), lastPlayedAt: inst(r.last_played)?.toString(),
                premium: premiumUntil?.isAfter(now) ?: false, premiumUntil: premiumUntil?.toString(),
                plays: (r.plays ?: 0) as long, disabled: truthy(r.disabled),
            ]
        }
        [total: total, page: page, size: lim, sort: s, dir: order.toLowerCase(), users: rows]
    }

    Map userDetail(Long id) {
        User u = users.get(id)
        Map summary = stats.summary(id)
        def progress = progressRepo.findByUserId(id).collect { p ->
            def g = catalog.find(p.gameId)
            [gameId: p.gameId, name: g?.name ?: p.gameId, category: g?.category?.name(), level: p.level, best: p.bestScore, plays: p.plays,
             lastPlayedAt: p.lastPlayedAt?.toString()]
        }.sort { -(it.plays as int) }
        def recent = jdbc.queryForList('''SELECT game_id, level, score, accuracy, duration_ms, finished_at FROM play_sessions
                                          WHERE user_id = ? AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 20''', id).collect { r ->
            [gameId: r.game_id, name: catalog.find(r.game_id as String)?.name ?: r.game_id, level: r.level, score: r.score,
             accuracy: r.accuracy, durationMs: r.duration_ms, finishedAt: inst(r.finished_at)?.toString()]
        }
        def subs = jdbc.queryForList('SELECT provider, plan, status, current_period_end, created_at FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC', id).collect { r ->
            [provider: r.provider, plan: r.plan, status: r.status, currentPeriodEnd: inst(r.current_period_end)?.toString(), createdAt: inst(r.created_at)?.toString()]
        }
        [
            user: users.view(u) + [createdAt: u.createdAt?.toString(), lastLoginAt: u.lastLoginAt?.toString(), lastSeenAt: u.lastSeenAt?.toString(),
                                   disabled: u.disabled, disabledReason: u.disabledReason],
            summary: summary + [totalPlays: count('SELECT COUNT(*) FROM play_sessions WHERE user_id = ? AND finished_at IS NOT NULL', id),
                                journalEntries: count('SELECT COUNT(*) FROM journal_entries WHERE user_id = ?', id)],
            progress: progress, recentPlays: recent, subscriptions: subs,
        ]
    }

    // ---------------------------------------------------------------- analytics (Analysis tab)
    Map analytics(int days) {
        int n = Math.max(7, Math.min(90, days))
        LocalDate today = stats.today()
        LocalDate from = today.minusDays(n - 1)
        Instant fromInstant = from.atStartOfDay(zone()).toInstant()
        ZoneId z = zone()

        // per-day series
        Map<LocalDate, Integer> signups = [:].withDefault { 0 }
        jdbc.queryForList('SELECT created_at FROM users WHERE created_at >= ?', Object, ts(fromInstant)).each {
            signups[LocalDate.ofInstant(inst(it), z)]++
        }
        Map<LocalDate, Integer> plays = [:].withDefault { 0 }
        Map<LocalDate, Set> players = [:].withDefault { [] as Set }
        int[] byHour = new int[24]
        jdbc.queryForList('SELECT user_id, play_date, finished_at FROM play_sessions WHERE finished_at IS NOT NULL AND finished_at >= ?', ts(fromInstant)).each { r ->
            LocalDate d = r.play_date instanceof java.sql.Date ? ((java.sql.Date) r.play_date).toLocalDate() : LocalDate.ofInstant(inst(r.finished_at), z)
            plays[d]++
            players[d] << r.user_id
            byHour[inst(r.finished_at).atZone(z).hour]++
        }
        List<Map> series = (0..<n).collect { int i ->
            LocalDate d = from.plusDays(i)
            [date: d.toString(), signups: signups[d], plays: plays[d], players: players[d].size()]
        }

        // games
        Map<String, Map> agg = jdbc.queryForList('''SELECT game_id, COUNT(*) AS plays, COUNT(DISTINCT user_id) AS players, AVG(score) AS avg_score,
                                                         AVG(accuracy) AS avg_acc, AVG(level) AS avg_level, AVG(duration_ms) AS avg_ms
                                                    FROM play_sessions WHERE finished_at IS NOT NULL GROUP BY game_id''').collectEntries { [it.game_id, it] }
        List<Map> games = catalog.games.collect { g ->
            Map a = agg[g.id] ?: [:]
            [id: g.id, name: g.name, category: g.category.name(), plays: (a.plays ?: 0) as long, players: (a.players ?: 0) as long,
             avgScore: a.avg_score != null ? Math.round(a.avg_score as double) : null,
             avgAccuracy: a.avg_acc != null ? Math.round((a.avg_acc as double) * 100) : null,
             avgLevel: a.avg_level != null ? Math.round((a.avg_level as double) * 10) / 10.0 : null,
             avgMinutes: a.avg_ms != null ? Math.round((a.avg_ms as double) / 6000.0) / 10.0 : null]
        }.sort { -(it.plays as long) }
        Map categories = Category.values().collectEntries { c -> [c.name(), games.findAll { it.category == c.name() }.sum(0) { it.plays as long }] }

        // funnel
        long registered = count('SELECT COUNT(*) FROM users')
        long onboarded = count('SELECT COUNT(*) FROM users WHERE goals IS NOT NULL')
        long played = count('SELECT COUNT(DISTINCT user_id) FROM play_sessions WHERE finished_at IS NOT NULL')
        Map<Long, Set<LocalDate>> daysByUser = [:].withDefault { [] as Set }
        jdbc.queryForList('SELECT DISTINCT user_id, play_date FROM play_sessions WHERE play_date IS NOT NULL').each { r ->
            daysByUser[(r.user_id as Number).longValue()] << ((java.sql.Date) r.play_date).toLocalDate()
        }
        long returned = daysByUser.count { it.value.size() >= 2 }
        long premiumEver = count('SELECT COUNT(DISTINCT user_id) FROM subscriptions')

        // retention: did a user play exactly 1 / 7 days after the day they signed up?
        int d1Base = 0, d1 = 0, d7Base = 0, d7 = 0
        jdbc.queryForList('SELECT id, created_at FROM users').each { r ->
            LocalDate signup = LocalDate.ofInstant(inst(r.created_at), z)
            Set<LocalDate> ds = daysByUser[(r.id as Number).longValue()]
            if (!signup.plusDays(1).isAfter(today)) { d1Base++; if (ds.contains(signup.plusDays(1))) d1++ }
            if (!signup.plusDays(7).isAfter(today)) { d7Base++; if (ds.contains(signup.plusDays(7))) d7++ }
        }
        [
            days: n, from: from.toString(), to: today.toString(), series: series, games: games, categories: categories,
            funnel: [
                [step: 'Registered', users: registered],
                [step: 'Picked goals', users: onboarded],
                [step: 'Played a game', users: played],
                [step: 'Came back another day', users: returned],
                [step: 'Went Premium', users: premiumEver],
            ],
            retention: [
                d1: [eligible: d1Base, retained: d1, pct: d1Base ? Math.round(d1 * 1000.0 / d1Base) / 10.0 : null],
                d7: [eligible: d7Base, retained: d7, pct: d7Base ? Math.round(d7 * 1000.0 / d7Base) / 10.0 : null],
            ],
            playsByHour: (0..23).collect { [hour: it, plays: byHour[it]] },
            zone: z.id,
        ]
    }

    // ---------------------------------------------------------------- actions (all logged)
    static final Set<Integer> GRANT_DAYS = [7, 30, 90, 365] as Set

    private void log(User admin, User target, String action, String details) {
        jdbc.update('INSERT INTO admin_actions (admin_id, admin_name, target_user_id, target_name, action, details, created_at) VALUES (?,?,?,?,?,?,?)',
            admin?.id, admin?.name?.take(80), target?.id, target?.name?.take(80), action, details?.take(500), ts(Instant.now()))
    }

    private String day(Instant i) { i == null ? '' : java.time.format.DateTimeFormatter.ofPattern('d MMM yyyy').format(i.atZone(zone())) }

    private User target(Long id) { userRepo.findById(id).orElseThrow { ApiException.notFound('User not found.') } }

    /** Free Premium from an admin. Stored as an ADMIN subscription so billing recomputes keep it. Extends any current Premium. */
    @Transactional
    Map grantPremium(User admin, Long id, Object daysIn) {
        if (!(daysIn instanceof Number) || !((daysIn as int) in GRANT_DAYS) || (daysIn as double) != (daysIn as int)) {
            throw ApiException.badRequest('days must be one of 7, 30, 90 or 365.')
        }
        int days = daysIn as int
        User u = target(id)
        Instant now = Instant.now()
        Instant from = u.premium ? u.premiumUntil : now
        Instant end = from + Duration.ofDays(days)
        Subscription s = new Subscription(userId: u.id, provider: 'ADMIN', externalId: "admin-${u.id}-${now.toEpochMilli()}".toString(),
            plan: "admin-${days}d".toString(), status: 'ACTIVE', currentPeriodEnd: end, updatedAt: now)
        subs.save(s)
        u = billing.recompute(u)
        log(admin, u, 'GRANT_PREMIUM', "${days} days, until ${day(end)}".toString())
        userDetail(u.id)
    }

    /** Ends admin-granted Premium. Paid subscriptions (Stripe / Google Play) are not touched. */
    @Transactional
    Map revokePremium(User admin, Long id) {
        User u = target(id)
        Instant now = Instant.now()
        def grants = subs.findByUserId(u.id).findAll { it.provider == 'ADMIN' && it.status == 'ACTIVE' }
        if (!grants) throw new ApiException(HttpStatus.CONFLICT, 'NO_GRANT', 'This user has no admin-granted Premium to revoke.')
        grants.each { it.status = 'CANCELED'; it.currentPeriodEnd = now; it.updatedAt = now; subs.save(it) }
        u = billing.recompute(u)
        log(admin, u, 'REVOKE_PREMIUM', u.premium ? "admin grant ended; still Premium from a paid plan until ${day(u.premiumUntil)}".toString() : 'admin grant ended')
        userDetail(u.id)
    }

    @Transactional
    Map setDisabled(User admin, Long id, Object disabledIn, Object reasonIn) {
        if (!(disabledIn instanceof Boolean)) throw ApiException.badRequest('disabled must be true or false.')
        boolean disable = disabledIn as boolean
        String reason = reasonIn instanceof String ? (reasonIn as String).trim().take(200) : null
        User u = target(id)
        if (disable && u.id == admin.id) throw ApiException.badRequest("You can't disable your own account.")
        if (disable && users.isAdmin(u)) throw ApiException.badRequest("Admins can't be disabled here. Remove their admin access first.")
        if (u.disabled == disable) return userDetail(u.id)
        u.disabled = disable
        u.disabledReason = disable ? (reason ?: null) : null
        userRepo.save(u)
        disabledUsers.set(u.id, disable)
        log(admin, u, disable ? 'DISABLE_USER' : 'ENABLE_USER', disable ? (reason ? "reason: ${reason}".toString() : null) : null)
        userDetail(u.id)
    }

    /** All users matching q as CSV (cells that look like formulas are prefixed with ' so spreadsheets don't run them). */
    String exportCsv(User admin, String q) {
        List<Map> rows = []
        int page = 0
        while (true) {
            Map r = listUsers(q, 'created', 'asc', page++, 100)
            rows.addAll(r.users as List<Map>)
            if ((r.users as List).size() < 100) break
        }
        def cell = { Object v ->
            String s = v == null ? '' : v.toString()
            if (s && '=+-@\t\r'.indexOf(s.charAt(0) as int) >= 0) s = "'" + s
            '"' + s.replace('"', '""') + '"'
        }
        List<String> head = ['id', 'name', 'email', 'phone', 'signs_in_with', 'joined', 'last_login', 'last_active', 'games', 'plan', 'premium_until', 'admin', 'disabled']
        StringBuilder sb = new StringBuilder(head.join(',')).append('\r\n')
        rows.each { u ->
            sb.append([u.id, u.name, u.email, u.phone, (u.authMethods as List).join(' '), u.createdAt, u.lastLoginAt, u.lastSeenAt,
                       u.plays, u.premium ? 'premium' : 'free', u.premiumUntil, u.admin, u.disabled].collect(cell).join(',')).append('\r\n')
        }
        log(admin, null, 'EXPORT_USERS', "${rows.size()} users${q?.trim() ? ", search: ${q.trim()}" : ''}".toString())
        sb.toString()
    }

    Map actions(int page, int size) {
        int lim = Math.max(1, Math.min(100, size))
        int off = Math.max(0, page) * lim
        long total = count('SELECT COUNT(*) FROM admin_actions')
        List<Map> rows = jdbc.queryForList("SELECT * FROM admin_actions ORDER BY created_at DESC, id DESC LIMIT ${lim} OFFSET ${off}".toString()).collect { r ->
            [id: r.id, adminId: r.admin_id, adminName: r.admin_name, targetUserId: r.target_user_id, targetName: r.target_name,
             action: r.action, details: r.details, createdAt: inst(r.created_at)?.toString()]
        }
        [total: total, page: page, size: lim, actions: rows]
    }
}
