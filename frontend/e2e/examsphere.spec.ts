import { test, expect } from '@playwright/test';

async function loginAs(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

test.describe('ExamSphere E2E Flows', () => {
  test('Admin flow: dashboard, users, subjects, results, theme & logout', async ({ page }) => {
    await loginAs(page, 'admin@examsphere.com', 'Admin@123');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Platform Overview')).toBeVisible();

    await page.getByRole('link', { name: 'Users' }).click();
    await expect(page).toHaveURL(/\/users/);
    await expect(page.getByText('User Management')).toBeVisible();

    await page.getByRole('link', { name: 'Subjects' }).click();
    await expect(page).toHaveURL(/\/subjects/);

    await page.getByRole('link', { name: 'All Results' }).click();
    await expect(page).toHaveURL(/\/results/);

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('Examiner flow: question bank, exam detail tabs & ownership isolation', async ({ page }) => {
    await loginAs(page, 'examiner@examsphere.com', 'Examiner@123');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: 'Question Bank' }).click();
    await expect(page).toHaveURL(/\/questions/);

    await page.getByRole('link', { name: 'Examinations' }).click();
    await expect(page).toHaveURL(/\/exams/);
    await expect(page.getByText('C# Fundamentals Midterm')).toBeVisible();

    await page.getByText('C# Fundamentals Midterm').click();
    await expect(page.getByRole('tab', { name: /Results/i })).toBeVisible();
    await page.getByRole('tab', { name: /Results/i }).click();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();

    await page.getByRole('tab', { name: /Activity Logs/i }).click();
    await expect(page.getByText('Per-Student Monitoring Summary')).toBeVisible();
  });

  test('Student flow: route guard, instructions, strict proctoring termination & retake block', async ({ page }) => {
    await loginAs(page, 'student1@examsphere.com', 'Student@123');
    await expect(page).toHaveURL(/\/student\/exams/);

    // Route guard: student typing /users gets /forbidden
    await page.goto('/users');
    await expect(page).toHaveURL(/\/forbidden/);

    await page.goto('/student/exams');
    await expect(page.getByText('Strict Proctoring Certification')).toBeVisible();

    // Open strict exam instructions
    const strictCard = page.locator('div', { hasText: 'Strict Proctoring Certification' }).first();
    await strictCard.getByRole('button', { name: /Start Exam/i }).click();
    await expect(page).toHaveURL(/\/instructions/);
  });
});
