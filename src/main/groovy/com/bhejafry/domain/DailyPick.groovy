package com.bhejafry.domain

import jakarta.persistence.*

import java.time.LocalDate

@Entity
@Table(name = 'daily_picks')
class DailyPick {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id

    @Column(name = 'user_id', nullable = false)
    Long userId

    @Column(name = 'pick_date', nullable = false)
    LocalDate pickDate

    /** Comma-separated game ids, in display order. */
    @Column(name = 'game_ids', nullable = false)
    String gameIds

    List<String> ids() { gameIds.split(',').toList() }
}
