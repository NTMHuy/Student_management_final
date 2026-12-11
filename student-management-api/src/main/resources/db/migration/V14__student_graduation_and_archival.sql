-- Add explicit graduation and archival states for university student records.
-- Existing student statuses are preserved; archival never deletes academic history.
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_status_check;
ALTER TABLE students
    ADD CONSTRAINT students_status_check
    CHECK (status IN ('ACTIVE', 'SUSPENDED', 'TRANSFERRED', 'GRADUATED', 'ARCHIVED'));

CREATE INDEX IF NOT EXISTS idx_students_student_class_status
    ON students (student_class_id, status);
