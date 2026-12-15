# How to Run ExamSphere Locally

## Prerequisites
- **.NET 8 SDK** (`8.0.x`)
- **Node.js 18+** (tested with Node 24) & **npm**
- **PostgreSQL 15+** (local instance on port `5432`)
- **EF Core CLI** (`dotnet tool install --global dotnet-ef --version 8.0.11`)

## 1. Database Setup (PostgreSQL)
Create a database named `examsphere_db`:
```sql
CREATE DATABASE examsphere_db;
```

## 2. Backend Configuration & Migrations
1. Navigate to `backend/ExamSphere.Api`.
2. Create git-ignored `appsettings.Development.json` (use `.env.example` or `docs/backend-env-example.env` as reference; JWT `SecretKey` must be at least 32 characters):
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=examsphere_db;Username=postgres;Password=YOUR_POSTGRES_PASSWORD"
  },
  "Jwt": {
    "SecretKey": "ExamSphere_Dev_Super_Secret_Key_At_Least_32_Chars!",
    "Issuer": "ExamSphere",
    "Audience": "ExamSphereUsers",
    "ExpiryMinutes": 60
  }
}
```
3. Apply EF Core migrations:
```bash
cd backend/ExamSphere.Api
dotnet ef database update
```
4. Run the API (listens on `http://localhost:5000` by default or check `launchSettings.json` / `--urls http://localhost:5000`):
```bash
dotnet run --urls http://localhost:5000
```
Swagger UI is available at `http://localhost:5000/swagger`. In `Development`, `DatabaseSeeder` automatically seeds demo users, subjects, 36 MCQs, and 7 demo examinations.

## 3. Frontend Setup (React + Vite)
> **Note:** Vite exposes client environment variables prefixed with `VITE_` (not `REACT_APP_`).

1. Navigate to `frontend/`:
```bash
cd frontend
cp .env.example .env
```
Ensure `.env` contains:
```env
VITE_API_URL=http://localhost:5000
```
2. Install packages and start the dev server (`http://localhost:5173`):
```bash
npm install
npm run dev
```

## 4. Running Tests & Checks
- **Backend xUnit Suite (16 tests, SQLite in-memory):**
```bash
dotnet test backend/ExamSphere.Tests/ExamSphere.Tests.csproj
```
- **Dead-UI Static Audit:**
```bash
cd frontend && npm run check:dead-ui
```
- **Production Frontend Build:**
```bash
cd frontend && npm run build
```
- **Playwright E2E Tests** (with backend & frontend running):
```bash
cd frontend && npx playwright install && npm run test:e2e
```

## 5. Seeded Development Demo Accounts
> **Demo Only (Development environment):** Do not reuse these passwords in production.

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@examsphere.com` | `Admin@123` |
| Examiner 1 | `examiner@examsphere.com` | `Examiner@123` |
| Examiner 2 | `examiner2@examsphere.com` | `Examiner@123` |
| Students 1–8 | `student1@examsphere.com` … `student8@examsphere.com` | `Student@123` |

## 6. Troubleshooting
- **Port conflict (`5000` or `5173`)**: Stop any conflicting process or override `--urls http://localhost:5050` and update `VITE_API_URL` + `Cors:AllowedOrigins` in `appsettings.Development.json`.
- **CORS error in browser**: Ensure `Cors:AllowedOrigins` in `appsettings.Development.json` includes `http://localhost:5173` (exact scheme + port, no trailing slash).
- **Migration / PostgreSQL connection failure**: Verify PostgreSQL service is running on `5432`, `examsphere_db` exists, and `DefaultConnection` credentials match.
