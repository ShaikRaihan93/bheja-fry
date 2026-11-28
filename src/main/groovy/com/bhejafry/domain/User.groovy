package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

@Entity
@Table(name = 'users')
class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    /** Null for phone-only accounts. */
    String email

    @Column(nullable = false)
    String name

    /** Null for accounts created with Google or phone OTP. */
    @Column(name = 'password_hash')
    String passwordHash

    /** Google account id (`sub`) once the user has signed in with Google. */
    @Column(name = 'google_sub')
    String googleSub

    /** E.164, e.g. +919876543210, once verified by OTP. */
    String phone

    /** Comma-separated category names; null until onboarding is done. */
    String goals

    @Column(name = 'adhd_mode', nullable = false)
    boolean adhdMode = false

    @Column(name = 'premium_until')
    Instant premiumUntil

    @Column(name = 'stripe_customer_id')
    String stripeCustomerId

    /** USER or ADMIN (ADMIN_EMAILS also grants admin; see AdminService). */
    @Column(nullable = false)
    String role = 'USER'

    @Column(name = 'last_login_at')
    Instant lastLoginAt

    /** Last authenticated request, written at most every few minutes (ActivityTracker). */
    @Column(name = 'last_seen_at')
    Instant lastSeenAt

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()

    boolean isPremium() { premiumUntil != null && premiumUntil.isAfter(Instant.now()) }

    List<String> authMethods() {
        [passwordHash ? 'password' : null, googleSub ? 'google' : null, phone ? 'phone' : null].findAll()
    }

    List<String> goalList() { goals ? goals.split(',').toList() : [] }
}
