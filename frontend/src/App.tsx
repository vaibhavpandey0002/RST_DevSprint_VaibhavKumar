import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useAuth } from './store/AuthContext';
import { useTheme } from './store/ThemeContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { DashboardPage } from './pages/staff/DashboardPage';
import { UsersPage } from './pages/staff/UsersPage';
import { SubjectsPage } from './pages/staff/SubjectsPage';
import { QuestionsPage } from './pages/staff/QuestionsPage';
import { ExamsPage } from './pages/staff/ExamsPage';
import { ExamDetailPage } from './pages/staff/ExamDetailPage';
import { AllResultsPage } from './pages/staff/AllResultsPage';
import { LiveMonitorPage } from './pages/staff/LiveMonitorPage';
import { ExamAnalyticsPage } from './pages/staff/ExamAnalyticsPage';
import { ActivityLogsPage } from './pages/staff/ActivityLogsPage';
import { StudentsDirectoryPage } from './pages/staff/StudentsDirectoryPage';
import { AuditLogsPage } from './pages/staff/AuditLogsPage';
import { MyExamsPage } from './pages/student/MyExamsPage';
import { ExamInstructionsPage } from './pages/student/ExamInstructionsPage';
import { ExamTakingPage } from './pages/student/ExamTakingPage';
import { StudentResultsPage } from './pages/student/StudentResultsPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentSubjectsPage } from './pages/student/StudentSubjectsPage';
import { StudentSchedulePage } from './pages/student/StudentSchedulePage';
import { StudentPerformancePage } from './pages/student/StudentPerformancePage';
import { StudentSystemCheckPage } from './pages/student/StudentSystemCheckPage';
import { NotificationsPage } from './pages/NotificationsPage';

function HomeRedirect() {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'Student' ? '/student/dashboard' : '/dashboard'} replace />;
}

export default function App() {
  const { reduceMotion } = useTheme();
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forbidden" element={<ForbiddenPage />} />

        {/* Focus-mode exam taking route (no sidebar) */}
        <Route
          path="/student/attempts/:attemptId"
          element={
            <ProtectedRoute allowedRoles={['Student']}>
              <ExamTakingPage />
            </ProtectedRoute>
          }
        />

        {/* Authenticated Layout Routes */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedRoute allowedRoles={['Administrator']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/subjects"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <SubjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/questions"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <QuestionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/exams"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <ExamsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/exams/:id"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <ExamDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/results"
            element={
              <ProtectedRoute allowedRoles={['Administrator']}>
                <AllResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitoring/live"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <LiveMonitorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitoring/logs"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <ActivityLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <ExamAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/students"
            element={
              <ProtectedRoute allowedRoles={['Administrator']}>
                <StudentsDirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['Administrator']}>
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/exams"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <MyExamsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/subjects"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentSubjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/schedule"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/performance"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentPerformancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/notifications"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/system-check"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentSystemCheckPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={['Administrator', 'Examiner']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/exams/:examId/instructions"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <ExamInstructionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/results"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/results/:attemptId"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <StudentResultsPage />
              </ProtectedRoute>
            }
          />

          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
    </MotionConfig>
  );
}
