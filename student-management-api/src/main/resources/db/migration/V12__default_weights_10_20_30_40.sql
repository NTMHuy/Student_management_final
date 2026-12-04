-- Trọng số chuẩn: chuyên cần 10, quá trình 20, giữa kỳ 30, cuối kỳ 40.
-- Chỉ đổi các lớp học phần chưa kết thúc/huỷ; lớp đã COMPLETED/CANCELLED giữ nguyên để không đổi điểm lịch sử.
UPDATE course_sections
SET attendance_weight = 10, process_weight = 20, midterm_weight = 30, final_weight = 40
WHERE status NOT IN ('COMPLETED', 'CANCELLED');

UPDATE university_grade_results r
SET total_score = NULL, attendance_weight_snapshot = 10, process_weight_snapshot = 20,
    midterm_weight_snapshot = 30, final_weight_snapshot = 40
FROM enrollments e
JOIN course_sections cs ON cs.id = e.course_section_id
WHERE e.id = r.enrollment_id AND cs.status NOT IN ('COMPLETED', 'CANCELLED');
-- total_score được xoá để tính lại theo trọng số mới (GradeCalculator chạy khi mở bảng điểm hoặc khi nhập điểm/điểm danh).
