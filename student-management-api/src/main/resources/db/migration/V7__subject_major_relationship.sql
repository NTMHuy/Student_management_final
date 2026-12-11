-- V7: A university subject is owned by one faculty and can be included
-- in one or more major curricula. Existing subjects are left unmapped;
-- administrators must assign their applicable majors through the UI.
CREATE TABLE subject_majors (
    subject_id BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    major_id BIGINT NOT NULL REFERENCES majors(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT pk_subject_majors PRIMARY KEY (subject_id, major_id)
);
CREATE INDEX idx_subject_majors_major ON subject_majors(major_id);
