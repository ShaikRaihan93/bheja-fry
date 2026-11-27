package com.bhejafry.service

import org.junit.jupiter.api.Test

import java.time.LocalDate

class RulesTest {
    static final LocalDate TODAY = LocalDate.of(2026, 11, 27)

    @Test
    void 'streak counts back from today, or from yesterday if today is not played yet'() {
        assert StatsService.currentStreak([TODAY, TODAY.minusDays(1), TODAY.minusDays(2)], TODAY) == 3
        assert StatsService.currentStreak([TODAY.minusDays(1), TODAY.minusDays(2)], TODAY) == 2
        assert StatsService.currentStreak([TODAY.minusDays(2)], TODAY) == 0
        assert StatsService.currentStreak([], TODAY) == 0
    }

    @Test
    void 'best streak finds the longest run'() {
        def days = [1, 2, 3, 5, 6, 7, 8, 10].collect { TODAY.minusDays(it) }
        assert StatsService.bestStreak(days + days) == 4
        assert StatsService.bestStreak([]) == 0
    }

    @Test
    void 'adaptive level moves up, down or stays between 1 and 10'() {
        assert PlayService.nextLevel(3, 0.9) == 4
        assert PlayService.nextLevel(3, 0.7) == 3
        assert PlayService.nextLevel(3, 0.4) == 2
        assert PlayService.nextLevel(10, 1.0) == 10
        assert PlayService.nextLevel(1, 0.0) == 1
    }

    @Test
    void 'tiers'() {
        assert Tiers.of(0) == 'Kaccha'
        assert Tiers.of(250) == 'Tadka'
        assert Tiers.of(450) == 'Crispy'
        assert Tiers.of(700) == 'Masaledar'
        assert Tiers.of(1000) == 'Bheja Master'
    }
}
