-- BƯỚC 5: Phân công giảng viên cố vấn cho 10 lớp (cùng khoa với ngành của lớp). Chạy sau bước 2 và 4.
BEGIN;

INSERT INTO homeroom_assignments (teacher_id, student_class_id, status, note)
SELECT t.id, sc.id, 'ACTIVE', 'Dữ liệu minh hoạ'
FROM (VALUES
 ('24IT1','GV002'),('24IT2','GV004'),('24ITB1','GV003'),('24AI1','GV006'),('24CS1','GV008'),
 ('24CE1','GV010'),('24BA1','GV016'),('24MK1','GV018'),('24FT1','GV020'),('24CM1','GV017')
) AS a(class_code, teacher_code)
JOIN student_classes sc ON sc.class_code = a.class_code
JOIN teachers t ON t.teacher_code = a.teacher_code
WHERE NOT EXISTS (SELECT 1 FROM homeroom_assignments h
                  WHERE h.student_class_id = sc.id AND h.status = 'ACTIVE');

COMMIT;

SELECT sc.class_code, t.teacher_code, t.full_name AS co_van
FROM homeroom_assignments h
JOIN student_classes sc ON sc.id = h.student_class_id
JOIN teachers t ON t.id = h.teacher_id
WHERE h.status = 'ACTIVE' ORDER BY 1;
