package com.bhejafry.service

import com.bhejafry.catalog.GameCatalog
import com.bhejafry.catalog.GameDef
import com.bhejafry.domain.GameProgress
import com.bhejafry.domain.GameProgressRepository
import com.bhejafry.domain.PlaySessionRepository
import com.bhejafry.domain.User
import org.springframework.stereotype.Service

import java.time.LocalDate

@Service
class GameService {
    private final GameCatalog catalog
    private final DailyService daily
    private final GameProgressRepository progressRepo
    private final PlaySessionRepository sessions
    private final StatsService stats

    GameService(GameCatalog catalog, DailyService daily, GameProgressRepository progressRepo,
                PlaySessionRepository sessions, StatsService stats) {
        this.catalog = catalog
        this.daily = daily
        this.progressRepo = progressRepo
        this.sessions = sessions
        this.stats = stats
    }

    /** Everything needed to render game cards for one user today. */
    private Map context(User user) {
        LocalDate today = stats.today()
        [
            picks: daily.picks(user, today),
            progress: progressRepo.findByUserId(user.id).collectEntries { [it.gameId, it] },
            playedToday: sessions.findByUserIdAndPlayDate(user.id, today).findAll { it.finishedAt }*.gameId as Set,
            today: today,
        ]
    }

    Map view(User user, GameDef g, Map ctx) {
        GameProgress p = ctx.progress[g.id]
        [
            id: g.id, name: g.name, category: g.category.name(), categoryLabel: g.category.label,
            description: g.description, skills: g.skills*.name(), unscored: g.unscored, isNew: GameCatalog.isNew(g.id),
            unlocked: daily.isUnlocked(user, g, ctx.picks), todayPick: g.id in ctx.picks,
            playedToday: g.id in ctx.playedToday, level: p?.level ?: 1, best: p?.bestScore,
        ]
    }

    List<Map> all(User user) {
        Map ctx = context(user)
        catalog.games.collect { view(user, it, ctx) }
    }

    Map today(User user) {
        Map ctx = context(user)
        List<Map> games = ctx.picks.collect { view(user, catalog.find(it), ctx) }
        Map s = stats.summary(user.id)
        [date: ctx.today.toString(), games: games, done: games.count { it.playedToday }, total: games.size(), streak: s.streak]
    }
}
