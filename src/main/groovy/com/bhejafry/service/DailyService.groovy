package com.bhejafry.service

import com.bhejafry.catalog.Category
import com.bhejafry.catalog.GameCatalog
import com.bhejafry.catalog.GameDef
import com.bhejafry.config.AppProperties
import com.bhejafry.domain.DailyPick
import com.bhejafry.domain.DailyPickRepository
import com.bhejafry.domain.User
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Service
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.TransactionDefinition
import org.springframework.transaction.support.TransactionTemplate

import java.time.LocalDate

/** Today's free games ("today's thali"): fixed per user per day, one game from each of N different categories. */
@Service
class DailyService {
    private final DailyPickRepository repo
    private final GameCatalog catalog
    private final AppProperties props

    private final TransactionTemplate newTx

    DailyService(DailyPickRepository repo, GameCatalog catalog, AppProperties props, PlatformTransactionManager txManager) {
        this.repo = repo
        this.catalog = catalog
        this.props = props
        this.newTx = new TransactionTemplate(txManager)
        this.newTx.propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
    }

    List<String> picks(User user, LocalDate date) {
        def existing = repo.findByUserIdAndPickDate(user.id, date)
        if (existing.present) return existing.get().ids()
        List<String> yesterday = repo.findByUserIdAndPickDate(user.id, date.minusDays(1)).map { it.ids() }.orElse([])
        List<String> ids = choose(user, date, yesterday)
        // Insert in a separate transaction: if another request creates the same day's picks at the same moment,
        // the unique-key clash must not poison the caller's transaction. Then read back whichever row won.
        try {
            newTx.executeWithoutResult { repo.saveAndFlush(new DailyPick(userId: user.id, pickDate: date, gameIds: ids.join(','))) }
            ids
        } catch (DataIntegrityViolationException ignored) {
            newTx.execute { repo.findByUserIdAndPickDate(user.id, date).get().ids() } as List<String>
        }
    }

    List<String> choose(User user, LocalDate date, List<String> avoid) {
        Random rnd = new Random(user.id * 1_000_003L + date.toEpochDay())
        int n = Math.min(props.freeGamesPerDay, Category.scored().size())
        List<Category> goals = user.goalList().findResults { name -> Category.scored().find { it.name() == name } }
        List<Category> chosen
        if (user.adhdMode) {
            // Focus mode: mostly attention / working-memory / executive, plus one of the user's other goals if they have one
            List<Category> adhd = [Category.FOCUS, Category.MEMORY, Category.EXECUTIVE]
            List<Category> extra = goals - adhd
            Collections.shuffle(adhd = new ArrayList(adhd), rnd)
            Collections.shuffle(extra = new ArrayList(extra), rnd)
            chosen = extra ? adhd.take(n - 1) + extra.take(1) : adhd.take(n)
        } else {
            List<Category> others = Category.scored() - goals
            Collections.shuffle(goals = new ArrayList(goals), rnd)
            Collections.shuffle(others = new ArrayList(others), rnd)
            // Mostly goal categories, but sometimes a "new flavour" when goals already fill every slot
            chosen = (goals + others).take(n)
            if (goals.size() >= n && others && rnd.nextInt(3) == 0) chosen[n - 1] = others[0]
        }
        chosen.collect { Category c ->
            List<GameDef> pool = catalog.inCategory(c).findAll { it.countsForScore() }
            List<GameDef> fresh = pool.findAll { !(it.id in avoid) }
            List<GameDef> from = fresh ?: pool
            from[rnd.nextInt(from.size())].id
        }
    }

    /** Picks for `from` and the following days, created now so they never change (offline play uses them). */
    List<Map> upcoming(User user, LocalDate from, int days) {
        (0..<Math.max(1, Math.min(14, days))).collect { int i ->
            LocalDate d = from.plusDays(i)
            [date: d.toString(), gameIds: picks(user, d)]
        }
    }

    boolean isUnlocked(User user, GameDef game, List<String> todayPicks) {
        game.alwaysFree || user.premium || game.id in todayPicks
    }
}
