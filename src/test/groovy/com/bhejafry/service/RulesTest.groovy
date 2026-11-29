package com.bhejafry.service

import org.junit.jupiter.api.Test

import java.time.LocalDate

class RulesTest {
    static final LocalDate TODAY = LocalDate.of(2026, 11, 27)

    @Test
    void 'streak counts back from today, or from yesterday if today is not played yet'() {
        assert StatsService.currentStreak([TODAY, TODAY.minusDays(1), TODAY.minusDays(2)], TODAY) == 3
        assert StatsService.currentStreak([TODAY.minusDays(1), TODAY.minusDays(2)], TODAY) == 2
        assert StatsService.currentStreak([TODAY.minusDays(3)], TODAY) == 0       // two missed days in one week
        assert StatsService.currentStreak([], TODAY) == 0
    }

    // TODAY is Friday 27 Nov 2026; that week runs Mon 23 – Sun 29.
    @Test
    void 'streak freeze forgives one missed day per week'() {
        // missed Wednesday only: kept, and the frozen day doesn't add to the count
        def info = StatsService.streakInfo([TODAY, TODAY.minusDays(1), TODAY.minusDays(3), TODAY.minusDays(4)], TODAY)
        assert info.current == 4 && info.frozenDays == ['2026-11-25'] && info.freezeUsedThisWeek

        // missed yesterday, today not played yet: still alive, but missing today too would break it
        info = StatsService.streakInfo([TODAY.minusDays(2), TODAY.minusDays(3)], TODAY)
        assert info.current == 2 && info.atRisk && !info.playedToday

        // two misses in the same week break it
        assert StatsService.currentStreak([TODAY, TODAY.minusDays(3)], TODAY) == 1

        // one miss in each of two different weeks is fine (Sun 15 and Sun 22)
        def days = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14].collect { TODAY.minusDays(it) }
        info = StatsService.streakInfo(days, TODAY)
        assert info.current == 13 && info.frozenDays == ['2026-11-15', '2026-11-22']

        // nothing missed this week: freeze still available, not at risk
        info = StatsService.streakInfo([TODAY.minusDays(1), TODAY.minusDays(2)], TODAY)
        assert info.current == 2 && !info.freezeUsedThisWeek && !info.atRisk
    }

    @Test
    void 'best streak finds the longest run'() {
        // gaps on Mon 23 and Wed 18 fall in different weeks, so the freeze bridges both
        def days = [1, 2, 3, 5, 6, 7, 8, 10].collect { TODAY.minusDays(it) }
        assert StatsService.bestStreak(days + days) == 8
        // two missed days in one week (Tue 24, Wed 25) break the run
        def split = [1, 4, 5, 6].collect { TODAY.minusDays(it) }
        assert StatsService.bestStreak(split) == 3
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

    @Test
    void 'review boxes: a miss comes back tomorrow, correct answers space it out until mastered'() {
        assert ReviewService.next(null, null, false, TODAY) == [1, TODAY.plusDays(1)]
        assert ReviewService.next(null, null, true, TODAY) == null                     // never missed: nothing to track
        assert ReviewService.next(1, TODAY.plusDays(1), true, TODAY) == null           // not due yet
        assert ReviewService.next(1, TODAY, true, TODAY) == [2, TODAY.plusDays(3)]
        assert ReviewService.next(2, TODAY, true, TODAY) == [3, TODAY.plusDays(7)]
        assert ReviewService.next(3, TODAY.minusDays(2), true, TODAY) == [4, TODAY.plusDays(16)]
        assert ReviewService.next(4, TODAY, true, TODAY) == [5, null]
        assert ReviewService.next(3, TODAY, false, TODAY) == [1, TODAY.plusDays(1)]
    }

    @Test
    void 'daily puzzle is the same for a date, cycles through every game, and ranks fairly'() {
        assert PuzzleService.forDate(TODAY) == PuzzleService.forDate(LocalDate.of(2026, 11, 27))
        assert PuzzleService.forDate(PuzzleService.EPOCH).number == 1
        int n = PuzzleService.POOL.size()
        List<String> cycle = (0..<n).collect { PuzzleService.forDate(PuzzleService.EPOCH.plusDays(it)).gameId }
        assert cycle.toSet() == PuzzleService.POOL.toSet()
        assert PuzzleService.forDate(TODAY).seed != PuzzleService.forDate(TODAY.plusDays(1)).seed
        assert PuzzleService.beat(1, 1) == 100
        assert PuzzleService.beat(1, 5) == 100 && PuzzleService.beat(5, 5) == 0 && PuzzleService.beat(3, 5) == 50
        assert PuzzleService.shortName('Priya Sharma') == 'Priya S.'
        assert PuzzleService.shortName('Ravi') == 'Ravi'
        assert PuzzleService.shortName('  ') == ''  || PuzzleService.shortName('  ') == 'Player'
    }
}
