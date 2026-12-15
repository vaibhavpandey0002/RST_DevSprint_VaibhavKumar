import { test, expect } from '@playwright/test';

const API_BASE = process.env.E2E_API_URL || 'http://localhost:5000/api';

async function loginAs(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('button[type="submit"]').click();
}

test.describe('ExamSphere E2E Flows', () => {
  let e2eStudentEmail = '';
  const e2eStudentPassword = 'E2eStudent@123';
  let normalExamId = '';
  let normalExamTitle = '';
  let strictExamTitle = '';
  let lenientExamTitle = '';
  let examinerAuthToken = '';

  test.beforeAll(async ({ request }) => {
    const suffix = Date.now();
    e2eStudentEmail = `e2e.student.${suffix}@examsphere.com`;
    normalExamTitle = `E2E Normal Exam ${suffix}`;
    strictExamTitle = `E2E Strict Exam ${suffix}`;
    lenientExamTitle = `E2E Lenient Exam ${suffix}`;

    const adminRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: 'admin@examsphere.com', password: 'Admin@123' },
    });
    expect(adminRes.ok()).toBeTruthy();
    const adminToken = (await adminRes.json()).accessToken as string;

    const createStudentRes = await request.post(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        fullName: `E2E Student ${suffix}`,
        email: e2eStudentEmail,
        password: e2eStudentPassword,
        role: 'Student',
      },
    });
    expect(createStudentRes.ok()).toBeTruthy();
    const studentId = (await createStudentRes.json()).id as string;

    const examinerRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: 'examiner@examsphere.com', password: 'Examiner@123' },
    });
    expect(examinerRes.ok()).toBeTruthy();
    const examinerToken = (await examinerRes.json()).accessToken as string;

    examinerAuthToken = examinerToken;
    const subjectsRes = await request.get(`${API_BASE}/subjects`, {
      headers: { Authorization: `Bearer ${examinerToken}` },
    });
    const subjects = await subjectsRes.json();
    const subjectId = subjects[0].id as string;

    const qsRes = await request.get(`${API_BASE}/questions?subjectId=${subjectId}&page=1&pageSize=3`, {
      headers: { Authorization: `Bearer ${examinerToken}` },
    });
    const questionIds = (await qsRes.json()).items.map((q: { id: string }) => q.id) as string[];

    const now = Date.now();
    const startUtc = new Date(now - 5 * 60_000).toISOString();
    const endUtc = new Date(now + 60 * 60_000).toISOString();

    for (const cfg of [
      { title: normalExamTitle, enforceProctoring: false, maxViolations: 1, requireFullscreen: false },
      { title: strictExamTitle, enforceProctoring: true, maxViolations: 1, requireFullscreen: false },
      { title: lenientExamTitle, enforceProctoring: true, maxViolations: 3, requireFullscreen: false },
    ]) {
      const createExam = await request.post(`${API_BASE}/exams`, {
        headers: { Authorization: `Bearer ${examinerToken}` },
        data: {
          title: cfg.title,
          description: 'Automated Playwright E2E exam',
          instructions: 'Follow all instructions.',
          subjectId,
          passingMarks: 0,
          startTimeUtc: startUtc,
          endTimeUtc: endUtc,
          timingMode: 'FixedWindow',
          negativeMarkPerWrong: 0,
          unansweredMarks: 0,
          enforceProctoring: cfg.enforceProctoring,
          maxViolations: cfg.maxViolations,
          requireFullscreen: cfg.requireFullscreen,
        },
      });
      expect(createExam.ok()).toBeTruthy();
      const examId = (await createExam.json()).id as string;
      if (cfg.title === normalExamTitle) normalExamId = examId;

      await request.put(`${API_BASE}/exams/${examId}/questions`, {
        headers: { Authorization: `Bearer ${examinerToken}` },
        data: { questionIds },
      });
      await request.put(`${API_BASE}/exams/${examId}/assignments`, {
        headers: { Authorization: `Bearer ${examinerToken}` },
        data: { studentIds: [studentId] },
      });
      await request.patch(`${API_BASE}/exams/${examId}/publish`, {
        headers: { Authorization: `Bearer ${examinerToken}` },
      });
    }
  });

  test('Admin flow: dashboard, users, subjects, results, theme & logout', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await loginAs(page, 'admin@examsphere.com', 'Admin@123');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Platform Overview')).toBeVisible();
    await page.screenshot({ path: '../docs/screenshots/staff-dashboard-dark.png', fullPage: true });

    await page.getByRole('link', { name: 'Live Monitor' }).click();
    await expect(page).toHaveURL(/\/monitoring\/live/);

    await page.getByRole('link', { name: 'Exam Analytics' }).click();
    await expect(page).toHaveURL(/\/analytics/);

    await page.getByRole('link', { name: 'Students', exact: true }).click();
    await expect(page).toHaveURL(/\/students/);

    await page.getByRole('link', { name: 'Audit Log' }).click();
    await expect(page).toHaveURL(/\/audit-logs/);

    await page.getByRole('link', { name: 'Users', exact: true }).click();
    await expect(page).toHaveURL(/\/users/);
    await expect(page.getByText('User Management')).toBeVisible();

    await page.getByRole('link', { name: 'Subjects' }).click();
    await expect(page).toHaveURL(/\/subjects/);

    await page.getByRole('link', { name: 'All Results' }).click();
    await expect(page).toHaveURL(/\/results/);

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(errors).toEqual([]);
  });

  test('Examiner flow: question bank, exam detail tabs & ownership isolation', async ({ page }) => {
    await loginAs(page, 'examiner@examsphere.com', 'Examiner@123');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: 'Question Bank' }).click();
    await expect(page).toHaveURL(/\/questions/);

    await page.getByRole('link', { name: 'Exams', exact: true }).click();
    await expect(page).toHaveURL(/\/exams/);
    await page.getByRole('tab', { name: 'Completed' }).click();
    await page.getByPlaceholder('Search exams by title or subject...').fill('C# Fundamentals Midterm');
    await expect(page.getByText('C# Fundamentals Midterm')).toBeVisible();
    await expect(page.getByText('PostgreSQL Architecture Quiz')).toHaveCount(0);

    await page.getByText('C# Fundamentals Midterm').click();
    await page.getByRole('tab', { name: /Results/i }).click();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();

    await page.getByRole('tab', { name: /Activity Logs/i }).click();
    await expect(page.getByText('Per-Student Monitoring Summary')).toBeVisible();
  });

  test('Student flow: dashboard, system check, exams, submit & performance analytics', async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await loginAs(page, e2eStudentEmail, e2eStudentPassword);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.getByText(/Welcome back/)).toBeVisible();
    await page.screenshot({ path: '../docs/screenshots/student-dashboard-dark.png', fullPage: true });

    await page.goto('/users');
    await expect(page).toHaveURL(/\/forbidden/);

    await page.goto('/student/system-check');
    await expect(page.getByText('Fullscreen API Support')).toBeVisible();

    await page.goto('/student/subjects');
    await expect(page.getByRole('heading', { name: 'Subjects' })).toBeVisible();

    await page.goto('/student/schedule');
    await expect(page.getByRole('heading', { name: 'Exam Schedule' })).toBeVisible();

    await page.goto('/student/exams');
    const demoCard = page.locator('article', { hasText: normalExamTitle });
    await expect(demoCard).toBeVisible();
    await demoCard.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/instructions/);

    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/student\/attempts\//);

    await expect(page.getByText(/Question 1 of/)).toBeVisible();
    await page.getByRole('radio').first().click();
    await expect(page.getByText('Saved')).toBeVisible();

    await page.getByRole('button', { name: 'Clear Answer' }).click();
    await page.getByRole('radio').nth(1).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText(/Question 2 of/)).toBeVisible();

    await page.getByRole('button', { name: 'Jump to question 1' }).click();
    await expect(page.getByText(/Question 1 of/)).toBeVisible();

    await page.getByRole('button', { name: 'Submit Exam' }).click();
    await page.getByRole('button', { name: 'Confirm Submit' }).click();
    await expect(page).toHaveURL(/\/student\/results\//);
    await expect(page.getByText('Results Not Published Yet')).toBeVisible();

    // Publish results & verify Performance Analytics reflects the submitted attempt
    const pubRes = await request.patch(`${API_BASE}/exams/${normalExamId}/publish-results`, {
      headers: { Authorization: `Bearer ${examinerAuthToken}` },
    });
    expect(pubRes.ok()).toBeTruthy();

    await page.goto('/student/performance');
    await expect(page.getByText('Score Trend Over Time (%)')).toBeVisible();

    // Toggle light theme on dashboard for light screenshot verification
    await page.getByRole('button', { name: /Theme:/i }).click();
    await page.goto('/student/dashboard');
    await page.screenshot({ path: '../docs/screenshots/student-dashboard-light.png', fullPage: true });
    expect(errors).toEqual([]);
  });

  test('Student proctoring: strict termination, blocked retake, and 3-warning lenient flow', async ({ page }) => {
    await loginAs(page, e2eStudentEmail, e2eStudentPassword);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await page.goto('/student/exams');

    // Part 1: Strict exam terminates immediately on restricted shortcut / contextmenu & blocks retake
    const strictCard = page.locator('article', { hasText: strictExamTitle });
    await expect(strictCard).toBeVisible();
    await strictCard.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/instructions/);

    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/student\/attempts\//);
    await expect(page.getByText(/Question 1 of/)).toBeVisible();

    await page.getByText(/Question 1 of/).click({ button: 'right' });
    await expect(page.getByRole('heading', { name: 'Exam Terminated' })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Back to Dashboard' }).click();
    await expect(page).toHaveURL(/\/student\/exams/);
    const terminatedCard = page.locator('article', { hasText: strictExamTitle });
    await expect(terminatedCard.getByRole('button', { name: 'Retake Blocked' })).toBeDisabled();

    // Part 2: Lenient exam warns on violation 1 (copy), violation 2 (blur), and terminates on violation 3 (shortcut F12)
    const lenientCard = page.locator('article', { hasText: lenientExamTitle });
    await expect(lenientCard).toBeVisible();
    await lenientCard.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/instructions/);

    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/student\/attempts\//);
    await expect(page.getByText(/Question 1 of/)).toBeVisible();

    // Violation 1: copy event
    await page.evaluate(() => document.dispatchEvent(new Event('copy', { bubbles: true, cancelable: true })));
    await expect(page.getByText('Violations: 1/3')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Continue Exam' }).click();

    // Wait past 2s burst deduplication window, then Violation 2: blur event
    await page.waitForTimeout(2200);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.getByText('Violations: 2/3')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Continue Exam' }).click();

    // Wait past 2s burst deduplication window, then Violation 3: restricted shortcut F12
    await page.waitForTimeout(2200);
    await page.keyboard.press('F12');
    await expect(page.getByRole('heading', { name: 'Exam Terminated' })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Back to Dashboard' }).click();
    await expect(page).toHaveURL(/\/student\/exams/);
    const lenientTerminatedCard = page.locator('article', { hasText: lenientExamTitle });
    await expect(lenientTerminatedCard.getByRole('button', { name: 'Retake Blocked' })).toBeDisabled();
  });

  test('Self-registration & Remember Me persistence across reload', async ({ page }) => {
    const customEmail = `self.reg.${Date.now()}@example.com`;
    await page.goto('/login');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await page.getByLabel('Full Name').fill('Self Registered Student');
    await page.getByLabel('Email address').fill(customEmail);
    await page.getByLabel('Password', { exact: true }).fill('MyCustomPass@1');
    await page.getByLabel('Confirm Password').fill('MyCustomPass@1');
    await page.getByRole('button', { name: /Create Account & Sign In/i }).click();

    await expect(page).toHaveURL(/\/student\/dashboard/);
    // Reload & navigate to /login -> remembered session redirects automatically without filling credentials
    await page.reload();
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await page.goto('/login');
    await expect(page).toHaveURL(/\/student\/dashboard/);
  });
});
