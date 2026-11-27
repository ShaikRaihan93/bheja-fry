package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

@Entity
@Table(name = 'users')
class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(nullable = false)
    String email

    @Column(nullable = false)
    String name

    @Column(name = 'password_hash', nullable = false)
    String passwordHash

    /** Comma-separated category names; null until onboarding is done. */
    String goals

    @Column(name = 'adhd_mode', nullable = false)
    boolean adhdMode = false

    @Column(name = 'premium_until')
    Instant premiumUntil

    @Column(name = 'stripe_customer_id')
    String stripeCustomerId

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()

    boolean isPremium() { premiumUntil != null && premiumUntil.isAfter(Instant.now()) }

    List<String> goalList() { goals ? goals.split(',').toList() : [] }
}
