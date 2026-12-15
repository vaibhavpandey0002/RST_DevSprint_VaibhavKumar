# ExamSphere Architecture

## 1. Layered Backend Architecture
ExamSphere follows a strict layered ASP.NET Core 8 architecture:

`Controllers → Services (Interfaces + Implementations) → AppDbContext (EF Core 8 + Npgsql)`

- **Controllers (`Controllers/`)**: Thin HTTP adapters handling routing, `[Authorize(Roles=...)]` gates, claims extraction via `ClaimsPrincipalExtensions`, and returning typed DTOs with standard REST status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`).
- **Validation (`Validators/`, `FluentValidationFilter`)**: Automatic pre-action validation using FluentValidation, throwing `ValidationException` converted by `ExceptionHandlingMiddleware` into RFC 7807 `ValidationProblemDetails` (422).
- **Services (`Services/`)**: All business logic, ownership checks (`CreatedById == actorId` for Examiners), edit locks, deadline calculation, grading arithmetic, and proctoring enforcement live in scoped services. Entities are never returned directly from controllers; separate DTOs enforce strict field boundaries (for example, `StudentQuestionDto` omits `IsCorrect` and `Explanation`).
- **Centralized Error Handling (`Middleware/ExceptionHandlingMiddleware.cs`)**: Maps domain exceptions (`NotFoundException`, `ForbiddenException`, `ConflictException`, `BadRequestException`, `UnprocessableEntityException`, `UnauthorizedAccessException`) and unhandled errors into RFC 7807 `ProblemDetails` JSON.

## 2. Authoritative Time & Deadline Strategy
- Every timestamp is persisted in PostgreSQL as `timestamptz` (UTC) and serialized as ISO-8601 with `Z`.
- `TimeProvider` is injected across services and background workers, allowing deterministic unit testing via `FakeTimeProvider` without `DateTime.UtcNow` coupling.
- On startup and every 60 seconds, the React client fetches `/api/time` to compute `offset = serverNow - clientNow` for display-only countdowns. The frontend displays timestamps in the configured timezone (`App:DisplayTimezone`, default `Asia/Kolkata`).
- **Deadline calculation at start**:
  - `FixedWindow` (default): `DeadlineUtc = exam.EndTimeUtc`. Every student finishes at the exact same scheduled instant regardless of start time.
  - `PerStudentDuration`: `DeadlineUtc = min(startedAtUtc + DurationMinutes, exam.EndTimeUtc)`.
- Storing `DeadlineUtc` on `ExamAttempt` once at start guarantees that reads, answer saves, lazy expiration checks, and the background sweeper all enforce the exact same cutoff.

## 3. Idempotent Finalization Strategy (Lazy + Background Worker + Atomic Claim)
An attempt can be finalized in three ways: manual submit, lazy expiration check, or the background sweeper (`ExamFinalizationWorker`).
1. **Lazy Check (`EnsureNotExpiredAsync`)**: Every attempt read, answer save, submit, and monitoring event/heartbeat checks `now >= DeadlineUtc` first. Expired `InProgress` attempts are finalized immediately, and late answer saves are rejected with `409 Conflict`.
2. **Background Sweeper (`ExamFinalizationWorker`)**: Runs at startup (catching up after downtime) and every 15 seconds using `IServiceScopeFactory` to finalize expired `InProgress` attempts even if the student closed their browser.
3. **Atomic Claim (`FinalizeAttemptAsync`)**: Inside a database transaction, an atomic `ExecuteUpdateAsync` updates `Status`, `FinalizedReason`, `SubmittedAtUtc`, and `TerminationReason` **only where `Status == InProgress`**. For `AutoSubmitted`, `SubmittedAtUtc` is pinned to `DeadlineUtc` rather than worker execution time. If `rowsAffected == 0`, another concurrent caller already claimed finalization, so the existing `ExamResult` is returned idempotently. A unique index on `exam_results(attempt_id)` provides a second DB-level safeguard against duplicate results.

## 4. Authorization & Ownership Model
- **Role-based gates**: `[Authorize(Roles = ...)]` restricts endpoints at the controller/action level.
- **Resource-level ownership**: Examiners can only view, edit, assign, publish, or inspect results/logs for questions and examinations they created (`CreatedById == actorId`). Administrators have full visibility.
- **Immediate deactivation enforcement**: `JwtBearerEvents.OnTokenValidated` queries `Users.IsActive` on every authenticated request; deactivated users receive `401 Unauthorized` immediately even with an unexpired token.
- **Login security**: `/api/auth/login` uses a fixed-window IP rate limiter (10 requests/min/IP), BCrypt work factor 11 password verification, generic error messages to prevent user enumeration, and a 30-second JWT clock skew.

## 5. Strict Proctoring & Best-Effort Limitations
- `ProctoringService` separates activity enforcement from `AttemptService`.
- **2-second burst de-duplication**: OS/browser actions like `Alt+Tab` fire multiple events (`visibilitychange`, `blur`, `fullscreenchange`). Every raw event is persisted in `exam_activity_logs` for auditability, but counted events within 2 seconds of an already-counted violation increment `ViolationCount` only once.
- **Violation limit termination**: `ViolationCount` is incremented atomically (`WHERE status = 'InProgress'`). When `ViolationCount >= MaxViolations` (while `EnforceProctoring = true`), `FinalizeAttemptAsync` marks the attempt `Terminated` (`FinalizedReason = ViolationLimit`), evaluates answers saved so far, and writes `ExamResult` with `IsTerminated = true` and `IsPassed = false` regardless of marks.
- **No-retake enforcement**: Enforced at start (`409`), attempt read (`Terminated` status with empty questions), answer/submit (`409`), and database unique index `(exam_id, student_id)`.
- **10-second heartbeat**: Reports `{ isFullscreen, isVisible, hasFocus }` so missed event posts are still detected server-side. Connectivity gaps > 45s are logged as non-counted review notes so transient network drops never unfairly terminate a student.
- **Known limitation**: Browser-based monitoring detects and deters tab switches, focus loss, fullscreen exits, and clipboard/shortcut actions; it cannot observe external physical devices (such as a second phone or camera) and never claims absolute cheating prevention.

## 6. Key Design Trade-offs
- **One attempt per student per exam**: Simplifies integrity guarantees via a composite unique index `(exam_id, student_id)`, preventing concurrent multi-tab retakes.
- **Edit locks once attempts exist**: Prevents exam questions, schedules, or assignments from changing after any student starts, preserving grading fairness and historical consistency.
- **Soft delete for used questions/subjects**: Referenced questions/subjects set `IsActive = false` rather than cascading deletes that would invalidate past exam results.

## 7. Question Bank Seeding & Transactional Exam Generation
- **Validated JSON Question Banks (`Data/Seed/questions/*.json`)**: Questions are separated from C# source files into per-subject JSON files (`CopyToOutputDirectory = PreserveNewest`). At startup (`Seed:Enabled = true`), `QuestionBankValidator` checks option counts (4), single-correct flag, non-empty text, `Marks > 0`, valid difficulty, and duplicate option/question text before `QuestionBankSeeder` performs idempotent insertion (matching subjects by unique `Code` or `Name`, and questions by normalized text).
- **Assessment Seeding (`AssessmentSeeder`)**: Creates subject-wise Fundamentals (30m), Advanced (45m), Full Stack Mock Test (60m), Quick Quiz (`FixedWindow`, `MaxViolations = 3`), and upcoming sample exams using `Seed:WindowDays`. Existing exams matching by title are preserved untouched, and exams with attempts are never modified.
- **Transactional Exam Generation (`POST /api/exams/generate`)**: Executes inside `BeginTransactionAsync`, respects examiner ownership when sampling active questions by difficulty, fails fast with `422 Unprocessable Entity` on shortfalls, computes `TotalMarks` and `PassingMarks`, assigns active students, and rolls back atomically on any failure.

## 8. Notifications, Analytics Aggregation & Audit Trail
- **User-Scoped Notifications (`Notifications` table)**: Server-side events (`ExamAssigned`, `ExamPublished`, `ResultPublished`, `AttemptTerminated`) are persisted directly during domain mutations, and `ExamFinalizationWorker` emits `ExamStartingSoon` idempotently within 15 minutes of exam start. All read/unread mutations enforce strict `UserId == callerId` checks.
- **Role-Scoped Insights (`StudentInsightsService` & `StaffReportsService`)**: Student dashboards and analytics compute trends strictly over `IsResultPublished` rows belonging to the student. Staff live monitoring (`GET /api/monitoring/live`), item-difficulty analytics (`GET /api/reports/exams/{id}/analytics`), and CSV exports enforce examiner ownership (`CreatedById == actorId`).
- **Administrative Audit Logs (`AuditLogs` table)**: User creation/updates/activation changes and exam creation/duplication/publishing actions write immutable audit records with actor identity and UTC timestamps.
