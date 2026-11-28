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

    /** Disabled by an admin: can't sign in, and existing tokens stop working. */
    @Column(nullable = false)
    boolean disabled = false

    @Column(name = 'disabled_reason')
    String disabledReason

    // Reminder preferences. The Android app schedules local notifications from these (web has no background push).
    @Column(name = 'reminder_daily', nullable = false)
    boolean reminderDaily = true

    /** HH:mm, app zone. */
    @Column(name = 'reminder_time', nullable = false)
    String reminderTime = '09:00'

    @Column(name = 'reminder_streak', nullable = false)
    boolean reminderStreak = true

    @Column(name = 'reminder_weekly', nullable = false)
    boolean reminderWeekly = true

    @Column(name = 'quiet_start', nullable = false)
    String quietStart = '22:00'

    @Column(name = 'quiet_end', nullable = false)
    String quietEnd = '08:00'

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()

    boolean isPremium() { premiumUntil != null && premiumUntil.isAfter(Instant.now()) }

    List<String> authMethods() {
        [passwordHash ? 'password' : null, googleSub ? 'google' : null, phone ? 'phone' : null].findAll()
    }

    List<String> goalList() { goals ? goals.split(',').toList() : [] }
}
