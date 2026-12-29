package com.bhejafry.app.data

import kotlinx.serialization.Serializable

@Serializable
data class User(
    val id: String = "",
    val name: String = "",
    /** Null for phone-only accounts. */
    val email: String? = null,
    /** E.164, e.g. +919876543210, or null. */
    val phone: String? = null,
    /** e.g. ["password", "google", "phone"]. */
    val authMethods: List<String> = emptyList(),
    val premium: Boolean = false,
    val premiumUntil: String? = null,
    val streak: Int = 0,
    val bestStreak: Int = 0,
    val bhejaScore: Int = 0,
    val goals: List<String> = emptyList(),
    val adhdMode: Boolean = false,
    val streakFreeze: StreakFreeze = StreakFreeze(),
    val reminders: Reminders = Reminders(),
    // Older backends may not send this; treat a missing flag as "already onboarded".
    val onboarded: Boolean = true,
)

/** One missed day per Mon–Sun week doesn't break the streak. */
@Serializable
data class StreakFreeze(
    val usedThisWeek: Boolean = false,
    val frozenDays: List<String> = emptyList(),
    val atRisk: Boolean = false,
    val playedToday: Boolean = false,
)

/** Reminder settings, stored on the server; the app schedules local notifications from them. Times are HH:mm. */
@Serializable
data class Reminders(
    val daily: Boolean = true,
    val time: String = "09:00",
    val streak: Boolean = true,
    val weekly: Boolean = true,
    val quietStart: String = "22:00",
    val quietEnd: String = "08:00",
)

/** Partial update: null fields are left out of the JSON (explicitNulls = false). */
@Serializable
data class RemindersUpdate(
    val daily: Boolean? = null,
    val time: String? = null,
    val streak: Boolean? = null,
    val weekly: Boolean? = null,
    val quietStart: String? = null,
    val quietEnd: String? = null,
)

@Serializable
data class WeekDay(val date: String, val plays: Int = 0, val frozen: Boolean = false)

@Serializable
data class WeekScore(val before: Int = 0, val after: Int = 0, val change: Int = 0, val tier: String? = null)

@Serializable
data class WeekSkill(val skill: String, val label: String = "", val before: Int = 0, val after: Int = 0, val change: Int = 0, val isNew: Boolean = false)

@Serializable
data class WeekBestGame(val id: String, val name: String = "", val category: String = "", val score: Int = 0, val level: Int = 1)

@Serializable
data class WeekCategory(val category: String, val plays: Int = 0)

@Serializable
data class WeeklyReport(
    val from: String = "",
    val to: String = "",
    val weeksAgo: Int = 0,
    val inProgress: Boolean = false,
    val plays: Int = 0,
    val minutes: Int = 0,
    val prevMinutes: Int = 0,
    val daysTrained: Int = 0,
    val days: List<WeekDay> = emptyList(),
    val bhejaScore: WeekScore = WeekScore(),
    val skills: List<WeekSkill> = emptyList(),
    val topSkill: WeekSkill? = null,
    val newSkills: Int = 0,
    val bestGame: WeekBestGame? = null,
    val newBests: Int = 0,
    val categories: List<WeekCategory> = emptyList(),
    val streak: Int = 0,
    val bestStreak: Int = 0,
    val headline: String = "",
)

@Serializable
data class AuthResponse(val token: String, val user: User, val created: Boolean = false)

@Serializable
data class AuthConfig(val googleClientId: String? = null, val phoneOtp: Boolean = true, val otpDevMode: Boolean = false)

@Serializable
data class GoogleAuthRequest(val idToken: String)

@Serializable
data class OtpRequest(val phone: String)

@Serializable
data class OtpRequestResponse(
    val phone: String = "",
    val expiresInSec: Int = 300,
    val resendInSec: Int = 30,
    val devCode: String? = null,
)

@Serializable
data class OtpVerifyRequest(val phone: String, val code: String, val name: String? = null)

@Serializable
data class UpdateMeRequest(val name: String)

@Serializable
data class LoginRequest(val email: String, val password: String)

@Serializable
data class RegisterRequest(val name: String, val email: String, val password: String)

@Serializable
data class GoalsRequest(val goals: List<String>, val adhdMode: Boolean)

@Serializable
data class Game(
    val id: String,
    val name: String = "",
    val category: String = "FOCUS",
    val description: String = "",
    val skills: List<String> = emptyList(),
    val unscored: Boolean = false,
    val isNew: Boolean = false,
    val unlocked: Boolean = false,
    val todayPick: Boolean = false,
    val playedToday: Boolean = false,
    val level: Int = 1,
    val best: Int? = null,
)

@Serializable
data class Daily(
    val date: String = "",
    val games: List<Game> = emptyList(),
    val done: Int = 0,
    val total: Int = 3,
    val streak: Int = 0,
)

@Serializable
data class CategoryScore(
    val category: String,
    val score: Int = 0,
    val tier: String? = null,
    val plays: Int = 0,
)

@Serializable
data class SkillScore(
    val skill: String,
    val label: String = "",
    val score: Int = 0,
    val tier: String? = null,
)

@Serializable
data class HistoryPoint(val date: String, val score: Int = 0)

@Serializable
data class GameStat(
    val id: String,
    val name: String = "",
    val category: String = "FOCUS",
    val best: Int? = null,
    val plays: Int = 0,
    val level: Int = 1,
)

@Serializable
data class Stats(
    val bhejaScore: Int = 0,
    val tier: String? = null,
    val streak: Int = 0,
    val bestStreak: Int = 0,
    val streakFreeze: StreakFreeze = StreakFreeze(),
    val totalPlays: Int = 0,
    val categories: List<CategoryScore> = emptyList(),
    val skills: List<SkillScore> = emptyList(),
    val history: List<HistoryPoint> = emptyList(),
    val games: List<GameStat> = emptyList(),
    val insights: List<String> = emptyList(),
)

@Serializable
data class Plan(
    val id: String,
    val label: String = "",
    val price: String = "",
    val interval: String = "",
    val googleProductId: String? = null,
)

@Serializable
data class BillingConfig(
    val devMode: Boolean = false,
    val stripeEnabled: Boolean = false,
    val googleEnabled: Boolean = false,
    val plans: List<Plan> = emptyList(),
)

@Serializable
data class VerifyRequest(val productId: String, val purchaseToken: String)

@Serializable
data class PlanRequest(val plan: String)

@Serializable
data class ApiErrorBody(
    val error: String? = null,
    val message: String? = null,
    val attemptsLeft: Int? = null,
    val retryInSec: Int? = null,
)

/** Proficiency tiers, mirrored from the backend so the UI can label scores even if a tier string is missing. */
object Tiers {
    val all = listOf("Kaccha", "Tadka", "Crispy", "Masaledar", "Bheja Master")
    fun forScore(score: Int): String = when {
        score >= 800 -> "Bheja Master"
        score >= 600 -> "Masaledar"
        score >= 400 -> "Crispy"
        score >= 200 -> "Tadka"
        else -> "Kaccha"
    }
}

/** The 6 radar axes, in drawing order (clockwise from the top). */
object Skills {
    val order = listOf("ATTENTION", "WORKING_MEMORY", "SPEED", "FLEXIBILITY", "PROBLEM_SOLVING", "VERBAL")
    val labels = mapOf(
        "ATTENTION" to "Attention",
        "WORKING_MEMORY" to "Working Memory",
        "SPEED" to "Processing Speed",
        "FLEXIBILITY" to "Mental Flexibility",
        "PROBLEM_SOLVING" to "Planning & Problem Solving",
        "VERBAL" to "Verbal",
    )
    fun label(skill: String) = labels[skill] ?: skill.lowercase().replace('_', ' ').replaceFirstChar { it.uppercase() }
}

// ---- daily puzzle (same game, seed and level for everyone each day) ----
@Serializable
data class PuzzleGame(val id: String, val name: String = "", val category: String = "", val description: String = "")

@Serializable
data class PuzzleResult(val score: Int = 0, val accuracy: Double = 0.0, val rank: Int = 0, val players: Int = 0, val beat: Int = 0)

@Serializable
data class PuzzleEntry(val rank: Int, val name: String = "", val score: Int = 0, val accuracy: Double = 0.0, val you: Boolean = false)

@Serializable
data class PuzzleView(
    val number: Int = 0,
    val date: String = "",
    val level: Int = 5,
    val game: PuzzleGame = PuzzleGame(""),
    val played: Boolean = false,
    val result: PuzzleResult? = null,
    val players: Int = 0,
    val top: List<PuzzleEntry> = emptyList(),
)

// ---- spaced repetition for the English games ----
@Serializable
data class ReviewGame(val due: List<String> = emptyList(), val dueCount: Int = 0, val learning: Int = 0, val mastered: Int = 0)

@Serializable
data class ReviewOverview(val games: Map<String, ReviewGame> = emptyMap(), val totalDue: Int = 0)

@Serializable
data class PuzzleStartRequest(val puzzle: Boolean)
