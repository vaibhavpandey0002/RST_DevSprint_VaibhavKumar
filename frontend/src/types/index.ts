export type UserRole = 'Administrator' | 'Examiner' | 'Student';
export type QuestionDifficulty = 'Easy' | 'Medium' | 'Hard';
export type TimingMode = 'FixedWindow' | 'PerStudentDuration';
export type AttemptStatus = 'InProgress' | 'Submitted' | 'AutoSubmitted' | 'Terminated';
export type FinalizedReason = 'Manual' | 'DurationExpired' | 'ExamEnded' | 'ViolationLimit';
export type ExamLifecycleStatus = 'Upcoming' | 'Active' | 'Completed';
export type StudentExamStatus = 'Upcoming' | 'Available' | 'InProgress' | 'Completed' | 'Terminated' | 'Missed';
export type ActivityEventType =
  | 'TabSwitch'
  | 'WindowBlur'
  | 'FullscreenExit'
  | 'Copy'
  | 'Paste'
  | 'Cut'
  | 'ContextMenu'
  | 'RestrictedShortcut'
  | 'PageReload';

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAtUtc: string;
  lastLoginAtUtc?: string | null;
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfile;
}

export interface UserDto extends UserProfile {
  updatedAtUtc: string;
}

export interface StudentPickerDto {
  id: string;
  fullName: string;
  email: string;
}

export interface SubjectDto {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdAtUtc: string;
  questionCount: number;
}

export interface QuestionOptionDetailDto {
  id: string;
  text: string;
  isCorrect: boolean;
  displayOrder: number;
}

export interface QuestionDetailDto {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  text: string;
  difficulty: QuestionDifficulty;
  marks: number;
  explanation?: string | null;
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  options: QuestionOptionDetailDto[];
}

export interface StudentQuestionOptionDto {
  id: string;
  text: string;
  displayOrder: number;
}

export interface StudentQuestionDto {
  questionId: string;
  displayOrder: number;
  text: string;
  difficulty: QuestionDifficulty;
  marks: number;
  options: StudentQuestionOptionDto[];
}

export interface ExamSummaryDto {
  id: string;
  title: string;
  description?: string | null;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  createdById: string;
  createdByName: string;
  totalMarks: number;
  passingMarks: number;
  startTimeUtc: string;
  endTimeUtc: string;
  timingMode: TimingMode;
  durationMinutes?: number | null;
  enforceProctoring: boolean;
  maxViolations: number;
  requireFullscreen: boolean;
  isPublished: boolean;
  isResultPublished: boolean;
  status: ExamLifecycleStatus;
  questionCount: number;
  assignedCount: number;
  attemptCount: number;
  hasAttempts: boolean;
  createdAtUtc: string;
}

export interface ExamQuestionItemDto {
  questionId: string;
  displayOrder: number;
  text: string;
  difficulty: QuestionDifficulty;
  defaultMarks: number;
  marksOverride?: number | null;
  effectiveMarks: number;
}

export interface ExamParticipantDto {
  studentId: string;
  fullName: string;
  email: string;
  assignedAtUtc: string;
  attemptId?: string | null;
  attemptStatus?: AttemptStatus | null;
  startedAtUtc?: string | null;
  submittedAtUtc?: string | null;
  violationCount: number;
  terminationReason?: string | null;
}

export interface ExamDetailDto extends ExamSummaryDto {
  instructions?: string | null;
  negativeMarkPerWrong: number;
  unansweredMarks: number;
  questions: ExamQuestionItemDto[];
  participants: ExamParticipantDto[];
}

export interface StudentPublishedResultSummaryDto {
  resultId: string;
  attemptId: string;
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  isPassed: boolean;
  isTerminated: boolean;
  evaluatedAtUtc: string;
}

export interface StudentExamListItemDto {
  id: string;
  title: string;
  description?: string | null;
  subjectName: string;
  subjectCode: string;
  totalMarks: number;
  passingMarks: number;
  questionCount: number;
  startTimeUtc: string;
  endTimeUtc: string;
  timingMode: TimingMode;
  durationMinutes?: number | null;
  enforceProctoring: boolean;
  maxViolations: number;
  requireFullscreen: boolean;
  isResultPublished: boolean;
  status: StudentExamStatus;
  attemptId?: string | null;
  attemptStatus?: AttemptStatus | null;
  deadlineUtc?: string | null;
  terminationReason?: string | null;
  serverNowUtc: string;
  result?: StudentPublishedResultSummaryDto | null;
  easyCount?: number;
  mediumCount?: number;
  hardCount?: number;
}

export interface StudentExamInstructionDto extends StudentExamListItemDto {
  instructions?: string | null;
  negativeMarkPerWrong: number;
  unansweredMarks: number;
  computedEffectiveDeadlineIfStartedNowUtc: string;
}

export interface SavedAnswerDto {
  questionId: string;
  selectedOptionId?: string | null;
  answeredAtUtc: string;
  updatedAtUtc: string;
}

export interface AttemptDetailDto {
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  timingMode: TimingMode;
  startTimeUtc: string;
  endTimeUtc: string;
  startedAtUtc: string;
  deadlineUtc: string;
  serverNowUtc: string;
  status: AttemptStatus;
  finalizedReason?: FinalizedReason | null;
  submittedAtUtc?: string | null;
  enforceProctoring: boolean;
  maxViolations: number;
  requireFullscreen: boolean;
  violationCount: number;
  terminationReason?: string | null;
  totalMarks: number;
  isResumed: boolean;
  questions: StudentQuestionDto[];
  savedAnswers: SavedAnswerDto[];
}

export interface AttemptSubmissionDto {
  attemptId: string;
  examId: string;
  status: AttemptStatus;
  finalizedReason?: FinalizedReason | null;
  submittedAtUtc?: string | null;
  isResultPublished: boolean;
  result?: ExamResultDto | null;
}

export interface ExamResultDto {
  id: string;
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  totalMarks: number;
  passingMarks: number;
  marksObtained: number;
  percentage: number;
  isPassed: boolean;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  isTerminated: boolean;
  terminationReason?: string | null;
  attemptStatus: AttemptStatus;
  finalizedReason?: FinalizedReason | null;
  violationCount: number;
  startedAtUtc: string;
  submittedAtUtc?: string | null;
  evaluatedAtUtc: string;
}

export interface StudentResultViewDto {
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  attemptStatus: AttemptStatus;
  finalizedReason?: FinalizedReason | null;
  isTerminated: boolean;
  terminationReason?: string | null;
  isResultPublished: boolean;
  startedAtUtc: string;
  submittedAtUtc?: string | null;
  result?: ExamResultDto | null;
}

export interface ProctoringActionResponse {
  countedAsViolation: boolean;
  violationCount: number;
  maxViolations: number;
  remainingWarnings: number;
  attemptStatus: AttemptStatus;
  terminated: boolean;
  message: string;
}

export interface ActivityLogDto {
  id: number;
  attemptId: string;
  examId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  eventType: ActivityEventType;
  countedAsViolation: boolean;
  triggeredTermination: boolean;
  occurredAtUtc: string;
  clientTimestampUtc?: string | null;
  warningMessage: string;
  warningShown: boolean;
  metadata?: string | null;
}

export interface ExamMonitoringSummaryDto {
  studentId: string;
  studentName: string;
  studentEmail: string;
  attemptId?: string | null;
  attemptStatus?: AttemptStatus | null;
  violationCount: number;
  totalEvents: number;
  tabSwitchCount: number;
  windowBlurCount: number;
  fullscreenExitCount: number;
  copyPasteCutCount: number;
  contextMenuCount: number;
  restrictedShortcutCount: number;
  pageReloadCount: number;
  terminationReason?: string | null;
}

export interface DashboardSummaryDto {
  totalStudents: number;
  totalExaminers: number;
  totalExams: number;
  upcomingExams: number;
  activeExams: number;
  completedExams: number;
  totalAttempts: number;
  terminatedAttempts: number;
}

export interface ExamParticipationDto {
  examId: string;
  examTitle: string;
  assignedCount: number;
  startedCount: number;
  submittedCount: number;
  autoSubmittedCount: number;
  terminatedCount: number;
}

export interface ExamResultsSummaryDto {
  examId: string;
  examTitle: string;
  totalEvaluated: number;
  passedCount: number;
  failedCount: number;
  terminatedCount: number;
  averagePercentage: number;
}

export interface StudentActivitySummaryDto {
  studentId: string;
  studentName: string;
  studentEmail: string;
  tabSwitchCount: number;
  windowBlurCount: number;
  fullscreenExitCount: number;
  copyPasteCutCount: number;
  contextMenuCount: number;
  restrictedShortcutCount: number;
  pageReloadCount: number;
  totalViolations: number;
  terminatedAttempts: number;
}

export type NotificationType =
  | 'ExamAssigned'
  | 'ExamPublished'
  | 'ExamStartingSoon'
  | 'ResultPublished'
  | 'AttemptTerminated';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  examId?: string | null;
  isRead: boolean;
  createdAtUtc: string;
}

export interface StudentRecentResultDto {
  resultId: string;
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectCode: string;
  subjectName: string;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  isPassed: boolean;
  isTerminated: boolean;
  evaluatedAtUtc: string;
}

export interface StudentDashboardDto {
  availableCount: number;
  upcomingCount: number;
  inProgressCount: number;
  completedCount: number;
  averagePercentage: number;
  passRate: number;
  nextExam?: StudentExamListItemDto | null;
  inProgressExam?: StudentExamListItemDto | null;
  recentResults: StudentRecentResultDto[];
  weeklyActivity: { date: string; count: number }[];
}

export interface StudentAnalyticsDto {
  scoreTrend: { date: string; examTitle: string; subjectCode: string; percentage: number; isPassed: boolean }[];
  subjectStats: {
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    attemptCount: number;
    averagePercentage: number;
    bestPercentage: number;
    passedCount: number;
  }[];
  passedCount: number;
  failedCount: number;
  terminatedCount: number;
  bestSubject?: string | null;
  weakestSubject?: string | null;
  averageTimeUsedMinutes: number;
  averageAllowedMinutes: number;
  strengthSummary: string;
}

export interface StudentSubjectSummaryDto {
  subjectId: string;
  code: string;
  name: string;
  description?: string | null;
  assignedExamCount: number;
  availableExamCount: number;
  completedAttemptCount: number;
  bestPercentage?: number | null;
}

export interface LiveMonitorAttemptDto {
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectCode: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  startedAtUtc: string;
  deadlineUtc: string;
  serverNowUtc: string;
  answeredCount: number;
  totalQuestions: number;
  violationCount: number;
  maxViolations: number;
  lastHeartbeatAtUtc?: string | null;
}

export interface ExamQuestionDifficultyStatDto {
  questionId: string;
  displayOrder: number;
  text: string;
  difficulty: QuestionDifficulty;
  correctCount: number;
  totalResponses: number;
  correctRatePercentage: number;
}

export interface ExamAnalyticsDto {
  examId: string;
  examTitle: string;
  subjectCode: string;
  totalEvaluated: number;
  averagePercentage: number;
  medianPercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
  passRatePercentage: number;
  averageTimeUsedMinutes: number;
  scoreDistribution: { rangeLabel: string; count: number }[];
  questionStats: ExamQuestionDifficultyStatDto[];
}

export interface AuditLogDto {
  id: number;
  actorId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  occurredAtUtc: string;
}
