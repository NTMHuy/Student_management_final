-- V10: (1) Subject groups (tổ bộ môn) inside a faculty; (2) attendance score in the final grade.
-- Additive: legacy columns and earlier migrations are untouched.

-- ---------------------------------------------------------------------------
-- 1) Department groups (tổ bộ môn)
-- ---------------------------------------------------------------------------
CREATE TABLE department_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    department_id BIGINT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    group_code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    head_teacher_id BIGINT REFERENCES teachers(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_department_groups_name UNIQUE (department_id, name)
);
CREATE INDEX idx_department_groups_department ON department_groups(department_id);
-- A lecturer can head at most one group.
CREATE UNIQUE INDEX uq_department_groups_head
    ON department_groups(head_teacher_id) WHERE head_teacher_id IS NOT NULL;

-- A lecturer belongs to at most one group; a subject is owned by at most one group.
-- The group's faculty must equal the lecturer's / subject's faculty (enforced in the service layer).
ALTER TABLE teachers ADD COLUMN group_id BIGINT REFERENCES department_groups(id) ON DELETE SET NULL;
ALTER TABLE subjects ADD COLUMN group_id BIGINT REFERENCES department_groups(id) ON DELETE SET NULL;
CREATE INDEX idx_teachers_group ON teachers(group_id);
CREATE INDEX idx_subjects_group ON subjects(group_id);

-- ---------------------------------------------------------------------------
-- 2) Attendance score (điểm chuyên cần) and exam ban (cấm thi)
-- ---------------------------------------------------------------------------
ALTER TABLE course_sections ADD COLUMN attendance_weight NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE course_sections DROP CONSTRAINT ck_course_section_weights;
ALTER TABLE course_sections ADD CONSTRAINT ck_course_section_weights CHECK (
    process_weight >= 0 AND midterm_weight >= 0 AND final_weight >= 0 AND attendance_weight >= 0
    AND process_weight + midterm_weight + final_weight + attendance_weight = 100
);

ALTER TABLE university_grade_results
    ADD COLUMN attendance_weight_snapshot NUMERIC(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN attendance_score NUMERIC(4,2),
    ADD COLUMN exam_banned BOOLEAN NOT NULL DEFAULT FALSE,
    -- NULL = automatic; TRUE = lecturer forces a ban; FALSE = lecturer allows the exam.
    ADD COLUMN exam_ban_override BOOLEAN,
    ADD COLUMN exam_ban_override_note TEXT,
    ADD COLUMN exam_ban_override_by BIGINT REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE university_grade_results DROP CONSTRAINT ck_university_grade_result_weights;
ALTER TABLE university_grade_results ADD CONSTRAINT ck_university_grade_result_weights CHECK (
    process_weight_snapshot >= 0 AND midterm_weight_snapshot >= 0
    AND final_weight_snapshot >= 0 AND attendance_weight_snapshot >= 0
    AND process_weight_snapshot + midterm_weight_snapshot + final_weight_snapshot
        + attendance_weight_snapshot = 100
);
ALTER TABLE university_grade_results DROP CONSTRAINT ck_university_grade_result_scores;
ALTER TABLE university_grade_results ADD CONSTRAINT ck_university_grade_result_scores CHECK (
    (process_average IS NULL OR process_average BETWEEN 0 AND 10)
    AND (midterm_score IS NULL OR midterm_score BETWEEN 0 AND 10)
    AND (final_score IS NULL OR final_score BETWEEN 0 AND 10)
    AND (attendance_score IS NULL OR attendance_score BETWEEN 0 AND 10)
    AND (total_score IS NULL OR total_score BETWEEN 0 AND 10)
);
ALTER TABLE university_grade_results ADD CONSTRAINT ck_exam_ban_override_note CHECK (
    exam_ban_override IS NULL OR (exam_ban_override_note IS NOT NULL AND BTRIM(exam_ban_override_note) <> '')
);
