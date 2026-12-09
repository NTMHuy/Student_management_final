-- Gộp "Nghỉ thai sản" (MATERNITY) vào "Nghỉ công tác" (LEAVE).
UPDATE teachers SET status = 'LEAVE' WHERE status = 'MATERNITY';

ALTER TABLE teachers DROP CONSTRAINT teachers_status_check;
ALTER TABLE teachers ADD CONSTRAINT teachers_status_check
    CHECK (status IN ('ACTIVE', 'LEAVE', 'TRANSFERRED'));
