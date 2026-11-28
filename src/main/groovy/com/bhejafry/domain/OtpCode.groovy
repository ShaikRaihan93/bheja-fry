package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

/** A one-time login code sent by SMS. Only a hash of the code is stored. */
@Entity
@Table(name = 'otp_codes')
class OtpCode {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(nullable = false)
    String phone

    @Column(name = 'code_hash', nullable = false)
    String codeHash

    @Column(name = 'expires_at', nullable = false)
    Instant expiresAt

    @Column(nullable = false)
    int attempts = 0

    @Column(nullable = false)
    boolean used = false

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()
}
