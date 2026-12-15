import { api } from './axios';
import type {
  ActivityEventType,
  ActivityLogDto,
  AttemptDetailDto,
  AttemptSubmissionDto,
  AuditLogDto,
  DashboardSummaryDto,
  ExamAnalyticsDto,
  ExamDetailDto,
  ExamMonitoringSummaryDto,
  ExamParticipationDto,
  ExamResultDto,
  ExamResultsSummaryDto,
  ExamSummaryDto,
  LiveMonitorAttemptDto,
  LoginResponse,
  NotificationDto,
  PagedResult,
  ProctoringActionResponse,
  QuestionDetailDto,
  QuestionDifficulty,
  SavedAnswerDto,
  StudentActivitySummaryDto,
  StudentAnalyticsDto,
  StudentDashboardDto,
  StudentExamInstructionDto,
  StudentExamListItemDto,
  StudentPickerDto,
  StudentResultViewDto,
  StudentSubjectSummaryDto,
  SubjectDto,
  TimingMode,
  UserDto,
  UserProfile,
  UserRole,
} from '../types';

export const metaApi = {
  getTime: () => api.get<{ serverNowUtc: string }>('/time').then((r) => r.data),
  getConfig: () => api.get<{ displayTimezone: string; appVersion: string }>('/config').then((r) => r.data),
  getHealth: () => api.get<{ status: string; serverNowUtc: string }>('/health').then((r) => r.data),
};

export const authApi = {
  login: (data: { email: string; password: string; rememberMe?: boolean }) =>
    api.post<LoginResponse>('/auth/login', data).then((r) => r.data),
  register: (data: { fullName: string; email: string; password: string; rememberMe?: boolean }) =>
    api.post<LoginResponse>('/auth/register', data).then((r) => r.data),
  me: () => api.get<UserProfile>('/auth/me').then((r) => r.data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
};

export const usersApi = {
  list: (params: { role?: string; search?: string; isActive?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<UserDto>>('/users', { params }).then((r) => r.data),
  create: (data: { fullName: string; email: string; password: string; role: UserRole }) =>
    api.post<UserDto>('/users', data).then((r) => r.data),
  update: (id: string, data: { fullName: string; email: string; role: UserRole; isActive: boolean }) =>
    api.put<UserDto>(`/users/${id}`, data).then((r) => r.data),
  updateStatus: (id: string, isActive: boolean) =>
    api.patch<UserDto>(`/users/${id}/status`, { isActive }).then((r) => r.data),
  studentsPicker: (search?: string) =>
    api.get<StudentPickerDto[]>('/students', { params: { search } }).then((r) => r.data),
};

export const subjectsApi = {
  list: (params?: { search?: string; includeInactive?: boolean }) =>
    api.get<SubjectDto[]>('/subjects', { params }).then((r) => r.data),
  create: (data: { name: string; code: string; description?: string }) =>
    api.post<SubjectDto>('/subjects', data).then((r) => r.data),
  update: (id: string, data: { name: string; code: string; description?: string; isActive: boolean }) =>
    api.put<SubjectDto>(`/subjects/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/subjects/${id}`),
};

export const questionsApi = {
  list: (params: { subjectId?: string; difficulty?: QuestionDifficulty | ''; search?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<QuestionDetailDto>>('/questions', { params }).then((r) => r.data),
  get: (id: string) => api.get<QuestionDetailDto>(`/questions/${id}`).then((r) => r.data),
  create: (data: {
    subjectId: string;
    text: string;
    difficulty: QuestionDifficulty;
    marks: number;
    explanation?: string;
    options: { text: string; isCorrect: boolean; displayOrder: number }[];
  }) => api.post<QuestionDetailDto>('/questions', data).then((r) => r.data),
  update: (
    id: string,
    data: {
      subjectId: string;
      text: string;
      difficulty: QuestionDifficulty;
      marks: number;
      explanation?: string;
      options: { text: string; isCorrect: boolean; displayOrder: number }[];
    }
  ) => api.put<QuestionDetailDto>(`/questions/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/questions/${id}`),
};

export interface UpsertExamPayload {
  title: string;
  description?: string;
  instructions?: string;
  subjectId: string;
  passingMarks: number;
  startTimeUtc: string;
  endTimeUtc: string;
  timingMode: TimingMode;
  durationMinutes?: number | null;
  negativeMarkPerWrong: number;
  unansweredMarks: number;
  enforceProctoring: boolean;
  maxViolations: number;
  requireFullscreen: boolean;
  isResultPublished?: boolean;
}

export interface GenerateExamPayload {
  title: string;
  description?: string;
  instructions?: string;
  subjectId: string;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  durationMinutes?: number | null;
  timingMode: TimingMode;
  startTimeUtc: string;
  endTimeUtc: string;
  passingPercentage: number;
  negativeMarkPerWrong: number;
  unansweredMarks: number;
  enforceProctoring: boolean;
  maxViolations: number;
  requireFullscreen: boolean;
  assignToAllStudents: boolean;
  studentIds: string[];
  publish: boolean;
  isResultPublished?: boolean;
}

export const examsApi = {
  list: (params: { status?: string; search?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<ExamSummaryDto>>('/exams', { params }).then((r) => r.data),
  get: (id: string) => api.get<ExamDetailDto>(`/exams/${id}`).then((r) => r.data),
  create: (data: UpsertExamPayload) => api.post<ExamDetailDto>('/exams', data).then((r) => r.data),
  generate: (data: GenerateExamPayload) => api.post<ExamDetailDto>('/exams/generate', data).then((r) => r.data),
  duplicate: (id: string) => api.post<ExamDetailDto>(`/exams/${id}/duplicate`).then((r) => r.data),
  update: (id: string, data: UpsertExamPayload) => api.put<ExamDetailDto>(`/exams/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/exams/${id}`),
  setQuestions: (id: string, questionIds: string[]) =>
    api.put<ExamDetailDto>(`/exams/${id}/questions`, { questionIds }).then((r) => r.data),
  setAssignments: (id: string, studentIds: string[]) =>
    api.put<ExamDetailDto>(`/exams/${id}/assignments`, { studentIds }).then((r) => r.data),
  publish: (id: string) => api.patch<ExamDetailDto>(`/exams/${id}/publish`).then((r) => r.data),
  unpublish: (id: string) => api.patch<ExamDetailDto>(`/exams/${id}/unpublish`).then((r) => r.data),
  publishResults: (id: string) => api.patch<ExamDetailDto>(`/exams/${id}/publish-results`).then((r) => r.data),
};

export const studentExamsApi = {
  list: () => api.get<StudentExamListItemDto[]>('/student/exams').then((r) => r.data),
  instructions: (id: string) => api.get<StudentExamInstructionDto>(`/student/exams/${id}`).then((r) => r.data),
  dashboard: () => api.get<StudentDashboardDto>('/student/dashboard').then((r) => r.data),
  analytics: () => api.get<StudentAnalyticsDto>('/student/analytics').then((r) => r.data),
  subjects: () => api.get<StudentSubjectSummaryDto[]>('/student/subjects').then((r) => r.data),
  schedule: (params?: { from?: string; to?: string }) =>
    api.get<StudentExamListItemDto[]>('/student/schedule', { params }).then((r) => r.data),
};

export const notificationsApi = {
  list: (params?: { unread?: boolean; page?: number; pageSize?: number }) =>
    api.get<PagedResult<NotificationDto>>('/notifications', { params }).then((r) => r.data),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const attemptsApi = {
  startOrResume: (examId: string) =>
    api.post<AttemptDetailDto>(`/exams/${examId}/attempts`).then((r) => r.data),
  get: (attemptId: string) => api.get<AttemptDetailDto>(`/attempts/${attemptId}`).then((r) => r.data),
  saveAnswer: (attemptId: string, questionId: string, selectedOptionId: string | null) =>
    api.put<SavedAnswerDto>(`/attempts/${attemptId}/answers/${questionId}`, { selectedOptionId }).then((r) => r.data),
  submit: (attemptId: string) =>
    api.post<AttemptSubmissionDto>(`/attempts/${attemptId}/submit`).then((r) => r.data),
};

export const resultsApi = {
  myList: () => api.get<StudentResultViewDto[]>('/results/my').then((r) => r.data),
  myAttempt: (attemptId: string) => api.get<StudentResultViewDto>(`/results/my/${attemptId}`).then((r) => r.data),
  byExam: (examId: string) => api.get<ExamResultDto[]>(`/exams/${examId}/results`).then((r) => r.data),
  all: (params: { page?: number; pageSize?: number; examId?: string }) =>
    api.get<PagedResult<ExamResultDto>>('/results', { params }).then((r) => r.data),
};

export const monitoringApi = {
  recordEvent: (data: {
    attemptId: string;
    eventType: ActivityEventType;
    clientTimestampUtc?: string;
    metadata?: string;
  }) => api.post<ProctoringActionResponse>('/monitoring/events', data).then((r) => r.data),
  heartbeat: (data: { attemptId: string; isFullscreen: boolean; isVisible: boolean; hasFocus: boolean }) =>
    api.post<ProctoringActionResponse>('/monitoring/heartbeat', data).then((r) => r.data),
  examLogs: (examId: string, params: { studentId?: string; eventType?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<ActivityLogDto>>(`/monitoring/exams/${examId}/logs`, { params }).then((r) => r.data),
  attemptLogs: (attemptId: string) =>
    api.get<ActivityLogDto[]>(`/monitoring/attempts/${attemptId}/logs`).then((r) => r.data),
  examSummary: (examId: string) =>
    api.get<ExamMonitoringSummaryDto[]>(`/monitoring/exams/${examId}/summary`).then((r) => r.data),
  live: () => api.get<LiveMonitorAttemptDto[]>('/monitoring/live').then((r) => r.data),
};

export const reportsApi = {
  examAnalytics: (examId: string) => api.get<ExamAnalyticsDto>(`/reports/exams/${examId}/analytics`).then((r) => r.data),
  exportCsv: (examId: string) =>
    api.get<Blob>(`/reports/exams/${examId}/export`, { params: { format: 'csv' }, responseType: 'blob' }).then((r) => r.data),
};

export const auditLogsApi = {
  list: (params: { page?: number; pageSize?: number; action?: string }) =>
    api.get<PagedResult<AuditLogDto>>('/audit-logs', { params }).then((r) => r.data),
};

export const dashboardApi = {
  summary: () => api.get<DashboardSummaryDto>('/dashboard/summary').then((r) => r.data),
  participation: () => api.get<ExamParticipationDto[]>('/dashboard/participation').then((r) => r.data),
  resultsSummary: () => api.get<ExamResultsSummaryDto[]>('/dashboard/results-summary').then((r) => r.data),
  activity: () => api.get<StudentActivitySummaryDto[]>('/dashboard/activity').then((r) => r.data),
};
