-- V9: Lecturer ↔ faculty rules.
-- 1) Link legacy free-text teachers.department to departments.id where the name matches.
-- 2) Add the faculty head (trưởng khoa) to departments.
-- Additive only: no legacy column is dropped or rewritten.

UPDATE teachers t
SET department_id = d.id
FROM departments d
WHERE t.department_id IS NULL
  AND LOWER(BTRIM(t.department)) = LOWER(BTRIM(d.name));

ALTER TABLE departments
    ADD COLUMN head_teacher_id BIGINT REFERENCES teachers(id) ON DELETE SET NULL;

-- A lecturer can head at most one faculty.
CREATE UNIQUE INDEX uq_departments_head_teacher
    ON departments(head_teacher_id) WHERE head_teacher_id IS NOT NULL;
