-- BƯỚC 1: Khoa, tổ bộ môn, ngành (chạy trước tiên). Chạy lại nhiều lần vẫn an toàn.
-- Nguồn: https://daotao.vku.udn.vn/ (3 khoa + Tổ cơ bản, 11 ngành với mã ngành thật).
-- GIẢ ĐỊNH: trang không nêu ngành thuộc khoa nào; việc gán ngành -> khoa và các tổ bộ môn bên dưới là dữ liệu minh hoạ.
BEGIN;

INSERT INTO departments (department_code, name, description) VALUES
 ('KHMT', 'Khoa Khoa học máy tính', 'Dữ liệu minh hoạ theo VKU'),
 ('KTMT', 'Khoa Kỹ thuật máy tính và Điện tử', 'Dữ liệu minh hoạ theo VKU'),
 ('KTS',  'Khoa Kinh tế số và Thương mại điện tử', 'Dữ liệu minh hoạ theo VKU'),
 ('TCB',  'Tổ Cơ bản', 'Các môn đại cương, ngoại ngữ, lý luận chính trị')
ON CONFLICT (department_code) DO NOTHING;

INSERT INTO department_groups (department_id, group_code, name)
SELECT d.id, g.group_code, g.name
FROM (VALUES
 ('KHMT','KHMT-CNPM','Tổ Công nghệ phần mềm'),
 ('KHMT','KHMT-HTTT','Tổ Hệ thống thông tin và Dữ liệu'),
 ('KHMT','KHMT-AI','Tổ Trí tuệ nhân tạo'),
 ('KHMT','KHMT-ATTT','Tổ An toàn thông tin và Mạng máy tính'),
 ('KTMT','KTMT-NHUNG','Tổ Hệ thống nhúng và IoT'),
 ('KTMT','KTMT-DT','Tổ Điện tử và Vi mạch'),
 ('KTMT','KTMT-KTMT','Tổ Kiến trúc và Hệ thống máy tính'),
 ('KTS','KTS-QTKD','Tổ Quản trị kinh doanh'),
 ('KTS','KTS-MKT','Tổ Marketing và Truyền thông'),
 ('KTS','KTS-TCTM','Tổ Công nghệ tài chính và Thương mại điện tử'),
 ('TCB','TCB-TOAN','Tổ Toán - Tin cơ sở'),
 ('TCB','TCB-NN','Tổ Ngoại ngữ'),
 ('TCB','TCB-LLCT','Tổ Lý luận chính trị và Pháp luật')
) AS g(dept_code, group_code, name)
JOIN departments d ON d.department_code = g.dept_code
ON CONFLICT (group_code) DO NOTHING;

INSERT INTO majors (department_id, major_code, name)
SELECT d.id, m.major_code, m.name
FROM (VALUES
 ('KHMT','7480201','Công nghệ thông tin (kỹ sư)'),
 ('KHMT','7480201B','Công nghệ thông tin (cử nhân)'),
 ('KHMT','7480201DT','Công nghệ thông tin (cử nhân - hợp tác doanh nghiệp)'),
 ('KHMT','7480107','Trí tuệ nhân tạo'),
 ('KHMT','7480202','An toàn thông tin (kỹ sư)'),
 ('KTMT','7480108','Công nghệ kỹ thuật máy tính (kỹ sư)'),
 ('KTMT','7480108B','Công nghệ kỹ thuật máy tính (cử nhân)'),
 ('KTS','7340101','Quản trị kinh doanh'),
 ('KTS','7340115','Marketing'),
 ('KTS','7340205','Công nghệ tài chính'),
 ('KTS','7320106','Công nghệ truyền thông')
) AS m(dept_code, major_code, name)
JOIN departments d ON d.department_code = m.dept_code
ON CONFLICT (major_code) DO NOTHING;

COMMIT;

SELECT d.department_code, count(DISTINCT g.id) AS so_to, count(DISTINCT m.id) AS so_nganh
FROM departments d
LEFT JOIN department_groups g ON g.department_id = d.id
LEFT JOIN majors m ON m.department_id = d.id
GROUP BY d.department_code ORDER BY 1;
