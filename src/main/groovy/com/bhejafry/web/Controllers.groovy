package com.bhejafry.web

import com.bhejafry.auth.GoogleTokenVerifier
import com.bhejafry.auth.OtpService
import com.bhejafry.config.AppProperties
import com.bhejafry.security.CurrentUser
import com.bhejafry.service.*
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

class RegisterRequest {
    @NotBlank @Size(max = 80) String name
    @NotBlank @Email @Size(max = 190) String email
    @NotBlank @Size(min = 8, max = 100) String password
}

class LoginRequest {
    @NotBlank String email
    @NotBlank String password
}

@RestController
@RequestMapping('/api/auth')
class AuthController {
    private final UserService users
    private final LoginThrottle throttle

    AuthController(UserService users, LoginThrottle throttle) { this.users = users; this.throttle = throttle }

    @PostMapping('/register')
    Map register(@Valid @RequestBody RegisterRequest r) { users.register(r.name, r.email, r.password) }

    @PostMapping('/login')
    Map login(@Valid @RequestBody LoginRequest r) {
        throttle.check(r.email)
        try {
            Map out = users.login(r.email, r.password)
            throttle.success(r.email)
            out
        } catch (ApiException e) {
            throttle.failure(r.email)
            throw e
        }
    }
}

@RestController
@RequestMapping('/api/auth')
class SsoController {
    private final UserService users
    private final GoogleTokenVerifier google
    private final OtpService otp
    private final AppProperties props

    SsoController(UserService users, GoogleTokenVerifier google, OtpService otp, AppProperties props) {
        this.users = users; this.google = google; this.otp = otp; this.props = props
    }

    /** Which sign-in options the clients should show. */
    @GetMapping('/config')
    Map config() {
        [googleClientId: props.auth.googleClientIdList() ? props.auth.googleClientIdList()[0] : null,
         phoneOtp: true, otpDevMode: props.auth.otp.devMode,
         sentryDsn: props.monitoring.webDsn ?: null, environment: props.monitoring.environment]
    }

    @PostMapping('/google')
    Map google(@RequestBody Map body) {
        if (!google.enabled) throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, 'GOOGLE_DISABLED', 'Google sign-in is not set up yet.')
        String idToken = body.idToken as String
        if (!idToken) throw ApiException.badRequest('idToken is required.')
        users.googleLogin(google.verify(idToken))
    }

    @PostMapping('/otp/request')
    Map otpRequest(@RequestBody Map body) { otp.request(body.phone as String) }

    @PostMapping('/otp/verify')
    Map otpVerify(@RequestBody Map body) {
        String name = body.name instanceof String ? body.name as String : null
        // a new number without a name: check the code but keep it valid so the app can ask for the name and retry
        String phone = OtpService.normalise(body.phone as String)
        boolean needsName = !users.phoneExists(phone) && !name?.trim()
        otp.check(phone, body.code as String, !needsName)
        users.phoneLogin(phone, name)
    }
}

@RestController
@RequestMapping('/api/me')
class MeController {
    private final UserService users

    MeController(UserService users) { this.users = users }

    @GetMapping
    Map me() { users.view(users.get(CurrentUser.id())) }

    @PatchMapping
    Map rename(@RequestBody Map body) { users.rename(CurrentUser.id(), body.name as String) }

    @GetMapping('/reminders')
    Map reminders() { UserService.reminders(users.get(CurrentUser.id())) }

    /** Partial update of reminder settings; returns the full user. */
    @PutMapping('/reminders')
    Map setReminders(@RequestBody Map body) { users.setReminders(CurrentUser.id(), body) }

    @PostMapping('/goals')
    Map goals(@RequestBody Map body) {
        // accept only a JSON list of strings; anything else is treated as "no goals" (and rejected by setGoals)
        List<String> goals = body.goals instanceof List ? (body.goals as List).findAll { it instanceof String } as List<String> : []
        boolean adhd = body.adhdMode == true || body.adhdMode == 'true'
        users.setGoals(CurrentUser.id(), goals, adhd)
    }
}

@RestController
@RequestMapping('/api')
class GameController {
    private final GameService games
    private final UserService users
    private final StatsService stats

    private final DailyService daily
    private final com.bhejafry.service.ReviewService reviews
    private final com.bhejafry.service.PuzzleService puzzles

    GameController(GameService games, UserService users, StatsService stats, DailyService daily,
                   com.bhejafry.service.ReviewService reviews, com.bhejafry.service.PuzzleService puzzles) {
        this.games = games; this.users = users; this.stats = stats; this.daily = daily
        this.reviews = reviews; this.puzzles = puzzles
    }

    /** Spaced-repetition deck for the English games: what's due today, learning and mastered. */
    @GetMapping('/review')
    Map review() { reviews.overview(CurrentUser.id(), stats.today()) }

    /** Today's shared puzzle with the player's rank and the top of the leaderboard. */
    @GetMapping('/puzzle')
    Map puzzle() { puzzles.view(CurrentUser.id(), stats.today()) }

    @GetMapping('/games')
    List<Map> all() { games.all(users.get(CurrentUser.id())) }

    @GetMapping('/daily')
    Map daily() { games.today(users.get(CurrentUser.id())) }

    /** Today's and the next days' picks, so the Android app can unlock the right games offline. */
    @GetMapping('/daily/upcoming')
    List<Map> upcoming(@RequestParam(defaultValue = '7') int days) {
        daily.upcoming(users.get(CurrentUser.id()), stats.today(), days)
    }

    @GetMapping('/stats')
    Map stats() { stats.stats(CurrentUser.id()) }

    /** Mon–Sun summary; weeksAgo=0 is the week ending on the latest Sunday (today on a Sunday). */
    @GetMapping('/stats/weekly')
    Map weekly(@RequestParam(defaultValue = '0') int weeksAgo) { stats.weekly(CurrentUser.id(), weeksAgo) }
}

@RestController
@RequestMapping('/api/play')
class PlayController {
    private final PlayService play

    PlayController(PlayService play) { this.play = play }

    @PostMapping('/{gameId}/start')
    Map start(@PathVariable String gameId, @RequestBody(required = false) Map body) {
        play.start(CurrentUser.id(), gameId, body?.puzzle == true)
    }

    @PostMapping('/sessions/{sessionId}/finish')
    Map finish(@PathVariable String sessionId, @RequestBody Map body) {
        // anything that isn't a JSON number counts as 0 rather than blowing up
        def num = { v -> v instanceof Number ? (Number) v : null }
        play.finish(CurrentUser.id(), sessionId, num(body.score), num(body.accuracy), num(body.durationMs),
            body.stats instanceof Map ? body.stats as Map : null)
    }
}

@RestController
@RequestMapping('/api/billing')
class BillingController {
    private final BillingService billing

    BillingController(BillingService billing) { this.billing = billing }

    @GetMapping('/config')
    Map config() { billing.config() }

    @PostMapping('/stripe/checkout')
    Map checkout(@RequestBody Map body) { billing.stripeCheckout(CurrentUser.id(), body.plan as String) }

    @PostMapping('/stripe/webhook')
    ResponseEntity<Void> webhook(@RequestBody String payload, @RequestHeader(name = 'Stripe-Signature', required = false) String sig) {
        billing.stripeWebhook(payload, sig)
        ResponseEntity.ok().build()
    }

    @PostMapping('/google/verify')
    Map google(@RequestBody Map body) {
        billing.googleVerify(CurrentUser.id(), body.productId as String, body.purchaseToken as String)
    }

    @PostMapping('/dev/activate')
    Map devActivate(@RequestBody Map body) { billing.devActivate(CurrentUser.id(), (body.plan ?: 'monthly') as String) }

    @PostMapping('/dev/cancel')
    Map devCancel() { billing.devCancel(CurrentUser.id()) }
}

@RestController
@RequestMapping('/api/journal')
class JournalController {
    private final JournalService journal

    JournalController(JournalService journal) { this.journal = journal }

    @PostMapping
    Map add(@RequestBody Map body) {
        journal.add(CurrentUser.id(), body.kind as String, body.data, body.clientId instanceof String ? body.clientId as String : null)
    }

    @GetMapping
    List<Map> list(@RequestParam String kind) { journal.list(CurrentUser.id(), kind) }

    @DeleteMapping('/{id}')
    ResponseEntity<Void> delete(@PathVariable Long id) {
        journal.delete(CurrentUser.id(), id)
        ResponseEntity.noContent().build()
    }
}

@RestController
@RequestMapping('/api/sync')
class SyncController {
    private final PlayService play

    SyncController(PlayService play) { this.play = play }

    /** Plays finished offline on Android; see docs/OFFLINE.md. */
    @PostMapping('/plays')
    Map plays(@RequestBody Map body) { play.sync(CurrentUser.id(), body.plays instanceof List ? body.plays as List<Map> : []) }
}

/** Admin panel API: every call re-checks that the caller is an admin (403 ADMIN_ONLY otherwise). */
@RestController
@RequestMapping('/api/admin')
class AdminController {
    private final AdminService admin

    AdminController(AdminService admin) { this.admin = admin }

    @GetMapping('/overview')
    Map overview() { admin.requireAdmin(CurrentUser.id()); admin.overview() }

    @GetMapping('/users')
    Map users(@RequestParam(required = false) String q, @RequestParam(defaultValue = 'created') String sort,
              @RequestParam(defaultValue = 'desc') String dir, @RequestParam(defaultValue = '0') int page,
              @RequestParam(defaultValue = '25') int size) {
        admin.requireAdmin(CurrentUser.id())
        admin.listUsers(q, sort, dir, page, size)
    }

    @GetMapping('/users/{id}')
    Map user(@PathVariable Long id) { admin.requireAdmin(CurrentUser.id()); admin.userDetail(id) }

    @GetMapping('/analytics')
    Map analytics(@RequestParam(defaultValue = '30') int days) { admin.requireAdmin(CurrentUser.id()); admin.analytics(days) }

    @PostMapping('/users/{id}/premium')
    Map grantPremium(@PathVariable Long id, @RequestBody Map body) {
        admin.grantPremium(admin.requireAdmin(CurrentUser.id()), id, body.days)
    }

    @DeleteMapping('/users/{id}/premium')
    Map revokePremium(@PathVariable Long id) { admin.revokePremium(admin.requireAdmin(CurrentUser.id()), id) }

    @PostMapping('/users/{id}/disabled')
    Map setDisabled(@PathVariable Long id, @RequestBody Map body) {
        admin.setDisabled(admin.requireAdmin(CurrentUser.id()), id, body.disabled, body.reason)
    }

    @GetMapping(value = '/users.csv', produces = 'text/csv')
    ResponseEntity<String> exportCsv(@RequestParam(required = false) String q) {
        String csv = admin.exportCsv(admin.requireAdmin(CurrentUser.id()), q)
        String name = "bheja-fry-users-${java.time.LocalDate.now()}.csv"
        ResponseEntity.ok()
            .header('Content-Disposition', "attachment; filename=\"${name}\"")
            .header('Content-Type', 'text/csv; charset=utf-8')
            .body('\uFEFF' + csv)   // BOM so Excel reads UTF-8 names correctly
    }

    @GetMapping('/actions')
    Map actions(@RequestParam(defaultValue = '0') int page, @RequestParam(defaultValue = '50') int size) {
        admin.requireAdmin(CurrentUser.id())
        admin.actions(page, size)
    }
}
