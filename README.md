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
| Testing & Docs | xUnit (16 unit/integration tests), Playwright E2E, Dead-UI check script, Swagger/OpenAPI, Postman Collection |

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

## Architecture & Database Schema
- Architecture deep dive: [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- UI Wiring Audit Matrix: [UI-WIRING-MATRIX.md](docs/UI-WIRING-MATRIX.md)
- Entity-Relationship Diagram (Mermaid `erDiagram`): [ER-DIAGRAM.md](docs/ER-DIAGRAM.md)

## Known Limitations & Future Improvements
- **Best-effort monitoring**: Browser monitoring records and enforces tab switches, focus loss, fullscreen exits, clipboard operations, and restricted shortcuts; it deters and detects violations but cannot inspect external physical devices.
- **Future improvements**:
  - SignalR WebSocket live proctor feed for active exam sessions
  - Question bank import/export (QTI / CSV / JSON) and randomized question pools per student
  - Multi-section exams and descriptive/subjective manual grading workflows
