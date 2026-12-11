-- BƯỚC 2: 26 giảng viên giả định (mỗi tổ 2 người), gán trưởng khoa và trưởng tổ. Chạy sau bước 1.
-- Họ tên, ngày sinh, email (@vku-demo.edu.vn) đều là dữ liệu bịa để thử nghiệm.
BEGIN;

INSERT INTO teachers (teacher_code, full_name, gender, date_of_birth, email, phone,
                      department, department_id, group_id, degree, title_role, status)
SELECT t.code, t.full_name, t.gender, t.dob::date,
       'gv' || lower(substr(t.code, 3)) || '@vku-demo.edu.vn',
       '0905' || lpad(substr(t.code, 3), 6, '0'),
       d.name, d.id, g.id, t.degree, t.title_role, 'ACTIVE'
FROM (VALUES
 ('GV001','Nguyễn Văn Hoàng','MALE','1980-03-12','KHMT-CNPM','Tiến sĩ','Giảng viên chính'),
 ('GV002','Trần Thị Mai Anh','FEMALE','1988-07-21','KHMT-CNPM','Thạc sĩ','Giảng viên'),
 ('GV003','Lê Quang Minh','MALE','1985-11-02','KHMT-HTTT','Tiến sĩ','Giảng viên'),
 ('GV004','Phạm Thị Thu Hà','FEMALE','1990-01-30','KHMT-HTTT','Thạc sĩ','Giảng viên'),
 ('GV005','Võ Đức Thịnh','MALE','1983-05-17','KHMT-AI','Tiến sĩ','Giảng viên chính'),
 ('GV006','Đặng Ngọc Linh','FEMALE','1991-09-09','KHMT-AI','Thạc sĩ','Giảng viên'),
 ('GV007','Bùi Hữu Phúc','MALE','1986-12-25','KHMT-ATTT','Thạc sĩ','Giảng viên'),
 ('GV008','Hồ Thị Phương Thảo','FEMALE','1989-04-14','KHMT-ATTT','Thạc sĩ','Giảng viên'),
 ('GV009','Ngô Quốc Khánh','MALE','1979-08-08','KTMT-NHUNG','Tiến sĩ','Giảng viên chính'),
 ('GV010','Dương Thị Kim Chi','FEMALE','1987-02-19','KTMT-NHUNG','Thạc sĩ','Giảng viên'),
 ('GV011','Lý Gia Bảo','MALE','1984-06-06','KTMT-DT','Tiến sĩ','Giảng viên'),
 ('GV012','Phan Thị Hồng Nhung','FEMALE','1992-10-10','KTMT-DT','Thạc sĩ','Giảng viên'),
 ('GV013','Nguyễn Công Danh','MALE','1982-03-03','KTMT-KTMT','Thạc sĩ','Giảng viên'),
 ('GV014','Trần Khánh Vy','FEMALE','1993-12-01','KTMT-KTMT','Thạc sĩ','Giảng viên'),
 ('GV015','Lê Minh Tuấn','MALE','1981-09-23','KTS-QTKD','Tiến sĩ','Giảng viên chính'),
 ('GV016','Phạm Ngọc Diệu','FEMALE','1988-05-05','KTS-QTKD','Thạc sĩ','Giảng viên'),
 ('GV017','Huỳnh Thanh Sơn','MALE','1985-01-15','KTS-MKT','Thạc sĩ','Giảng viên'),
 ('GV018','Võ Thị Bảo Trâm','FEMALE','1990-07-07','KTS-MKT','Thạc sĩ','Giảng viên'),
 ('GV019','Đỗ Anh Kiệt','MALE','1986-11-11','KTS-TCTM','Tiến sĩ','Giảng viên'),
 ('GV020','Bùi Thị Yến Nhi','FEMALE','1991-03-28','KTS-TCTM','Thạc sĩ','Giảng viên'),
 ('GV021','Nguyễn Hữu Tài','MALE','1978-10-20','TCB-TOAN','Tiến sĩ','Giảng viên chính'),
 ('GV022','Trần Thị Hạnh','FEMALE','1987-08-18','TCB-TOAN','Thạc sĩ','Giảng viên'),
 ('GV023','Lê Thị Oanh','FEMALE','1984-04-04','TCB-NN','Thạc sĩ','Giảng viên'),
 ('GV024','Phạm Văn Lộc','MALE','1989-12-12','TCB-NN','Thạc sĩ','Giảng viên'),
 ('GV025','Hồ Thị Thanh Tâm','FEMALE','1983-06-30','TCB-LLCT','Tiến sĩ','Giảng viên'),
 ('GV026','Ngô Văn Trung','MALE','1986-02-02','TCB-LLCT','Thạc sĩ','Giảng viên')
) AS t(code, full_name, gender, dob, group_code, degree, title_role)
JOIN department_groups g ON g.group_code = t.group_code
JOIN departments d ON d.id = g.department_id
ON CONFLICT (teacher_code) DO NOTHING;

-- Trưởng khoa (mỗi khoa một người, là giảng viên của chính khoa đó)
UPDATE departments d SET head_teacher_id = t.id
FROM (VALUES ('KHMT','GV001'),('KTMT','GV009'),('KTS','GV015'),('TCB','GV021')) AS h(dept_code, teacher_code)
JOIN teachers t ON t.teacher_code = h.teacher_code
WHERE d.department_code = h.dept_code;

-- Trưởng tổ bộ môn (người đầu tiên của mỗi tổ)
UPDATE department_groups g SET head_teacher_id = t.id
FROM (SELECT DISTINCT ON (group_id) group_id, id FROM teachers ORDER BY group_id, teacher_code) t
WHERE g.id = t.group_id;

COMMIT;

SELECT g.group_code, count(t.*) AS so_giang_vien, max(h.teacher_code) AS truong_to
FROM department_groups g
LEFT JOIN teachers t ON t.group_id = g.id
LEFT JOIN teachers h ON h.id = g.head_teacher_id
GROUP BY g.group_code ORDER BY 1;
