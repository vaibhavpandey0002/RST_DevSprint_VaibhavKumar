# ExamSphere Entity-Relationship Diagram

All tables use PostgreSQL `snake_case` naming, `uuid` primary keys (except `exam_activity_logs.id` which is `bigint` identity), `timestamptz` UTC timestamps, and string-serialized enums.

```mermaid
erDiagram
    users {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz created_at_utc
        timestamptz updated_at_utc
        timestamptz last_login_at_utc
    }

    subjects {
        uuid id PK
        varchar name UK
        varchar code UK
        varchar description
        boolean is_active
        uuid created_by_id FK
        timestamptz created_at_utc
    }

    questions {
        uuid id PK
        uuid subject_id FK
        varchar text
        varchar difficulty
        numeric marks
        varchar explanation
        boolean is_active
        uuid created_by_id FK
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    question_options {
        uuid id PK
        uuid question_id FK
        varchar text
        boolean is_correct
        int display_order
    }

    examinations {
        uuid id PK
        varchar title
        varchar description
        varchar instructions
        uuid subject_id FK
        uuid created_by_id FK
        numeric total_marks
        numeric passing_marks
        timestamptz start_time_utc
        timestamptz end_time_utc
        varchar timing_mode
        int duration_minutes
        numeric negative_mark_per_wrong
        numeric unanswered_marks
        boolean enforce_proctoring
        int max_violations
        boolean require_fullscreen
        boolean is_published
        boolean is_result_published
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    exam_questions {
        uuid exam_id PK,FK
        uuid question_id PK,FK
        int display_order
        numeric marks_override
    }

    exam_assignments {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK
        timestamptz assigned_at_utc
    }

    exam_attempts {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK
        timestamptz started_at_utc
        timestamptz deadline_utc
        varchar status
        timestamptz submitted_at_utc
        varchar finalized_reason
        int violation_count
        varchar termination_reason
        timestamptz last_heartbeat_at_utc
    }

    student_answers {
        uuid id PK
        uuid attempt_id FK
        uuid question_id FK
        uuid selected_option_id FK
        timestamptz answered_at_utc
        timestamptz updated_at_utc
    }

    exam_results {
        uuid id PK
        uuid attempt_id FK,UK
        uuid exam_id FK
        uuid student_id FK
        numeric total_marks
        numeric marks_obtained
        numeric percentage
        boolean is_passed
        int correct_count
        int wrong_count
        int unanswered_count
        boolean is_terminated
        timestamptz evaluated_at_utc
    }

    exam_activity_logs {
        bigint id PK
        uuid attempt_id FK
        uuid exam_id FK
        uuid student_id FK
        varchar event_type
        boolean counted_as_violation
        boolean triggered_termination
        timestamptz occurred_at_utc
        timestamptz client_timestamp_utc
        varchar warning_message
        boolean warning_shown
        jsonb metadata
    }

    users ||--o{ subjects : creates
    users ||--o{ questions : authors
    users ||--o{ examinations : creates
    users ||--o{ exam_assignments : assigned
    users ||--o{ exam_attempts : takes
    users ||--o{ exam_results : receives
    users ||--o{ exam_activity_logs : triggers

    subjects ||--o{ questions : categorizes
    subjects ||--o{ examinations : covers

    questions ||--|{ question_options : has
    questions ||--o{ exam_questions : included_in
    questions ||--o{ student_answers : answered_by

    examinations ||--o{ exam_questions : contains
    examinations ||--o{ exam_assignments : targets
    examinations ||--o{ exam_attempts : tracks
    examinations ||--o{ exam_results : produces
    examinations ||--o{ exam_activity_logs : records

    exam_attempts ||--o{ student_answers : stores
    exam_attempts ||--o| exam_results : evaluates_to
    exam_attempts ||--o{ exam_activity_logs : logs
    question_options ||--o{ student_answers : chosen_in
```
