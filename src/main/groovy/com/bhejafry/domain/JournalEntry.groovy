package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

@Entity
@Table(name = 'journal_entries')
class JournalEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(name = 'user_id', nullable = false)
    Long userId

    @Column(nullable = false)
    String kind

    @Column(name = 'data_json', nullable = false, columnDefinition = 'TEXT')
    String dataJson

    /** Set by the Android app for entries written offline, so a retried upload is not stored twice. */
    @Column(name = 'client_id')
    String clientId

    @Column(name = 'created_at', nullable = false)
    Instant createdAt = Instant.now()
}
