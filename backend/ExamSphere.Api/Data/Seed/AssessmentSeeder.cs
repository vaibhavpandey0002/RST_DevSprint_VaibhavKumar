using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Data.Seed;

/// <summary>
/// Idempotently seeds ready-made subject-wise assessments, a full-stack mock test,
/// a lenient fixed-window demo quiz, and upcoming/completed reference exams.
/// Never modifies an exam that already has attempts.
/// </summary>
public static class AssessmentSeeder
{
    private static readonly (string Code, string Name)[] SubjectAssessments =
    [
        ("PY", "Python"),
        ("JAVA", "Java"),
        ("CS", "C#"),
        ("JS", "JavaScript"),
        ("CPP", "C++"),
        ("SQL", "SQL & Databases"),
        ("WEB", "HTML & CSS"),
        ("DSA", "Data Structures & Algorithms"),
        ("REACT", "React")
    ];

    private static readonly (string Code, string Name)[] AdvancedSubjects =
    [
        ("PY", "Python"),
        ("JAVA", "Java"),
        ("CS", "C#"),
        ("JS", "JavaScript")
    ];

    public static async Task SeedAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        int windowDays = 14,
        CancellationToken ct = default)
    {
        if (windowDays <= 0) windowDays = 14;

        var owner = await db.Users
            .OrderBy(u => u.Email == "examiner@examsphere.com" ? 0 : (u.Role == UserRole.Examiner ? 1 : 2))
            .ThenBy(u => u.CreatedAtUtc)
            .FirstOrDefaultAsync(u => u.Role == UserRole.Examiner || u.Role == UserRole.Administrator, ct);

        if (owner is null) return;

        var students = await db.Users
            .Where(u => u.Role == UserRole.Student && u.IsActive)
            .OrderBy(u => u.Email)
            .ToListAsync(ct);

        if (students.Count == 0) return;

        var subjectsByCode = await db.Subjects
            .ToDictionaryAsync(s => s.Code.ToUpperInvariant(), s => s, ct);

        var allQuestions = await db.Questions
            .Where(q => q.IsActive)
            .OrderBy(q => q.CreatedAtUtc)
            .ThenBy(q => q.Id)
            .ToListAsync(ct);

        var questionsBySubject = allQuestions
            .GroupBy(q => q.SubjectId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var existingExamTitles = new HashSet<string>(
            await db.Examinations.Select(e => e.Title).ToListAsync(ct),
            StringComparer.OrdinalIgnoreCase);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var windowStart = now.AddMinutes(-5);
        var windowEnd = now.AddDays(windowDays);

        // 1. Fundamentals Assessment (all 9 subjects: 20 Qs -> 7 Easy, 8 Medium, 5 Hard, 30 min)
        foreach (var (code, name) in SubjectAssessments)
        {
            if (!subjectsByCode.TryGetValue(code, out var subject)) continue;
            if (!questionsBySubject.TryGetValue(subject.Id, out var bank)) continue;

            var title = $"{name} Fundamentals Assessment";
            if (existingExamTitles.Contains(title)) continue;

            var picked = PickQuestions(bank, easy: 7, medium: 8, hard: 5);
            if (picked.Count == 0) continue;

            AddExam(
                db, existingExamTitles, title,
                $"Core {name} assessment covering syntax, output tracing, debugging, and practical patterns.",
                "Select the single best answer for each question. Proctoring rules are strictly enforced: tab switches, window focus loss, fullscreen exits, and copy/paste actions end the attempt immediately.",
                subject.Id, owner.Id, windowStart, windowEnd,
                TimingMode.PerStudentDuration, 30,
                negativeMark: 0m, enforceProctoring: true, maxViolations: 1, requireFullscreen: true,
                now, picked, students);
        }

        // 2. Advanced Challenge (Python, Java, C#, JavaScript: 15 Qs -> 3 Easy, 6 Medium, 6 Hard, 45 min)
        foreach (var (code, name) in AdvancedSubjects)
        {
            if (!subjectsByCode.TryGetValue(code, out var subject)) continue;
            if (!questionsBySubject.TryGetValue(subject.Id, out var bank)) continue;

            var title = $"{name} Advanced Challenge";
            if (existingExamTitles.Contains(title)) continue;

            var picked = PickQuestions(bank, easy: 3, medium: 6, hard: 6);
            if (picked.Count == 0) continue;

            var negMark = code == "PY" ? 0.5m : 0m;
            AddExam(
                db, existingExamTitles, title,
                $"Advanced {name} challenge focusing on edge cases, internals, concurrency, and architecture.",
                code == "PY"
                    ? "Advanced challenge with negative marking (-0.5 per wrong answer). Proctoring strictly enforces single-violation termination."
                    : "Advanced challenge covering deeper language internals. Proctoring strictly enforces single-violation termination.",
                subject.Id, owner.Id, windowStart, windowEnd,
                TimingMode.PerStudentDuration, 45,
                negativeMark: negMark, enforceProctoring: true, maxViolations: 1, requireFullscreen: true,
                now, picked, students);
        }

        // 3. Full Stack Mock Test (30 mixed Qs across JS, REACT, SQL, WEB, 60 min)
        const string fullStackTitle = "Full Stack Mock Test";
        if (!existingExamTitles.Contains(fullStackTitle) && subjectsByCode.TryGetValue("JS", out var jsSubject))
        {
            var fullStackQuestions = new List<Question>();
            fullStackQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "JS", 8));
            fullStackQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "REACT", 8));
            fullStackQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "SQL", 7));
            fullStackQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "WEB", 7));

            if (fullStackQuestions.Count > 0)
            {
                AddExam(
                    db, existingExamTitles, fullStackTitle,
                    "Comprehensive 60-minute full-stack evaluation spanning JavaScript, React 18, PostgreSQL, and HTML5/CSS3.",
                    "30 mixed full-stack questions in 60 minutes. Fullscreen and strict activity enforcement apply throughout.",
                    jsSubject.Id, owner.Id, windowStart, windowEnd,
                    TimingMode.PerStudentDuration, 60,
                    negativeMark: 0m, enforceProctoring: true, maxViolations: 1, requireFullscreen: true,
                    now, fullStackQuestions, students);
            }
        }

        // 4. Quick Quiz (Fixed Window Demo) - 10 Qs, FixedWindow, MaxViolations = 3 (lenient warning flow demo)
        const string quickQuizTitle = "Quick Quiz (Fixed Window Demo)";
        if (!existingExamTitles.Contains(quickQuizTitle) && subjectsByCode.TryGetValue("PY", out var pySubject))
        {
            var quickQuestions = new List<Question>();
            quickQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "PY", 4));
            quickQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "JS", 3));
            quickQuestions.AddRange(TakeFromSubject(subjectsByCode, questionsBySubject, "SQL", 3));

            if (quickQuestions.Count > 0)
            {
                AddExam(
                    db, existingExamTitles, quickQuizTitle,
                    "Fixed-window assessment demonstrating synchronized end times and a 3-warning proctoring policy.",
                    "Fixed-window quiz: all participants end at the scheduled window close time. Up to 3 warnings are allowed before termination.",
                    pySubject.Id, owner.Id, windowStart, windowEnd,
                    TimingMode.FixedWindow, null,
                    negativeMark: 0m, enforceProctoring: true, maxViolations: 3, requireFullscreen: true,
                    now, quickQuestions, students);
            }
        }

        // 5. Upcoming scheduled assessment (starts in 1 day)
        const string upcomingTitle = "Algorithms & Systems Upcoming Exam";
        if (!existingExamTitles.Contains(upcomingTitle) && subjectsByCode.TryGetValue("DSA", out var dsaSubject)
            && questionsBySubject.TryGetValue(dsaSubject.Id, out var dsaBank))
        {
            var picked = PickQuestions(dsaBank, easy: 4, medium: 4, hard: 2);
            if (picked.Count > 0)
            {
                AddExam(
                    db, existingExamTitles, upcomingTitle,
                    "Scheduled upcoming assessment opening tomorrow for cohort evaluation.",
                    "Review algorithm complexity and data structure invariants before the window opens.",
                    dsaSubject.Id, owner.Id, now.AddDays(1), now.AddDays(1).AddHours(2),
                    TimingMode.PerStudentDuration, 30,
                    negativeMark: 0m, enforceProctoring: true, maxViolations: 1, requireFullscreen: true,
                    now, picked, students);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    private static List<Question> PickQuestions(List<Question> bank, int easy, int medium, int hard)
    {
        var result = new List<Question>();
        result.AddRange(bank.Where(q => q.Difficulty == QuestionDifficulty.Easy).Take(easy));
        result.AddRange(bank.Where(q => q.Difficulty == QuestionDifficulty.Medium).Take(medium));
        result.AddRange(bank.Where(q => q.Difficulty == QuestionDifficulty.Hard).Take(hard));
        return result;
    }

    private static IEnumerable<Question> TakeFromSubject(
        Dictionary<string, Subject> subjectsByCode,
        Dictionary<Guid, List<Question>> questionsBySubject,
        string code,
        int count)
    {
        if (!subjectsByCode.TryGetValue(code, out var subject)) return Enumerable.Empty<Question>();
        if (!questionsBySubject.TryGetValue(subject.Id, out var bank)) return Enumerable.Empty<Question>();

        var easy = Math.Max(1, count / 3);
        var medium = Math.Max(1, count / 3);
        var hard = Math.Max(0, count - easy - medium);
        var picked = PickQuestions(bank, easy, medium, hard);
        if (picked.Count < count)
        {
            var pickedIds = picked.Select(q => q.Id).ToHashSet();
            picked.AddRange(bank.Where(q => !pickedIds.Contains(q.Id)).Take(count - picked.Count));
        }
        return picked.Take(count);
    }

    private static void AddExam(
        AppDbContext db,
        HashSet<string> existingTitles,
        string title,
        string description,
        string instructions,
        Guid subjectId,
        Guid ownerId,
        DateTime startUtc,
        DateTime endUtc,
        TimingMode timingMode,
        int? durationMinutes,
        decimal negativeMark,
        bool enforceProctoring,
        int maxViolations,
        bool requireFullscreen,
        DateTime now,
        List<Question> questions,
        List<User> students)
    {
        var totalMarks = questions.Sum(q => q.Marks);
        var passingMarks = Math.Round(totalMarks * 0.40m, 2, MidpointRounding.AwayFromZero);

        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = title,
            Description = description,
            Instructions = instructions,
            SubjectId = subjectId,
            CreatedById = ownerId,
            TotalMarks = totalMarks,
            PassingMarks = Math.Min(passingMarks, totalMarks),
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = timingMode,
            DurationMinutes = durationMinutes,
            NegativeMarkPerWrong = negativeMark,
            UnansweredMarks = 0m,
            EnforceProctoring = enforceProctoring,
            MaxViolations = maxViolations,
            RequireFullscreen = requireFullscreen,
            IsPublished = true,
            IsResultPublished = false,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        for (int i = 0; i < questions.Count; i++)
        {
            exam.ExamQuestions.Add(new ExamQuestion
            {
                ExamId = exam.Id,
                QuestionId = questions[i].Id,
                DisplayOrder = i + 1
            });
        }

        foreach (var student in students)
        {
            exam.ExamAssignments.Add(new ExamAssignment
            {
                Id = Guid.NewGuid(),
                ExamId = exam.Id,
                StudentId = student.Id,
                AssignedAtUtc = now
            });
        }

        db.Examinations.Add(exam);
        existingTitles.Add(title);
    }
}
