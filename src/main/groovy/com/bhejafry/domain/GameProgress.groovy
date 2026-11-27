package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant

@Entity
@Table(name = 'game_progress')
class GameProgress {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(name = 'user_id', nullable = false)
    Long userId

    @Column(name = 'game_id', nullable = false)
    String gameId

    @Column(nullable = false)
    int level = 1

    @Column(name = 'best_score')
    Integer bestScore

    @Column(nullable = false)
    int plays = 0

    @Column(name = 'last_played_at')
    Instant lastPlayedAt
}
