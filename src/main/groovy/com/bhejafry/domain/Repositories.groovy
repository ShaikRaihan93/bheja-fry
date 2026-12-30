package com.bhejafry.domain

import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository

import java.time.LocalDate

interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email)
    Optional<User> findByStripeCustomerId(String customerId)
    Optional<User> findByGoogleSub(String googleSub)
    Optional<User> findByPhone(String phone)
}

interface GameProgressRepository extends JpaRepository<GameProgress, Long> {
    List<GameProgress> findByUserId(Long userId)
    Optional<GameProgress> findByUserIdAndGameId(Long userId, String gameId)
}

interface PlaySessionRepository extends JpaRepository<PlaySession, String> {
    List<PlaySession> findByUserIdAndFinishedAtIsNotNullOrderByFinishedAtAsc(Long userId)
    List<PlaySession> findByUserIdAndPlayDate(Long userId, LocalDate date)
    long countByUserIdAndFinishedAtIsNotNull(Long userId)
    List<PlaySession> findByIdIn(Collection<String> ids)
}

interface DailyPickRepository extends JpaRepository<DailyPick, Long> {
    Optional<DailyPick> findByUserIdAndPickDate(Long userId, LocalDate date)
    long deleteByUserIdAndPickDateAfter(Long userId, LocalDate date)
}

interface SubscriptionRepository extends JpaRepository<Subscription, Long> {
    Optional<Subscription> findFirstByProviderAndExternalId(String provider, String externalId)
    List<Subscription> findByUserId(Long userId)
}

interface JournalEntryRepository extends JpaRepository<JournalEntry, Long> {
    List<JournalEntry> findByUserIdAndKindOrderByCreatedAtDesc(Long userId, String kind, Pageable page)
    Optional<JournalEntry> findByIdAndUserId(Long id, Long userId)
    Optional<JournalEntry> findByUserIdAndClientId(Long userId, String clientId)
}

interface OtpCodeRepository extends JpaRepository<OtpCode, Long> {
    Optional<OtpCode> findFirstByPhoneOrderByCreatedAtDesc(String phone)
    long countByPhoneAndCreatedAtAfter(String phone, java.time.Instant after)
}
