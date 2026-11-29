package com.bhejafry.domain

import jakarta.persistence.*

import java.time.Instant
import java.time.LocalDate

@Entity
@Table(name = 'play_sessions')
class PlaySession {
    @Id
    String id

    @Column(name = 'user_id', nullable = false)
    Long userId

    @Column(name = 'game_id', nullable = false)
    String gameId

    @Column(nullable = false)
    int level

    @Column(nullable = false)
    long seed

    @Column(name = 'started_at', nullable = false)
    Instant startedAt

    @Column(name = 'finished_at')
    Instant finishedAt

    /** Local calendar day (app zone) the game was finished on. */
    @Column(name = 'play_date')
    LocalDate playDate

    Integer score
    Double accuracy

    @Column(name = 'duration_ms')
    Long durationMs

    @Column(name = 'stats_json', columnDefinition = 'TEXT')
    String statsJson

    /** Set when this is an attempt at that day's shared puzzle. */
    @Column(name = 'puzzle_date')
    LocalDate puzzleDate
}
