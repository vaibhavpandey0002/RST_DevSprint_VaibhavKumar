using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Data.Seed;

public static class DatabaseSeeder
{
    private const int BcryptWorkFactor = 11;

    public static async Task SeedAsync(AppDbContext db, TimeProvider timeProvider, CancellationToken ct = default)
    {
        if (await db.Users.AnyAsync(ct))
        {
            return;
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;

        var admin = new User
        {
            Id = Guid.Parse("11111111-1111-1111-1111-111111111101"),
            FullName = "System Administrator",
            Email = "admin@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Administrator,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var examiner1 = new User
        {
            Id = Guid.Parse("22222222-2222-2222-2222-222222222201"),
            FullName = "Dr. Aarav Sharma",
            Email = "examiner@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Examiner@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var examiner2 = new User
        {
            Id = Guid.Parse("22222222-2222-2222-2222-222222222202"),
            FullName = "Prof. Meera Nair",
            Email = "examiner2@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Examiner@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var studentPasswordHash = BCrypt.Net.BCrypt.HashPassword("Student@123", workFactor: BcryptWorkFactor);
        var studentNames = new[]
        {
            "Riya Verma", "Kabir Patel", "Ananya Iyer", "Rohan Gupta",
            "Sneha Joshi", "Arjun Mehta", "Priya Nair", "Vikram Singh"
        };

        var students = studentNames.Select((name, idx) => new User
        {
            Id = Guid.Parse($"33333333-3333-3333-3333-33333333330{idx + 1}"),
            FullName = name,
            Email = $"student{idx + 1}@examsphere.com",
            PasswordHash = studentPasswordHash,
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        }).ToList();

        db.Users.AddRange(admin, examiner1, examiner2);
        db.Users.AddRange(students);

        var subjectCSharp = new Subject
        {
            Id = Guid.Parse("44444444-4444-4444-4444-444444444401"),
            Name = "C# Fundamentals",
            Code = "CS101",
            Description = "Core .NET, C# 12 language features, LINQ, async/await, and memory management.",
            IsActive = true,
            CreatedById = examiner1.Id,
            CreatedAtUtc = now
        };

        var subjectDsa = new Subject
        {
            Id = Guid.Parse("44444444-4444-4444-4444-444444444402"),
            Name = "Data Structures & Algorithms",
            Code = "CS201",
            Description = "Trees, graphs, hashing, complexity analysis, and sorting algorithms.",
            IsActive = true,
            CreatedById = examiner1.Id,
            CreatedAtUtc = now
        };

        var subjectDb = new Subject
        {
            Id = Guid.Parse("44444444-4444-4444-4444-444444444403"),
            Name = "Relational Databases",
            Code = "CS301",
            Description = "PostgreSQL, indexing, transactions, isolation levels, and normalization.",
            IsActive = true,
            CreatedById = examiner2.Id,
            CreatedAtUtc = now
        };

        db.Subjects.AddRange(subjectCSharp, subjectDsa, subjectDb);

        var csharpQs = BuildQuestions(subjectCSharp.Id, examiner1.Id, now, new[]
        {
            ("Which keyword prevents a class from being inherited in C#?", "sealed", "static", "readonly", "abstract", QuestionDifficulty.Easy, 2m),
            ("Which interface enables asynchronous iteration with 'await foreach'?", "IAsyncEnumerable<T>", "IEnumerable<T>", "IQueryable<T>", "IObservable<T>", QuestionDifficulty.Medium, 2m),
            ("What does 'AsNoTracking()' do in Entity Framework Core?", "Skips change tracker snapshots for read-only queries", "Disables database connection pooling", "Forces synchronous execution", "Deletes cached entities", QuestionDifficulty.Medium, 2m),
            ("Which type allocates on the stack and cannot escape to the heap?", "ref struct", "record class", "dynamic", "Tuple<int,int>", QuestionDifficulty.Hard, 3m),
            ("What is the default access modifier for members inside a C# class?", "private", "internal", "protected", "public", QuestionDifficulty.Easy, 1m),
            ("Which HTTP status code represents a conflict with current resource state?", "409 Conflict", "401 Unauthorized", "403 Forbidden", "422 Unprocessable Entity", QuestionDifficulty.Easy, 2m),
            ("Which collection provides O(1) average lookup by key in .NET?", "Dictionary<TKey, TValue>", "LinkedList<T>", "SortedSet<T>", "Queue<T>", QuestionDifficulty.Easy, 2m),
            ("What does 'CancellationToken' allow in ASP.NET Core endpoints?", "Cooperative cancellation when the client disconnects or times out", "Encrypting JWT payloads", "Skipping model validation", "Bypassing middleware", QuestionDifficulty.Medium, 2m),
            ("Which C# 12 feature allows concise constructor parameters directly on the class header?", "Primary constructors", "Extension methods", "Partial properties", "Anonymous delegates", QuestionDifficulty.Medium, 2m),
            ("In ASP.NET Core DI, which lifetime creates one instance per HTTP request?", "Scoped", "Transient", "Singleton", "Static", QuestionDifficulty.Easy, 2m),
            ("Which LINQ method executes the query immediately?", "ToListAsync()", "Where()", "Select()", "OrderBy()", QuestionDifficulty.Easy, 1m),
            ("Why should password hashing use a high work factor like BCrypt 11?", "To slow down offline brute-force attacks", "To compress the password string", "To make the hash reversible", "To avoid needing HTTPS", QuestionDifficulty.Medium, 2m)
        });

        var dsaQs = BuildQuestions(subjectDsa.Id, examiner1.Id, now, new[]
        {
            ("What is the worst-case time complexity of binary search on a sorted array?", "O(log n)", "O(n)", "O(n log n)", "O(1)", QuestionDifficulty.Easy, 2m),
            ("Which data structure is used by Breadth-First Search (BFS)?", "Queue", "Stack", "Min-Heap", "Trie", QuestionDifficulty.Easy, 2m),
            ("What is the average time complexity of QuickSort?", "O(n log n)", "O(n^2)", "O(log n)", "O(n)", QuestionDifficulty.Easy, 2m),
            ("Which tree traversal visits Left, Root, Right?", "In-order", "Pre-order", "Post-order", "Level-order", QuestionDifficulty.Easy, 2m),
            ("Which algorithm finds shortest paths from a single source with non-negative weights?", "Dijkstra's algorithm", "Kruskal's algorithm", "Prim's algorithm", "Floyd-Warshall", QuestionDifficulty.Medium, 2m),
            ("What data structure best supports prefix autocomplete queries?", "Trie", "Hash Table", "Circular Buffer", "Disjoint Set", QuestionDifficulty.Medium, 2m),
            ("What is the height of a balanced binary search tree with n nodes?", "O(log n)", "O(n)", "O(sqrt(n))", "O(1)", QuestionDifficulty.Easy, 2m),
            ("Which algorithm detects cycles in an undirected graph efficiently?", "Union-Find (Disjoint Set)", "Binary Search", "Counting Sort", "Kadane's algorithm", QuestionDifficulty.Medium, 3m),
            ("Which sorting algorithm is stable and guarantees O(n log n) worst-case?", "Merge Sort", "Quick Sort", "Heap Sort", "Selection Sort", QuestionDifficulty.Medium, 2m),
            ("What is the amortized time complexity of appending to a dynamic array?", "O(1)", "O(log n)", "O(n)", "O(n log n)", QuestionDifficulty.Medium, 2m),
            ("Which structure gives O(1) access to the minimum element and O(log n) pop?", "Binary Min-Heap", "Sorted Linked List", "Stack", "Adjacency Matrix", QuestionDifficulty.Easy, 2m),
            ("What problem does topological sorting solve?", "Linear ordering of vertices in a DAG", "Minimum spanning tree in weighted graphs", "Maximum bipartite matching", "Shortest path with negative cycles", QuestionDifficulty.Hard, 3m)
        });

        var dbQs = BuildQuestions(subjectDb.Id, examiner2.Id, now, new[]
        {
            ("Which PostgreSQL data type stores UTC-aware timestamps cleanly?", "timestamptz", "timestamp", "varchar", "interval", QuestionDifficulty.Easy, 2m),
            ("What does a partial unique index in PostgreSQL allow?", "Enforcing uniqueness only on rows matching a WHERE predicate", "Indexing only half of each string", "Bypassing primary key checks", "Encrypting table columns", QuestionDifficulty.Hard, 3m),
            ("Which ACID property guarantees committed data survives a crash?", "Durability", "Atomicity", "Consistency", "Isolation", QuestionDifficulty.Easy, 2m),
            ("Which SQL clause filters grouped aggregate rows?", "HAVING", "WHERE", "ORDER BY", "DISTINCT", QuestionDifficulty.Easy, 2m),
            ("What is the purpose of a composite index on (status, deadline_utc)?", "Speeding up queries filtering by status and range-scanning deadline_utc", "Preventing foreign key cascades", "Replacing primary keys", "Auto-vacuuming dead tuples", QuestionDifficulty.Medium, 2m),
            ("Which isolation level prevents dirty reads and non-repeatable reads?", "Repeatable Read", "Read Uncommitted", "Read Committed", "None", QuestionDifficulty.Medium, 2m),
            ("What does B-tree indexing NOT accelerate efficiently?", "Leading-wildcard LIKE '%term' queries", "Equality lookups =", "Range queries >=", "PREFIX LIKE 'term%' queries", QuestionDifficulty.Medium, 2m),
            ("Which normal form eliminates transitive dependencies of non-key attributes?", "Third Normal Form (3NF)", "First Normal Form (1NF)", "Unnormalized Form", "Denormalized Form", QuestionDifficulty.Medium, 2m),
            ("What happens when ExecuteUpdateAsync executes with a WHERE status='InProgress' predicate?", "Only the winning caller gets rowsAffected = 1 atomically", "All callers get rowsAffected = 1", "It locks the entire PostgreSQL server", "It bypasses transactions", QuestionDifficulty.Hard, 3m),
            ("Which PostgreSQL type stores binary-parsed JSON supporting GIN indexes?", "jsonb", "text", "xml", "bytea", QuestionDifficulty.Easy, 2m),
            ("What does ON DELETE RESTRICT do on a foreign key?", "Blocks deleting the parent row while child rows reference it", "Deletes all child rows automatically", "Sets child foreign keys to NULL", "Ignores referential integrity", QuestionDifficulty.Easy, 2m),
            ("Why store enums as strings rather than integers in shared schemas?", "Schema readability and resilience to enum reordering", "Smaller disk size than 1-byte ints", "Faster arithmetic", "Required by HTTP", QuestionDifficulty.Easy, 1m)
        });

        // Give examiner1 4 DB questions too so examiner1 can build DB exams if desired
        var examiner1DbQs = BuildQuestions(subjectDb.Id, examiner1.Id, now, new[]
        {
            ("Which command creates an EF Core migration?", "dotnet ef migrations add", "dotnet ef database drop", "dotnet build", "dotnet restore", QuestionDifficulty.Easy, 2m),
            ("Which SQL constraint ensures no two attempts exist for the same student and exam?", "UNIQUE (exam_id, student_id)", "CHECK (exam_id <> student_id)", "NOT NULL", "DEFAULT", QuestionDifficulty.Easy, 2m)
        });

        db.Questions.AddRange(csharpQs);
        db.Questions.AddRange(dsaQs);
        db.Questions.AddRange(dbQs);
        db.Questions.AddRange(examiner1DbQs);

        // 1. Completed Exam (yesterday) with submitted, auto-submitted, and 1 terminated attempt + logs + results
        var completedStart = now.AddDays(-1).AddHours(-2);
        var completedEnd = now.AddDays(-1);
        var completedExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555501"),
            "C# Fundamentals Midterm",
            "Completed assessment covering C# 12, EF Core, and ASP.NET Core fundamentals.",
            subjectCSharp.Id, examiner1.Id, completedStart, completedEnd,
            TimingMode.FixedWindow, null, 6m, 0.5m, 0m, true, 1, true, true, true, now,
            csharpQs.Take(6).ToList(),
            students.Take(5).ToList());

        // 2. Active Now Exam (FixedWindow, +4h)
        var activeExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555502"),
            "Data Structures Assessment",
            "Live assessment covering trees, graphs, sorting, and complexity analysis.",
            subjectDsa.Id, examiner1.Id, now.AddHours(-1), now.AddHours(4),
            TimingMode.FixedWindow, null, 6m, 0m, 0m, true, 2, true, true, false, now,
            dsaQs.Take(6).ToList(),
            students.Take(6).ToList());

        // 3. Upcoming Exam (starts tomorrow, PerStudentDuration 60m)
        var upcomingExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555503"),
            "Database Systems Final",
            "Per-student timed assessment on PostgreSQL indexing and concurrency.",
            subjectDb.Id, examiner1.Id, now.AddDays(1), now.AddDays(1).AddHours(3),
            TimingMode.PerStudentDuration, 60, 2m, 0m, 0m, true, 2, true, true, false, now,
            examiner1DbQs,
            students.ToList());

        // 4. Short-window demo exam (ends ~10 minutes after seeding for live auto-finalize demo)
        var shortWindowExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555504"),
            "Live Auto-Finalize Demo Exam",
            "Short fixed-window exam ending ~10 minutes after startup to demonstrate server-side auto-submission.",
            subjectCSharp.Id, examiner1.Id, now.AddMinutes(-5), now.AddMinutes(10),
            TimingMode.FixedWindow, null, 4m, 0m, 0m, false, 3, false, true, false, now,
            csharpQs.Skip(6).Take(4).ToList(),
            students.Take(4).ToList());

        // 5. Strict proctored exam (MaxViolations = 1, active now)
        var strictExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555505"),
            "Strict Proctoring Certification",
            "Zero-tolerance exam: any single tab switch, blur, fullscreen exit, or copy/paste terminates immediately.",
            subjectDsa.Id, examiner1.Id, now.AddMinutes(-30), now.AddHours(4),
            TimingMode.FixedWindow, null, 6m, 0m, 0m, true, 1, true, true, false, now,
            dsaQs.Skip(6).Take(5).ToList(),
            students.Take(4).ToList());

        // 6. Lenient proctored exam (MaxViolations = 3, active now)
        var lenientExam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555506"),
            "Lenient Warning Flow Quiz",
            "Proctored exam allowing up to 3 violations with warnings before termination.",
            subjectCSharp.Id, examiner1.Id, now.AddMinutes(-30), now.AddHours(4),
            TimingMode.PerStudentDuration, 45, 4m, 0m, 0m, true, 3, true, true, false, now,
            csharpQs.Take(5).ToList(),
            students.Take(4).ToList());

        // 7. Examiner 2's own exam (demonstrates ownership isolation)
        var examiner2Exam = CreateExam(
            Guid.Parse("55555555-5555-5555-5555-555555555507"),
            "PostgreSQL Architecture Quiz",
            "Owned exclusively by Examiner 2 for ownership isolation verification.",
            subjectDb.Id, examiner2.Id, now.AddMinutes(-30), now.AddHours(4),
            TimingMode.FixedWindow, null, 6m, 0m, 0m, true, 2, true, true, false, now,
            dbQs.Take(5).ToList(),
            students.Skip(6).Take(2).ToList());

        db.Examinations.AddRange(
            completedExam,
            activeExam,
            upcomingExam,
            shortWindowExam,
            strictExam,
            lenientExam,
            examiner2Exam);

        // Seed completed attempts, answers, results, and activity logs for completedExam
        var s1Attempt = new ExamAttempt
        {
            Id = Guid.Parse("66666666-6666-6666-6666-666666666601"),
            ExamId = completedExam.Id,
            StudentId = students[0].Id,
            StartedAtUtc = completedStart.AddMinutes(5),
            DeadlineUtc = completedEnd,
            Status = AttemptStatus.Submitted,
            SubmittedAtUtc = completedStart.AddMinutes(45),
            FinalizedReason = FinalizedReason.Manual,
            ViolationCount = 0
        };

        var s2Attempt = new ExamAttempt
        {
            Id = Guid.Parse("66666666-6666-6666-6666-666666666602"),
            ExamId = completedExam.Id,
            StudentId = students[1].Id,
            StartedAtUtc = completedStart.AddMinutes(10),
            DeadlineUtc = completedEnd,
            Status = AttemptStatus.AutoSubmitted,
            SubmittedAtUtc = completedEnd,
            FinalizedReason = FinalizedReason.ExamEnded,
            ViolationCount = 0
        };

        var s3TerminatedAttempt = new ExamAttempt
        {
            Id = Guid.Parse("66666666-6666-6666-6666-666666666603"),
            ExamId = completedExam.Id,
            StudentId = students[2].Id,
            StartedAtUtc = completedStart.AddMinutes(8),
            DeadlineUtc = completedEnd,
            Status = AttemptStatus.Terminated,
            SubmittedAtUtc = completedStart.AddMinutes(14),
            FinalizedReason = FinalizedReason.ViolationLimit,
            ViolationCount = 1,
            TerminationReason = "Tab switched (violation 1 of 1)"
        };

        db.ExamAttempts.AddRange(s1Attempt, s2Attempt, s3TerminatedAttempt);

        var completedExamQs = csharpQs.Take(6).ToList();
        decimal completedTotal = completedExamQs.Sum(q => q.Marks);

        db.ExamResults.AddRange(
            new ExamResult
            {
                Id = Guid.NewGuid(),
                AttemptId = s1Attempt.Id,
                ExamId = completedExam.Id,
                StudentId = students[0].Id,
                TotalMarks = completedTotal,
                MarksObtained = completedTotal,
                Percentage = 100.00m,
                IsPassed = true,
                CorrectCount = 6,
                WrongCount = 0,
                UnansweredCount = 0,
                IsTerminated = false,
                EvaluatedAtUtc = completedStart.AddMinutes(45)
            },
            new ExamResult
            {
                Id = Guid.NewGuid(),
                AttemptId = s2Attempt.Id,
                ExamId = completedExam.Id,
                StudentId = students[1].Id,
                TotalMarks = completedTotal,
                MarksObtained = 7.50m,
                Percentage = Math.Round(7.50m / completedTotal * 100m, 2),
                IsPassed = true,
                CorrectCount = 4,
                WrongCount = 1,
                UnansweredCount = 1,
                IsTerminated = false,
                EvaluatedAtUtc = completedEnd
            },
            new ExamResult
            {
                Id = Guid.NewGuid(),
                AttemptId = s3TerminatedAttempt.Id,
                ExamId = completedExam.Id,
                StudentId = students[2].Id,
                TotalMarks = completedTotal,
                MarksObtained = 6.00m,
                Percentage = Math.Round(6.00m / completedTotal * 100m, 2),
                IsPassed = false, // Terminated attempts always fail regardless of marks
                CorrectCount = 3,
                WrongCount = 0,
                UnansweredCount = 3,
                IsTerminated = true,
                EvaluatedAtUtc = completedStart.AddMinutes(14)
            });

        db.ExamActivityLogs.AddRange(
            new ExamActivityLog
            {
                AttemptId = s3TerminatedAttempt.Id,
                ExamId = completedExam.Id,
                StudentId = students[2].Id,
                EventType = ActivityEventType.PageReload,
                CountedAsViolation = false,
                TriggeredTermination = false,
                OccurredAtUtc = completedStart.AddMinutes(10),
                WarningMessage = "Page reload recorded.",
                WarningShown = false
            },
            new ExamActivityLog
            {
                AttemptId = s3TerminatedAttempt.Id,
                ExamId = completedExam.Id,
                StudentId = students[2].Id,
                EventType = ActivityEventType.TabSwitch,
                CountedAsViolation = true,
                TriggeredTermination = true,
                OccurredAtUtc = completedStart.AddMinutes(14),
                WarningMessage = "Tab switched (violation 1 of 1)",
                WarningShown = true,
                Metadata = "{\"source\":\"visibilitychange\"}"
            });

        await db.SaveChangesAsync(ct);
    }

    private static List<Question> BuildQuestions(
        Guid subjectId,
        Guid createdById,
        DateTime now,
        (string Text, string Opt1Correct, string Opt2, string Opt3, string Opt4, QuestionDifficulty Diff, decimal Marks)[] specs)
    {
        var list = new List<Question>();
        foreach (var s in specs)
        {
            list.Add(new Question
            {
                Id = Guid.NewGuid(),
                SubjectId = subjectId,
                Text = s.Text,
                Difficulty = s.Diff,
                Marks = s.Marks,
                Explanation = $"The correct answer is: {s.Opt1Correct}.",
                IsActive = true,
                CreatedById = createdById,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                Options = new List<QuestionOption>
                {
                    new() { Id = Guid.NewGuid(), Text = s.Opt1Correct, IsCorrect = true, DisplayOrder = 1 },
                    new() { Id = Guid.NewGuid(), Text = s.Opt2, IsCorrect = false, DisplayOrder = 2 },
                    new() { Id = Guid.NewGuid(), Text = s.Opt3, IsCorrect = false, DisplayOrder = 3 },
                    new() { Id = Guid.NewGuid(), Text = s.Opt4, IsCorrect = false, DisplayOrder = 4 }
                }
            });
        }
        return list;
    }

    private static Examination CreateExam(
        Guid id,
        string title,
        string description,
        Guid subjectId,
        Guid createdById,
        DateTime startUtc,
        DateTime endUtc,
        TimingMode timingMode,
        int? durationMinutes,
        decimal passingMarks,
        decimal negativeMark,
        decimal unansweredMarks,
        bool enforceProctoring,
        int maxViolations,
        bool requireFullscreen,
        bool isPublished,
        bool isResultPublished,
        DateTime now,
        List<Question> questions,
        List<User> assignedStudents)
    {
        var totalMarks = questions.Sum(q => q.Marks);
        var exam = new Examination
        {
            Id = id,
            Title = title,
            Description = description,
            Instructions = "Read each question carefully. Only one option is correct. Your answers are auto-saved as you progress.",
            SubjectId = subjectId,
            CreatedById = createdById,
            TotalMarks = totalMarks,
            PassingMarks = Math.Min(passingMarks, totalMarks),
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = timingMode,
            DurationMinutes = durationMinutes,
            NegativeMarkPerWrong = negativeMark,
            UnansweredMarks = unansweredMarks,
            EnforceProctoring = enforceProctoring,
            MaxViolations = maxViolations,
            RequireFullscreen = requireFullscreen,
            IsPublished = isPublished,
            IsResultPublished = isResultPublished,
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

        foreach (var student in assignedStudents)
        {
            exam.ExamAssignments.Add(new ExamAssignment
            {
                Id = Guid.NewGuid(),
                ExamId = exam.Id,
                StudentId = student.Id,
                AssignedAtUtc = now
            });
        }

        return exam;
    }
}
