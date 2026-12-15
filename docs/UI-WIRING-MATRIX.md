# ExamSphere UI Wiring Matrix

Every interactive control in the frontend is mapped to a real route or API call, with explicit loading, success, and failure feedback.

| Page | Control | Who can see it | Action | API endpoint or route | Success feedback | Failure feedback | Verified |
|---|---|---|---|---|---|---|---|
| Login | Sign In / Create Account tabs, Full Name, Email, Password + Eye toggle, Remember Me checkbox | Unauthenticated | Validates with Zod & submits login or student self-registration | `POST /api/auth/login`, `POST /api/auth/register` | Welcome toast + persists session (`localStorage` if Remember Me) + redirects | Inline alert + error toast | ✅ |
| Login | Demo credential chips (Admin/Examiner 1/Examiner 2/Student 1) | Unauthenticated | Auto-fills login form fields | Local form state (`setValue`) | Inputs populated immediately | N/A | ✅ |
| AppLayout | Role-filtered sidebar links | Authenticated (role-scoped) | Navigates to feature routes | `/dashboard`, `/users`, `/subjects`, `/questions`, `/exams`, `/results`, `/student/exams`, `/student/results`, `/settings` | Active route highlighted | `/forbidden` if unauthorized | ✅ |
| AppLayout | Sidebar collapse toggle | Desktop authenticated | Toggles collapsed state & persists | `localStorage` (`examsphere_sidebar_collapsed`) | Sidebar animates width | N/A | ✅ |
| AppLayout | Mobile menu open/close buttons | Mobile authenticated | Opens/closes navigation drawer | React state | Drawer slides open/closed | N/A | ✅ |
| AppLayout | Theme toggle (Sun/Moon) | Authenticated | Switches light/dark theme & persists | `localStorage` (`examsphere_theme`) | Theme updates instantly | N/A | ✅ |
| AppLayout | User menu → Settings | Authenticated | Navigates to settings page | `/settings` | Settings screen opens | N/A | ✅ |
| AppLayout | User menu → Logout | Authenticated | Clears JWT & TanStack Query cache | Client auth reset + `/login` | Redirects to `/login` | N/A | ✅ |
| Settings | Theme selector (Light/Dark/System) | All roles | Updates & persists theme preference | `localStorage` (`examsphere_theme`) | Toast + immediate theme change | N/A | ✅ |
| Settings | Collapsed sidebar switch | All roles | Toggles & persists default sidebar state | `localStorage` (`examsphere_sidebar_collapsed`) | Toast + sidebar updates | N/A | ✅ |
| Settings | Change Password form & Update Password | All roles | Validates password strength & updates password | `POST /api/auth/change-password` | Toast, logs out & redirects to `/login` | Inline field error + toast | ✅ |
| Dashboard | Stat cards, Pie/Bar/Stacked charts, Activity table | Admin, Examiner | Loads role-scoped metrics | `GET /api/dashboard/summary`, `/participation`, `/results-summary`, `/activity` | Animated counters & charts | Skeleton / EmptyState | ✅ |
| Users | Search, Role filter, Status filter, Pagination | Admin | Queries paginated users | `GET /api/users` | Table updates | Error toast | ✅ |
| Users | Add User / Edit User modal form | Admin | Creates or updates user account | `POST /api/users`, `PUT /api/users/{id}` | Success toast + query invalidation | Validation / Conflict toast | ✅ |
| Users | Activate/Deactivate toggle + ConfirmDialog | Admin | Activates or deactivates user (self blocked) | `PATCH /api/users/{id}/status` | Toast + list refreshed | Error toast | ✅ |
| Subjects | Search, New/Edit Subject modal, Delete ConfirmDialog | Admin, Examiner | Lists, creates, edits, or soft-deletes subjects | `GET/POST/PUT/DELETE /api/subjects` | Toast + query invalidation | Conflict/error toast | ✅ |
| Question Bank | Search, Subject & Difficulty filters, Pagination | Admin, Examiner | Queries scoped questions | `GET /api/questions` | Table updates | Error toast | ✅ |
| Question Bank | Add/Edit Question modal (4 options + correct radio) | Admin, Examiner | Validates 4 options & 1 correct, saves question | `POST /api/questions`, `PUT /api/questions/{id}` | Toast + query invalidation | Validation / edit-lock 409 toast | ✅ |
| Question Bank | Delete Question + ConfirmDialog | Admin, Examiner | Soft-deletes if used in exam, else hard-deletes | `DELETE /api/questions/{id}` | Toast + list refreshed | Error toast | ✅ |
| Examinations | Status tabs (All/Active/Upcoming/Completed), Search, Pagination | Admin, Examiner | Filters exams by server lifecycle status | `GET /api/exams` | List updates | Error toast | ✅ |
| Examinations | Row actions: View, Publish, Unpublish, Publish Results, Delete | Admin, Examiner | Navigates or mutates exam lifecycle | `/exams/{id}`, `PATCH /publish`, `/unpublish`, `/publish-results`, `DELETE` | Toast + cache invalidation | 409/422 toast | ✅ |
| Exam Wizard | 5-step stepper (Next/Back/Save Draft/Save & Publish) | Admin, Examiner | Creates/updates exam, sets questions & assignments | `POST/PUT /api/exams`, `PUT /questions`, `PUT /assignments`, `PATCH /publish` | Toast + list/detail refreshed | Step validation / 409 toast | ✅ |
| Exam Detail | Tabs (Overview, Participants, Results, Activity Logs) | Admin, Examiner | Switches detail views & loads lazy queries | `GET /api/exams/{id}`, `/results`, `/monitoring/exams/{id}/logs`, `/summary` | Tab content loads | EmptyState / error toast | ✅ |
| Exam Detail | Edit, Publish/Unpublish, Publish Results | Admin, Examiner | Mutates exam state (Edit disabled when `hasAttempts`) | `PUT /api/exams/{id}`, `PATCH /publish*` | Toast + detail refreshed | Error toast | ✅ |
| Exam Detail | Export CSV button | Admin, Examiner | Downloads evaluated results CSV | Client Blob export from `/exams/{id}/results` | Toast + file download | Error toast if empty | ✅ |
| Exam Detail | Activity Log Student & EventType filters | Admin, Examiner | Filters timeline logs | `GET /api/monitoring/exams/{id}/logs` | Timeline updates | Error toast | ✅ |
| All Results | Exam filter, Sort, Pagination, Export CSV | Admin | Queries platform-wide results & exports CSV | `GET /api/results` | Table updates / CSV downloads | Error toast | ✅ |
| My Exams | Exam cards, Start/Resume/View Result buttons | Student | Navigates to instructions, attempt, or result (blocked if Terminated) | `GET /api/student/exams`, routes to instructions/attempt/result | Navigates smoothly | Disabled button if Upcoming/Missed/Terminated | ✅ |
| Exam Instructions | Agreement checkbox & Start/Resume Exam button | Student | Checks fullscreen support, starts/resumes attempt, enters fullscreen | `POST /api/exams/{id}/attempts` | Enters focus-mode exam screen | Fullscreen/409 error toast | ✅ |
| Exam Taking | Option radio cards (click or keys 1–4) | Student | Debounced answer save with offline localStorage retry queue | `PUT /api/attempts/{id}/answers/{qId}` | `Saved ✓` badge | `Offline, will retry` badge / 409 lock | ✅ |
| Exam Taking | Clear Answer, Mark for Review, Previous, Next (←/→), Palette jump | Student | Updates current question, clears/saves answer, toggles review flag | `PUT /api/attempts/{id}/answers/{qId}` + local state | Instant UI update | Offline queue fallback | ✅ |
| Exam Taking | Resume Exam (fullscreen interstitial) & Return to Fullscreen | Student | Re-enters fullscreen on user click | `requestFullscreen()` | Resumes armed monitoring | Toast if browser blocks fullscreen | ✅ |
| Exam Taking | Submit Exam button + Confirm Modal | Student | Flushes queued answers & submits attempt | `POST /api/attempts/{id}/submit` | Toast + navigates to result status | 409/error toast | ✅ |
| Exam Taking | Terminated / Auto-Submitted lock screens → Back to Dashboard | Student | Exits focus screen back to My Exams | `/student/exams` | Navigates to dashboard | N/A | ✅ |
| Student Results | Result list cards & Detail score ring | Student | Views published scores or unpublished pending notice | `GET /api/results/my`, `GET /api/results/my/{attemptId}` | Score ring animates when published | Pending notice if unpublished | ✅ |
