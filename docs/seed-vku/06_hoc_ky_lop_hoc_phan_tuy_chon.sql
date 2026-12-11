-- BƯỚC 6 (TUỲ CHỌN): học kỳ 2026-2027 HK1, 6 lớp học phần (trọng số 10/20/30/40), phân công giảng viên,
-- 15 buổi học hằng tuần từ 14/09/2026 (buổi đã qua = COMPLETED, buổi sau hôm nay = SCHEDULED) và đăng ký sinh viên.
-- Dùng để thử điểm danh / nhập điểm ngay. Chạy sau bước 2, 3, 4.
BEGIN;

INSERT INTO semesters (academic_year, term_number, name, start_date, end_date, status)
VALUES ('2026-2027', 1, 'Học kỳ 1 năm học 2026-2027', DATE '2026-09-07', DATE '2027-01-17', 'IN_PROGRESS')
ON CONFLICT (academic_year, term_number) DO NOTHING;

INSERT INTO course_sections (subject_id, semester_id, section_code, section_name, capacity,
                             attendance_weight, process_weight, midterm_weight, final_weight, status)
SELECT sub.id, sem.id, x.section_code, sub.name || ' - ' || x.class_code, 40, 10, 20, 30, 40, 'IN_PROGRESS'
FROM (VALUES
 ('LHP01','CNPM01','24IT1'),('LHP02','HTTT01','24IT1'),('LHP03','AI02','24AI1'),
 ('LHP04','TOAN02','24IT1'),('LHP05','MKT01','24MK1'),('LHP06','NHUNG01','24CE1')
) AS x(section_code, subject_code, class_code)
JOIN subjects sub ON sub.subject_code = x.subject_code
JOIN semesters sem ON sem.academic_year = '2026-2027' AND sem.term_number = 1
ON CONFLICT (semester_id, section_code) DO NOTHING;

INSERT INTO teaching_assignments (teacher_id, course_section_id)
SELECT t.id, cs.id
FROM (VALUES ('LHP01','GV001'),('LHP02','GV003'),('LHP03','GV005'),
             ('LHP04','GV022'),('LHP05','GV017'),('LHP06','GV009')) AS a(section_code, teacher_code)
JOIN semesters sem ON sem.academic_year = '2026-2027' AND sem.term_number = 1
JOIN course_sections cs ON cs.semester_id = sem.id AND cs.section_code = a.section_code
JOIN teachers t ON t.teacher_code = a.teacher_code
ON CONFLICT (teacher_id, course_section_id) DO NOTHING;

INSERT INTO course_sessions (course_section_id, session_date, start_time, end_time, room, status)
SELECT cs.id, DATE '2026-09-14' + 7 * k,
       TIME '07:30', TIME '09:30', 'A' || (100 + right(cs.section_code, 1)::int),
       CASE WHEN DATE '2026-09-14' + 7 * k < CURRENT_DATE THEN 'COMPLETED' ELSE 'SCHEDULED' END
FROM course_sections cs
JOIN semesters sem ON sem.id = cs.semester_id AND sem.academic_year = '2026-2027' AND sem.term_number = 1
CROSS JOIN generate_series(0, 14) AS k
WHERE cs.section_code IN ('LHP01','LHP02','LHP03','LHP04','LHP05','LHP06')
  AND NOT EXISTS (SELECT 1 FROM course_sessions x WHERE x.course_section_id = cs.id);

INSERT INTO enrollments (student_id, course_section_id, status)
SELECT s.id, cs.id, 'ACTIVE'
FROM (VALUES ('LHP01','24IT1'),('LHP02','24IT1'),('LHP03','24AI1'),
             ('LHP04','24IT1'),('LHP05','24MK1'),('LHP06','24CE1')) AS x(section_code, class_code)
JOIN semesters sem ON sem.academic_year = '2026-2027' AND sem.term_number = 1
JOIN course_sections cs ON cs.semester_id = sem.id AND cs.section_code = x.section_code
JOIN student_classes sc ON sc.class_code = x.class_code
JOIN students s ON s.student_class_id = sc.id
ON CONFLICT (student_id, course_section_id) DO NOTHING;

COMMIT;

SELECT cs.section_code, count(DISTINCT e.id) AS so_sv, count(DISTINCT se.id) AS so_buoi, max(t.teacher_code) AS giang_vien
FROM course_sections cs
LEFT JOIN enrollments e ON e.course_section_id = cs.id
LEFT JOIN course_sessions se ON se.course_section_id = cs.id
LEFT JOIN teaching_assignments ta ON ta.course_section_id = cs.id
LEFT JOIN teachers t ON t.id = ta.teacher_id
GROUP BY cs.section_code ORDER BY 1;
