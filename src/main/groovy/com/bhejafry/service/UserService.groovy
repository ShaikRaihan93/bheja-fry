package com.bhejafry.service

import com.bhejafry.catalog.Category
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

    UserService(UserRepository users, PasswordEncoder encoder, JwtService jwt, StatsService stats) {
        this.users = users
        this.encoder = encoder
        this.jwt = jwt
        this.stats = stats
    }

    User get(Long id) { users.findById(id).orElseThrow { ApiException.unauthorized('Please log in again.') } }

    @Transactional
    Map register(String name, String email, String password) {
        String normalised = email.trim().toLowerCase()
        if (users.findByEmailIgnoreCase(normalised).present) {
            throw new ApiException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'An account with this email already exists.')
        }
        User u = users.save(new User(name: name.trim(), email: normalised, passwordHash: encoder.encode(password)))
        [token: jwt.issue(u), user: view(u)]
    }

    Map login(String email, String password) {
        User u = users.findByEmailIgnoreCase(email.trim()).orElse(null)
        if (u == null || !encoder.matches(password, u.passwordHash)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, 'BAD_CREDENTIALS', 'Email or password is incorrect.')
        }
        [token: jwt.issue(u), user: view(u)]
    }

    @Transactional
    Map setGoals(Long userId, List<String> goals, boolean adhdMode) {
        def valid = Category.scored()*.name()
        def clean = (goals ?: []).findAll { it in valid }.unique()
        if (!clean) throw ApiException.badRequest('Pick at least one goal.')
        User u = get(userId)
        u.goals = clean.join(',')
        u.adhdMode = adhdMode
        view(users.save(u))
    }

    Map view(User u) {
        Map s = stats.summary(u.id)
        [
            id: u.id, name: u.name, email: u.email,
            premium: u.premium, premiumUntil: u.premiumUntil?.toString(),
            streak: s.streak, bestStreak: s.bestStreak, bhejaScore: s.bhejaScore,
            goals: u.goalList(), adhdMode: u.adhdMode, onboarded: u.goals != null,
        ]
    }
}
