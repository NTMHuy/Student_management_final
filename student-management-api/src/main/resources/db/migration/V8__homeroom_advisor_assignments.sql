-- V8: Keep academic class-advisor assignments separate from course teaching assignments.
-- One active advisor is responsible for each administrative student class.
CREATE TABLE homeroom_assignments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    teacher_id BIGINT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
    student_class_id BIGINT NOT NULL REFERENCES student_classes(id) ON DELETE RESTRICT,
    status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'ENDED')),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at TIMESTAMPTZ,
    assigned_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    note TEXT,
    CONSTRAINT ck_homeroom_assignment_dates CHECK (
        (status = 'ACTIVE' AND ended_at IS NULL)
        OR (status = 'ENDED' AND ended_at IS NOT NULL)
    )
);
CREATE UNIQUE INDEX uq_homeroom_active_class
    ON homeroom_assignments(student_class_id) WHERE status = 'ACTIVE';
CREATE UNIQUE INDEX uq_homeroom_active_teacher_class
    ON homeroom_assignments(teacher_id, student_class_id) WHERE status = 'ACTIVE';
CREATE INDEX idx_homeroom_assignments_teacher_status
    ON homeroom_assignments(teacher_id, status);
