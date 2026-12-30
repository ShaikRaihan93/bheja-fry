package com.bhejafry.service

import com.bhejafry.auth.GoogleIdentity
import com.bhejafry.catalog.Category
import com.bhejafry.domain.DailyPickRepository
import com.bhejafry.domain.User
import com.bhejafry.domain.UserRepository
import com.bhejafry.security.JwtService
import com.bhejafry.web.ApiException
import org.springframework.http.HttpStatus
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class UserService {
    private final UserRepository users
    private final PasswordEncoder encoder
    private final JwtService jwt
    private final StatsService stats
    private final DailyPickRepository picks

    private final com.bhejafry.config.AppProperties props

    UserService(UserRepository users, PasswordEncoder encoder, JwtService jwt, StatsService stats, DailyPickRepository picks, com.bhejafry.config.AppProperties props) {
        this.users = users
        this.encoder = encoder
        this.jwt = jwt
        this.stats = stats
        this.picks = picks
        this.props = props
    }

    /** Every sign-in path ends here: stamp last login, then issue the JWT. */
    private String issueFor(User u) {
        if (u.disabled) throw disabledError()
        u.lastLoginAt = java.time.Instant.now()
        u.lastSeenAt = u.lastLoginAt
        users.save(u)
        jwt.issue(u)
    }

    static ApiException disabledError() {
        new ApiException(HttpStatus.FORBIDDEN, 'ACCOUNT_DISABLED', 'This account has been disabled. Please contact support.')
    }

    boolean isAdmin(User u) { u.role == 'ADMIN' || (u.email && u.email.toLowerCase() in props.admin.emailSet()) }

    User get(Long id) { users.findById(id).orElseThrow { ApiException.unauthorized('Please log in again.') } }

    @Transactional
    Map register(String name, String email, String password) {
        String normalised = email.trim().toLowerCase()
        if (users.findByEmailIgnoreCase(normalised).present) {
            throw new ApiException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'An account with this email already exists.')
        }
        User u = users.save(new User(name: name.trim(), email: normalised, passwordHash: encoder.encode(password)))
        [token: issueFor(u), user: view(u)]
    }

    Map login(String email, String password) {
        User u = users.findByEmailIgnoreCase(email.trim()).orElse(null)
        // accounts created with Google or phone have no password: same answer as a wrong password
        if (u == null || !u.passwordHash || !encoder.matches(password, u.passwordHash)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, 'BAD_CREDENTIALS', 'Email or password is incorrect.')
        }
        [token: issueFor(u), user: view(u)]
    }

    /** Sign in (or sign up) with a verified Google identity. Links to an existing account with the same verified email. */
    @Transactional
    Map googleLogin(GoogleIdentity g) {
        if (g == null || !g.emailVerified || !g.email) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, 'GOOGLE_INVALID', "Google sign-in didn't work. Please try again.")
        }
        boolean created = false
        User u = users.findByGoogleSub(g.sub).orElse(null)
        if (u == null) {
            u = users.findByEmailIgnoreCase(g.email.trim()).orElse(null)
            if (u != null) {
                u.googleSub = g.sub
            } else {
                String name = (g.name ?: g.email.split('@')[0]).trim()
                u = new User(name: name.take(80), email: g.email.trim().toLowerCase(), googleSub: g.sub)
                created = true
            }
            u = users.save(u)
        }
        [token: issueFor(u), user: view(u), created: created]
    }

    /** Sign in (or sign up) with a phone number that OtpService has just verified. */
    @Transactional
    Map phoneLogin(String phone, String name) {
        User u = users.findByPhone(phone).orElse(null)
        boolean created = false
        if (u == null) {
            if (!name?.trim()) throw new ApiException(HttpStatus.BAD_REQUEST, 'NAME_REQUIRED', 'What should we call you?')
            u = users.save(new User(name: name.trim().take(80), phone: phone))
            created = true
        }
        [token: issueFor(u), user: view(u), created: created]
    }

    boolean phoneExists(String phone) { users.findByPhone(phone).present }

    @Transactional
    Map rename(Long userId, String name) {
        String clean = name?.trim()
        if (!clean || clean.length() > 80) throw ApiException.badRequest('Name must be 1 to 80 characters.')
        User u = get(userId)
        u.name = clean
        view(users.save(u))
    }

    @Transactional
    Map setGoals(Long userId, List<String> goals, boolean adhdMode) {
        def valid = Category.scored()*.name()
        List<String> clean = (goals ?: []).findAll { it in valid }.unique()
        if (clean.isEmpty()) throw ApiException.badRequest('Pick at least one goal.')
        User u = get(userId)
        boolean changed = u.goals != clean.join(',') || u.adhdMode != adhdMode
        u.goals = clean.join(',')
        u.adhdMode = adhdMode
        // days already picked ahead for offline play follow the new goals; today's thali stays
        if (changed) picks.deleteByUserIdAndPickDateAfter(u.id, stats.today())
        view(users.save(u))
    }

    static final java.util.regex.Pattern HHMM = ~/^([01]\d|2[0-3]):[0-5]\d$/

    static Map reminders(User u) {
        [daily: u.reminderDaily, time: u.reminderTime, streak: u.reminderStreak, weekly: u.reminderWeekly,
         quietStart: u.quietStart, quietEnd: u.quietEnd]
    }

    /** Partial update: only the fields present are changed; wrong types or times are a 400. */
    @Transactional
    Map setReminders(Long userId, Map body) {
        User u = get(userId)
        def bool = { String k -> 
            def v = body[k]
            if (!(v instanceof Boolean)) throw ApiException.badRequest("${k} must be true or false.".toString())
            v as boolean
        }
        def time = { String k ->
            def v = body[k]
            if (!(v instanceof String) || !(v ==~ HHMM)) throw ApiException.badRequest("${k} must be a time like 09:00.".toString())
            v as String
        }
        if (body.containsKey('daily')) u.reminderDaily = bool('daily')
        if (body.containsKey('streak')) u.reminderStreak = bool('streak')
        if (body.containsKey('weekly')) u.reminderWeekly = bool('weekly')
        if (body.containsKey('time')) u.reminderTime = time('time')
        if (body.containsKey('quietStart')) u.quietStart = time('quietStart')
        if (body.containsKey('quietEnd')) u.quietEnd = time('quietEnd')
        view(users.save(u))
    }

    Map view(User u) {
        Map s = stats.summary(u.id)
        [
            id: u.id, name: u.name, email: u.email, phone: u.phone, authMethods: u.authMethods(),
            premium: u.premium, premiumUntil: u.premiumUntil?.toString(),
            streak: s.streak, bestStreak: s.bestStreak, streakFreeze: s.streakFreeze, bhejaScore: s.bhejaScore,
            reminders: reminders(u),
            goals: u.goalList(), adhdMode: u.adhdMode, onboarded: u.goals != null, admin: isAdmin(u),
        ]
    }
}
