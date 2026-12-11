-- BƯỚC 4: 10 lớp sinh hoạt (khoá 2024) và 200 sinh viên giả định (20 SV/lớp). Chạy sau bước 1.
-- Họ tên, ngày sinh, email (@sv.vku-demo.edu.vn), số điện thoại đều là dữ liệu bịa.
BEGIN;

INSERT INTO student_classes (major_id, class_code, class_name, intake_year)
SELECT m.id, c.class_code, 'Lớp ' || c.class_code, 2024
FROM (VALUES
 ('24IT1','7480201'),('24IT2','7480201'),('24ITB1','7480201B'),('24AI1','7480107'),
 ('24CS1','7480202'),('24CE1','7480108'),('24BA1','7340101'),('24MK1','7340115'),
 ('24FT1','7340205'),('24CM1','7320106')
) AS c(class_code, major_code)
JOIN majors m ON m.major_code = c.major_code
ON CONFLICT (class_code) DO NOTHING;

INSERT INTO students (student_code, full_name, date_of_birth, gender, student_class_id, email, phone, status)
SELECT sc.class_code || lpad(n::text, 3, '0'),
       ho[1 + (n * 3 + cn * 5) % 14] || ' ' ||
       CASE WHEN fem THEN dem_f[1 + (n * 7 + cn) % 10] ELSE dem_m[1 + (n * 7 + cn) % 10] END || ' ' ||
       CASE WHEN fem THEN ten_f[1 + (n + cn) % 20] ELSE ten_m[1 + (n + cn) % 20] END,
       date '2006-01-01' + ((cn * 37 + n * 53) % 365)::int,
       CASE WHEN fem THEN 'FEMALE' ELSE 'MALE' END,
       sc.id,
       lower(sc.class_code || lpad(n::text, 3, '0')) || '@sv.vku-demo.edu.vn',
       '09' || lpad(((cn * 100003 + n * 7919) % 100000000)::text, 8, '0'),
       'ACTIVE'
FROM (SELECT id, class_code, row_number() OVER (ORDER BY class_code) AS cn
      FROM student_classes WHERE intake_year = 2024 AND class_code IN
      ('24IT1','24IT2','24ITB1','24AI1','24CS1','24CE1','24BA1','24MK1','24FT1','24CM1')) sc
CROSS JOIN generate_series(1, 20) AS n
CROSS JOIN LATERAL (SELECT (n + sc.cn) % 5 < 2 AS fem) f
CROSS JOIN (SELECT
  ARRAY['Nguyễn','Trần','Lê','Phạm','Huỳnh','Võ','Phan','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương','Lý'] AS ho,
  ARRAY['Văn','Đức','Minh','Quang','Hữu','Anh','Gia','Thanh','Quốc','Công'] AS dem_m,
  ARRAY['Thị','Ngọc','Thùy','Khánh','Phương','Mai','Bảo','Hồng','Kim','Diệu'] AS dem_f,
  ARRAY['Hùng','Dũng','Khoa','Long','Nam','Phúc','Tài','Thịnh','Vinh','Huy','Bình','Khang','Đạt','Tuấn','Hiếu','Nhân','Trung','Sơn','Kiên','Lộc'] AS ten_m,
  ARRAY['Anh','Chi','Dung','Hà','Hạnh','Hương','Lan','Linh','My','Ngân','Nhi','Oanh','Thảo','Trang','Trinh','Vy','Yến','Quyên','Uyên','Hiền'] AS ten_f
) names
ON CONFLICT (student_code) DO NOTHING;

COMMIT;

SELECT sc.class_code, m.name AS nganh, count(s.*) AS so_sinh_vien
FROM student_classes sc JOIN majors m ON m.id = sc.major_id
LEFT JOIN students s ON s.student_class_id = sc.id
GROUP BY sc.class_code, m.name ORDER BY 1;
