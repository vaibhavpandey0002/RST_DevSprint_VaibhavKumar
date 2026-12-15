# ExamSphere — Online Examination & Monitoring System

ExamSphere is a full-stack online examination and browser activity monitoring platform built with **ASP.NET Core 8 (.NET 8)**, **PostgreSQL + EF Core 8**, and **React 18 + TypeScript**.

## Problem Statement
Online assessments frequently fail under clock skew, double submissions, premature answer leaks, or browser tab-switching when timers and enforcement are left to the client. ExamSphere makes the backend the single source of truth for UTC scheduling, atomic attempt finalization, negative-marking evaluation, and strict violation policy enforcement.

## Tech Stack
| Layer | Technology |
|---|---|
| Backend | ASP.NET Core Web API (.NET 8, C# 12) |
| ORM & Database | Entity Framework Core 8 + Npgsql (`snake_case`) on PostgreSQL |
| Auth & Security | JWT Bearer (HS256), BCrypt.Net-Next (work factor 11), ASP.NET Core Rate Limiter, FluentValidation, ProblemDetails |
| Background Processing | `ExamFinalizationWorker` (`BackgroundService`, 15s sweep + startup catch-up) |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router 6, Recharts, Framer Motion, React Hook Form + Zod |
| Testing & Docs | xUnit (41 automated tests), Playwright E2E, Dead-UI check script, Swagger/OpenAPI, Postman Collection |

## Installation & Quick Start
See [HOW-TO-RUN.md](docs/HOW-TO-RUN.md) for full prerequisites, PostgreSQL setup, EF Core migrations (`dotnet ef database update`), and troubleshooting.

```bash
# Backend
cd backend/ExamSphere.Api
dotnet ef database update
dotnet run --urls http://localhost:5000

# Frontend
cd frontend
npm install
npm run dev
```

## API Surface & Authentication
- Full endpoint reference: [API-DOCUMENTATION.md](docs/API-DOCUMENTATION.md)
- Postman collection & environment: [ExamSphere.postman_collection.json](docs/postman/ExamSphere.postman_collection.json) and [ExamSphere.postman_environment.json](docs/postman/ExamSphere.postman_environment.json)
- Interactive Swagger UI with JWT **Authorize** support at `/swagger` in Development.

### Seeded Demo Accounts (Development Only)
- **Administrator**: `admin@examsphere.com` / `Admin@123`
- **Examiner 1**: `examiner@examsphere.com` / `Examiner@123`
- **Examiner 2** (ownership isolation): `examiner2@examsphere.com` / `Examiner@123`
- **Students 1–8**: `student1@examsphere.com` … `student8@examsphere.com` / `Student@123`
- **Self-Registration & Immediate Results**: Students can also create custom accounts via **Create Account** (with persistent **Remember me** login), and MCQ submissions show graded results immediately upon submission by default.

## Subject Question Bank & Seeded Assessments

All 9 technical subjects live in JSON seed files under `backend/ExamSphere.Api/Data/Seed/questions/*.json` (`CopyToOutputDirectory`), validated at startup by `QuestionBankValidator` and inserted idempotently by `QuestionBankSeeder` (controlled by `Seed:Enabled` and `Seed:WindowDays`).

### Seeded Subjects (30 MCQs each = 270 questions: 10 Easy 1m, 12 Medium 2m, 8 Hard 3m)
| Code | Subject | JSON File |
|---|---|---|
| `PY` | Python | `python.json` |
| `JAVA` | Java | `java.json` |
| `CS` | C# | `csharp.json` |
| `JS` | JavaScript | `javascript.json` |
| `CPP` | C++ | `cpp.json` |
| `SQL` | SQL & Databases | `sql.json` |
| `WEB` | HTML & CSS | `web.json` |
| `DSA` | Data Structures & Algorithms | `dsa.json` |
| `REACT` | React | `react.json` |

### Ready-Made Seeded Assessments
- **9 Fundamentals Assessments** (`<Subject> Fundamentals Assessment`): 20 questions (7 Easy, 8 Medium, 5 Hard), **30 minutes** (`PerStudentDuration`), `MaxViolations = 1`.
- **4 Advanced Challenges** (`Python`, `Java`, `C#`, `JavaScript` `Advanced Challenge`): 15 questions (3 Easy, 6 Medium, 6 Hard), **45 minutes** (`PerStudentDuration`), `MaxViolations = 1` (`Python Advanced Challenge` includes `NegativeMarkPerWrong = 0.5`).
- **Full Stack Mock Test**: 30 mixed questions across `JS`, `REACT`, `SQL`, and `WEB`, **60 minutes** (`PerStudentDuration`), `MaxViolations = 1`.
- **Quick Quiz (Fixed Window Demo)**: 10 questions, **`FixedWindow`** timing (all students finish at window end), **lenient `MaxViolations = 3`** for demonstrating the warning modal flow.
- **Reference States**: Sample completed exam (`C# & .NET Comprehensive Assessment` with submitted/auto-submitted/terminated results & activity logs), upcoming exams (`Algorithms & Systems Upcoming Exam`, `Relational Databases Final`), and live proctoring/short-window demos.

## Architecture & Database Schema
- Architecture deep dive: [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- UI Wiring Audit Matrix: [UI-WIRING-MATRIX.md](docs/UI-WIRING-MATRIX.md)
- Manual Proctoring Verification Script: [PROCTORING-TEST-SCRIPT.md](docs/PROCTORING-TEST-SCRIPT.md)
- Entity-Relationship Diagram (Mermaid `erDiagram`): [ER-DIAGRAM.md](docs/ER-DIAGRAM.md)

## Known Limitations & Future Improvements
- **Best-effort monitoring**: Browser monitoring records and enforces tab switches, focus loss, fullscreen exits, clipboard operations, and restricted shortcuts; it deters and detects violations but cannot inspect external physical devices.
- **Future improvements**:
  - SignalR WebSocket live proctor feed for active exam sessions
  - Question bank import/export (QTI / CSV / JSON) and randomized question pools per student
  - Multi-section exams and descriptive/subjective manual grading workflows

## Screenshots

![Staff Dashboard (Dark Mode)](docs/screenshots/staff-dashboard-dark.png)
![Student Dashboard (Dark Mode)](docs/screenshots/student-dashboard-dark.png)
![Student Dashboard (Light Mode)](docs/screenshots/student-dashboard-light.png)
