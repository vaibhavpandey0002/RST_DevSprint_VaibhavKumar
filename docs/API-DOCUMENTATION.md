# ExamSphere API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)  
Errors: RFC 7807 `application/problem+json`

## Meta
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check & server UTC timestamp |
| `GET` | `/api/time` | Public | Authoritative server UTC time (`serverNowUtc`) |
| `GET` | `/api/config` | Public | Display timezone (`Asia/Kolkata`) & app version |

## Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public (10 req/min/IP) | Authenticate with `{ email, password, rememberMe? }`, returns `{ accessToken, expiresAtUtc, user }` |
| `POST` | `/api/auth/register` | Public (10 req/min/IP) | Self-register a Student with `{ fullName, email, password, rememberMe? }` (`201 Created` / `409`) |
| `GET` | `/api/auth/me` | Any authenticated | Returns current user profile |
| `POST` | `/api/auth/change-password` | Any authenticated | `{ currentPassword, newPassword }` → `204 No Content` |

## Users (Administrator)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/users?role=&search=&isActive=&page=&pageSize=` | Administrator | Paginated user list |
| `GET` | `/api/users/{id}` | Administrator | Get user by ID |
| `POST` | `/api/users` | Administrator | Create user (`201 Created` / `409 Conflict`) |
| `PUT` | `/api/users/{id}` | Administrator | Update user profile, role, and active flag |
| `PATCH` | `/api/users/{id}/status` | Administrator | `{ isActive }` activate/deactivate (cannot self-deactivate) |
| `GET` | `/api/students?search=` | Administrator, Examiner | Active students for assignment picker |

## Subjects (Administrator, Examiner)
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/subjects?search=&includeInactive=` | List subjects |
| `GET` | `/api/subjects/{id}` | Get subject detail |
| `POST` | `/api/subjects` | Create subject (`name`, `code`, `description?`) |
| `PUT` | `/api/subjects/{id}` | Update subject |
| `DELETE` | `/api/subjects/{id}` | Hard-delete if unused, else soft-delete (`IsActive = false`) |

## Question Bank (Administrator, Examiner — Examiners see own only)
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/questions?subjectId=&difficulty=&search=&page=&pageSize=` | Paginated questions with 4 options |
| `GET` | `/api/questions/{id}` | Question detail (`QuestionDetailDto`, includes `isCorrect`) |
| `POST` | `/api/questions` | Create MCQ (requires 4 options, exactly 1 `isCorrect`) |
| `PUT` | `/api/questions/{id}` | Update MCQ (`409` if referenced by an exam with attempts) |
| `DELETE` | `/api/questions/{id}` | Soft-delete if used in an exam, else hard-delete |

## Examinations (Administrator, Examiner — Examiners own only)
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/exams?status=upcoming\|active\|completed&search=&page=&pageSize=` | Paginated exam summaries |
| `GET` | `/api/exams/{id}` | Detailed exam view with questions & participants |
| `POST` | `/api/exams` | Create exam shell (`isResultPublished` defaults to `true`) |
| `POST` | `/api/exams/generate` | Transactionally generate exam from subject question bank by `{ easyCount, mediumCount, hardCount, durationMinutes, timingMode, passingPercentage, enforceProctoring, maxViolations, requireFullscreen, assignToAllStudents, studentIds, publish, isResultPublished? }` (`422` if bank lacks enough questions; examiner-scoped to own questions) |
| `PUT` | `/api/exams/{id}` | Update exam (`409` once attempts exist) |
| `DELETE` | `/api/exams/{id}` | Delete exam (`409` once attempts exist) |
| `PUT` | `/api/exams/{id}/questions` | `{ questionIds: Guid[] }` sets ordered questions & recomputes `totalMarks` |
| `PUT` | `/api/exams/{id}/assignments` | `{ studentIds: Guid[] }` assigns active students |
| `PATCH` | `/api/exams/{id}/publish` | Publishes exam (requires >= 1 question) |
| `PATCH` | `/api/exams/{id}/unpublish` | Unpublishes exam |
| `PATCH` | `/api/exams/{id}/publish-results` | Makes evaluated results visible to students |

## Student Exams, Attempts & Answers (Student)
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/student/exams` | Assigned & published exams with computed `StudentExamStatus` |
| `GET` | `/api/student/exams/{id}` | Instructions, schedule, policy & effective deadline preview (no questions) |
| `POST` | `/api/exams/{examId}/attempts` | Start (`201`) or resume (`200`) attempt; `409` outside window, already submitted, or terminated |
| `GET` | `/api/attempts/{id}` | Active questions (`StudentQuestionDto`, no `isCorrect`), saved answers, `deadlineUtc`, `serverNowUtc` |
| `PUT` | `/api/attempts/{id}/answers/{questionId}` | `{ selectedOptionId \| null }` upsert answer (`409` if finalized/expired) |
| `GET` | `/api/attempts/{id}/answers` | Saved answers for attempt |
| `POST` | `/api/attempts/{id}/submit` | Manual submit → atomic evaluation & immediate `result` payload when `isResultPublished` is true (`409` if already finalized) |

## Results
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/results/my` | Student | Completed/terminated attempts; score fields null unless `isResultPublished` |
| `GET` | `/api/results/my/{attemptId}` | Student | Single attempt result view |
| `GET` | `/api/exams/{examId}/results` | Admin, Owning Examiner | Full results list for an exam |
| `GET` | `/api/results?page=&pageSize=&examId=` | Administrator | Paginated global results |
| `GET` | `/api/results/{id}` | Admin, Owning Examiner | Single result detail |

## Monitoring & Dashboard
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/monitoring/events` | Student | Report event (`TabSwitch`, `WindowBlur`, `FullscreenExit`, `Copy`, `Paste`, `Cut`, `ContextMenu`, `RestrictedShortcut`, `PageReload`); returns `{ countedAsViolation, violationCount, maxViolations, remainingWarnings, attemptStatus, terminated, message }` |
| `POST` | `/api/monitoring/heartbeat` | Student | 10s heartbeat `{ attemptId, isFullscreen, isVisible, hasFocus }`; derives missed exit/switch events and logs gaps > 45s without terminating |
| `GET` | `/api/monitoring/exams/{examId}/logs?studentId=&eventType=&page=&pageSize=` | Admin, Owning Examiner | Paginated event logs |
| `GET` | `/api/monitoring/attempts/{attemptId}/logs` | Admin, Owning Examiner | Attempt-level timeline |
| `GET` | `/api/monitoring/exams/{examId}/summary` | Admin, Owning Examiner | Per-student event counts |
| `GET` | `/api/dashboard/summary` | Admin, Examiner | Scoped KPI counts |
| `GET` | `/api/dashboard/participation` | Admin, Examiner | Per-exam assigned/started/submitted/terminated counts |
| `GET` | `/api/dashboard/results-summary` | Admin, Examiner | Per-exam pass/fail & average % |
| `GET` | `/api/dashboard/activity` | Admin, Examiner | Per-student activity summary |

## Notifications (Authenticated User — Strictly Owner-Scoped)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notifications?unread=&page=&pageSize=` | Any authenticated | Paginated notifications (`ExamAssigned`, `ExamPublished`, `ExamStartingSoon`, `ResultPublished`, `AttemptTerminated`) |
| `GET` | `/api/notifications/unread-count` | Any authenticated | Unread notification count `{ count }` |
| `PATCH` | `/api/notifications/{id}/read` | Owner only | Marks notification read (`403` for another user's ID) |
| `PATCH` | `/api/notifications/read-all` | Any authenticated | Marks all unread notifications read for caller |

## Student Insights & Schedule (Student)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/student/dashboard` | Student | Available/upcoming/in-progress/completed counts, average %, pass rate, next exam, in-progress attempt, 5 recent results, 7-day cadence |
| `GET` | `/api/student/analytics` | Student | Score trend, subject stats, pass/fail/terminated counts, best/weakest subject, average time used vs allowed, strengths summary |
| `GET` | `/api/student/subjects` | Student | Active subjects with assigned/available/completed counts and student's best percentage |
| `GET` | `/api/student/schedule?from=&to=` | Student | Assigned published exam windows in optional UTC range |

## Staff Monitoring Extensions, Reports & Audit Log
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/monitoring/live` | Admin, Owning Examiner | Active `InProgress` attempts with deadline, answered count, violations & last heartbeat |
| `POST` | `/api/exams/{id}/duplicate` | Admin, Owning Examiner | Clones exam shell, questions & assignments into a new Draft examination |
| `GET` | `/api/reports/exams/{id}/analytics` | Admin, Owning Examiner | Score distribution histogram, average/median/high/low/pass rate, per-question difficulty % |
| `GET` | `/api/reports/exams/{id}/export?format=csv` | Admin, Owning Examiner | Downloads CSV export of evaluated exam results |
| `GET` | `/api/audit-logs?action=&page=&pageSize=` | Administrator | Paginated system audit trail of user, exam, and publish lifecycle events |
