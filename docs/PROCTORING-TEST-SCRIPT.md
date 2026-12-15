# ExamSphere — Manual Proctoring Verification Script

> **Important Note:** Browser monitoring **records and enforces session rules on a best-effort basis** (it deters and detects tab switches, focus loss, fullscreen exits, clipboard operations, context menus, and restricted shortcuts). Client-side browser telemetry cannot detect a second physical device or external camera; all events are stored server-side as evidence for examiner review.

## Prerequisites
1. Backend running on `http://localhost:5000` (`ASPNETCORE_ENVIRONMENT=Development`) with seeded database.
2. Frontend running on `http://localhost:5173`.
3. Desktop **Chrome, Edge, or Firefox** (do not use mobile Safari, which lacks the Fullscreen API).
4. Demo Student credentials: `student1@examsphere.com` / `Student@123` (or `student2@examsphere.com` / `Student@123`).

---

## Test Suite A: Warning Flow on Lenient Exam (`MaxViolations = 3`)
1. Sign in as `student1@examsphere.com`.
2. Open **My Exams** and locate **Quick Quiz (Fixed Window Demo)** (`Max 3 violations · Fullscreen required`).
3. Click **Start Exam** -> Verify the **Instructions** screen lists the proctoring rules, end time, and check **"I understand..."** -> click **Start Exam**.
4. **Confirm fullscreen activates automatically** and top bar shows `Violations: 0/3`.
5. **Trigger Violation 1 (Copy / Context Menu):** Press `Ctrl+C` (or right-click on a question).
   - **Expected:** Default copy/menu is blocked (`preventDefault()`), a blocking **Warning Modal** appears (`Violation 1 of 3` / `2 warnings remaining`), and top bar chip updates to `Violations: 1/3`. Click dismiss / continue.
6. **Wait 3 seconds** (outside the 2-second burst deduplication window) and **Trigger Violation 2 (Fullscreen Exit):** Press `Esc` or `F11` to leave fullscreen.
   - **Expected:** Fullscreen exit triggers `FullscreenExit`, warning modal appears with a **Return to Fullscreen** button (`2/3`), and chip reads `Violations: 2/3`. Click **Return to Fullscreen**.
7. **Verify Page Reload Safety:** Press `F5` (or browser Refresh).
   - **Expected:** Browser drops fullscreen; the dark **Resume Examination in Fullscreen** gate appears with the server-synchronized countdown still running. Click **Resume Exam**. Top bar still reads `Violations: 2/3` and a non-counted `PageReload` entry is recorded for the examiner.
8. **Wait 3 seconds** and **Trigger Violation 3 (Tab Switch / Window Blur):** Press `Alt+Tab` or switch to another browser tab, then return.
   - **Expected:** Burst events (`visibilitychange` + `blur` within 2s) deduplicate to **1 violation**. Total reaches `3/3`. Full-page **Exam Terminated** screen appears immediately, timers and listeners stop, fullscreen exits, and **Back to Dashboard** is the only action.

---

## Test Suite B: Instant Termination & Single-Event Verification (`MaxViolations = 1`)
Use fresh demo accounts (`student2@examsphere.com` .. `student8@examsphere.com`) on any strict `Fundamentals Assessment` (`MaxViolations = 1`) or `Strict Proctored Policy Demo`:

| Event | How to Trigger in Browser | Expected UI & Server Behavior |
|---|---|---|
| **TabSwitch** | Open a new tab (`Ctrl+T`) or click another tab | Attempt terminates immediately; `Exam Terminated` page shown; log records `TabSwitch` with `TriggeredTermination = true`. |
| **WindowBlur** | Click outside the browser window (e.g., taskbar / another app) | `Exam Terminated` page shown; log records `WindowBlur`. |
| **FullscreenExit** | Press `Esc` while inside fullscreen exam | `Exam Terminated` page shown; log records `FullscreenExit`. |
| **Copy** | Select text / press `Ctrl+C` inside the exam screen | Copy blocked; `Exam Terminated` page shown; log records `Copy`. |
| **Cut** | Press `Ctrl+X` inside the exam screen | Cut blocked; `Exam Terminated` page shown; log records `Cut`. |
| **Paste** | Press `Ctrl+V` inside the exam screen | Paste blocked; `Exam Terminated` page shown; log records `Paste`. |
| **ContextMenu** | Right-click anywhere inside the exam area | Native menu suppressed; `Exam Terminated` page shown; log records `ContextMenu`. |
| **RestrictedShortcut** | Press `F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`, `Ctrl+S`, `Ctrl+P`, or `PrintScreen` | Shortcut prevented; `Exam Terminated` page shown; log records `RestrictedShortcut`. |

---

## Test Suite C: Retake Block, Heartbeat & Examiner Review
1. On **My Exams**, locate the terminated exam card from Test A/B.
   - **Expected:** Red **Terminated** badge, server termination reason shown, button disabled showing **Retake Blocked** with tooltip *"Not allowed to retake"*.
2. Call `POST /api/exams/{examId}/attempts` or `PUT /api/attempts/{attemptId}/answers/{qId}` via Swagger/DevTools -> **Expected:** `409 Conflict` (`"Attempt was terminated due to a policy violation and cannot be retaken"`).
3. Sign in as `examiner@examsphere.com`, open the exam -> **Results** & **Activity Logs** tabs.
   - **Expected:** Terminated attempt is badged **Terminated** (`IsPassed = false` even if answers were correct), `ViolationCount` matches, and the timeline flags the exact triggering event and student summary.
