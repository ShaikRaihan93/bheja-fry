package com.bhejafry.app.data

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Query

interface ApiService {
    @POST("api/auth/register") suspend fun register(@Body body: RegisterRequest): AuthResponse
    @POST("api/auth/login") suspend fun login(@Body body: LoginRequest): AuthResponse
    @GET("api/me") suspend fun me(): User
    @PATCH("api/me") suspend fun updateMe(@Body body: UpdateMeRequest): User

    @GET("api/auth/config") suspend fun authConfig(): AuthConfig
    @POST("api/auth/google") suspend fun google(@Body body: GoogleAuthRequest): AuthResponse
    @POST("api/auth/otp/request") suspend fun otpRequest(@Body body: OtpRequest): OtpRequestResponse
    @POST("api/auth/otp/verify") suspend fun otpVerify(@Body body: OtpVerifyRequest): AuthResponse
    @POST("api/me/goals") suspend fun setGoals(@Body body: GoalsRequest): User

    @GET("api/games") suspend fun games(): List<Game>
    @GET("api/daily") suspend fun daily(): Daily
    @GET("api/stats") suspend fun stats(): Stats
    @GET("api/stats/weekly") suspend fun weekly(@Query("weeksAgo") weeksAgo: Int): WeeklyReport
    @PUT("api/me/reminders") suspend fun setReminders(@Body body: RemindersUpdate): User
    @GET("api/puzzle") suspend fun puzzle(): PuzzleView
    @GET("api/review") suspend fun review(): ReviewOverview
    @POST("api/play/{gameId}/start") suspend fun startPuzzle(@Path("gameId") gameId: String, @Body body: PuzzleStartRequest): JsonObject
    @POST("api/play/sessions/{id}/finish") suspend fun finishPlay(@Path("id") sessionId: String, @Body body: JsonObject): JsonObject
    @GET("api/daily/upcoming") suspend fun upcoming(@Query("days") days: Int): List<UpcomingDay>

    @POST("api/sync/plays") suspend fun syncPlays(@Body body: SyncPlaysRequest): SyncPlaysResponse
    @POST("api/journal") suspend fun journalAdd(@Body body: JournalAddRequest): JournalItem
    @GET("api/journal") suspend fun journalList(@Query("kind") kind: String): List<JournalItem>

    @GET("api/billing/config") suspend fun billingConfig(): BillingConfig
    @POST("api/billing/google/verify") suspend fun verifyGoogle(@Body body: VerifyRequest): User
    @POST("api/billing/dev/activate") suspend fun devActivate(@Body body: PlanRequest): User
    @POST("api/billing/dev/cancel") suspend fun devCancel(): User
}
