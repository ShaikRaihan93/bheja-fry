package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

@Entity
@Table(name = 'subscriptions')
class Subscription {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(name = 'user_id', nullable = false)
    Long userId

    /** STRIPE | GOOGLE | DEV */
    @Column(nullable = false)
    String provider

    /** Stripe subscription id, Google purchase token, or a dev id. */
    @Column(name = 'external_id', nullable = false)
    String externalId

    @Column(nullable = false)
    String plan

    /** ACTIVE | CANCELED | EXPIRED | PENDING | ON_HOLD */
    @Column(nullable = false)
    String status

    @Column(name = 'current_period_end')
    Instant currentPeriodEnd

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()

    @Column(name = 'updated_at', nullable = false)
    Instant updatedAt = Instant.now()
}
