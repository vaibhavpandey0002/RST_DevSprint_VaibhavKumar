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
import { MyExamsPage } from './pages/student/MyExamsPage';
import { ExamInstructionsPage } from './pages/student/ExamInstructionsPage';
import { ExamTakingPage } from './pages/student/ExamTakingPage';
import { StudentResultsPage } from './pages/student/StudentResultsPage';

function HomeRedirect() {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'Student' ? '/student/exams' : '/dashboard'} replace />;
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
            path="/student/exams"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <MyExamsPage />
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
