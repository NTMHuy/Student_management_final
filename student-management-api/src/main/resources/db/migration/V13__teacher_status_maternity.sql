-- Thêm trạng thái giảng viên "Nghỉ thai sản" (MATERNITY). Chỉ giảng viên ACTIVE mới được phân công/làm trưởng khoa.
ALTER TABLE teachers DROP CONSTRAINT teachers_status_check;
ALTER TABLE teachers ADD CONSTRAINT teachers_status_check
    CHECK (status IN ('ACTIVE', 'LEAVE', 'MATERNITY', 'TRANSFERRED'));
