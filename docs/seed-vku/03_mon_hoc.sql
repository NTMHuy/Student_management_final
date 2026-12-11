-- BƯỚC 3: Môn học (gắn khoa + tổ bộ môn) và liên kết môn -> ngành. Chạy sau bước 1.
-- Tên môn lấy từ các mục báo nghỉ/dạy bù trên daotao.vku.udn.vn. Mã môn và số tín chỉ là GIẢ ĐỊNH.
-- Một vài môn nền tảng (Cơ sở dữ liệu, Giải tích, Nhập môn lập trình, Nhập môn công nghệ tài chính) được thêm cho đủ chương trình.
BEGIN;

INSERT INTO subjects (subject_code, name, department, department_id, group_id, credits, description)
SELECT s.code, s.name, d.name, d.id, g.id, s.credits, 'Dữ liệu minh hoạ theo VKU'
FROM (VALUES
 ('CNPM01','Lập trình Java',3,'KHMT-CNPM'),
 ('CNPM02','Lập trình web nâng cao',3,'KHMT-CNPM'),
 ('CNPM03','Lập trình di động',3,'KHMT-CNPM'),
 ('CNPM04','Lập trình C#',3,'KHMT-CNPM'),
 ('CNPM05','Công nghệ phần mềm',3,'KHMT-CNPM'),
 ('CNPM06','Đảm bảo chất lượng và Kiểm thử phần mềm',3,'KHMT-CNPM'),
 ('CNPM07','Thiết kế UX/UI',2,'KHMT-CNPM'),
 ('HTTT01','Cấu trúc dữ liệu và giải thuật',4,'KHMT-HTTT'),
 ('HTTT02','Phân tích và thiết kế giải thuật',3,'KHMT-HTTT'),
 ('HTTT03','Kho dữ liệu',3,'KHMT-HTTT'),
 ('HTTT04','Cơ sở dữ liệu',3,'KHMT-HTTT'),
 ('HTTT05','Automat và ngôn ngữ hình thức',3,'KHMT-HTTT'),
 ('HTTT06','Chương trình dịch',3,'KHMT-HTTT'),
 ('AI01','Trí tuệ nhân tạo',3,'KHMT-AI'),
 ('AI02','Học máy',3,'KHMT-AI'),
 ('AI03','Học sâu',3,'KHMT-AI'),
 ('AI04','Xử lý ngôn ngữ tự nhiên',3,'KHMT-AI'),
 ('AI05','Chuyên đề Xe tự hành',2,'KHMT-AI'),
 ('ATTT01','Mạng máy tính',3,'KHMT-ATTT'),
 ('ATTT02','Quản trị mạng',3,'KHMT-ATTT'),
 ('ATTT03','Giám sát hệ thống mạng',3,'KHMT-ATTT'),
 ('ATTT04','Bảo mật và An toàn hệ thống thông tin',3,'KHMT-ATTT'),
 ('ATTT05','Chuyên đề Blockchain',2,'KHMT-ATTT'),
 ('NHUNG01','Vi điều khiển',3,'KTMT-NHUNG'),
 ('NHUNG02','Hệ điều hành nhúng',3,'KTMT-NHUNG'),
 ('NHUNG03','Kiến trúc và giao thức IoT',3,'KTMT-NHUNG'),
 ('NHUNG04','Hệ thống di động và cảm biến',3,'KTMT-NHUNG'),
 ('DT01','Kỹ thuật mạch điện tử',3,'KTMT-DT'),
 ('DT02','Thiết kế số',3,'KTMT-DT'),
 ('DT03','Thiết kế FPGA/ASIC với Verilog',3,'KTMT-DT'),
 ('DT04','Tín hiệu và hệ thống',3,'KTMT-DT'),
 ('DT05','Xử lý tín hiệu số',3,'KTMT-DT'),
 ('KTMT01','Kiến trúc máy tính',3,'KTMT-KTMT'),
 ('KTMT02','Nguyên lý hệ điều hành',3,'KTMT-KTMT'),
 ('QTKD01','Nguyên lý kế toán',3,'KTS-QTKD'),
 ('QTKD02','Quản trị tài chính',3,'KTS-QTKD'),
 ('QTKD03','Quản trị nguồn nhân lực',3,'KTS-QTKD'),
 ('QTKD04','Kinh doanh quốc tế',3,'KTS-QTKD'),
 ('QTKD05','Thống kê kinh doanh',3,'KTS-QTKD'),
 ('QTKD06','Kinh tế vĩ mô',3,'KTS-QTKD'),
 ('MKT01','Marketing căn bản',3,'KTS-MKT'),
 ('MKT02','Nghiên cứu marketing',3,'KTS-MKT'),
 ('MKT03','Thiết kế đồ họa truyền thông',3,'KTS-MKT'),
 ('MKT04','Nhiếp ảnh và quay phim',2,'KTS-MKT'),
 ('MKT05','Biên tập phim kỹ thuật số',3,'KTS-MKT'),
 ('TCTM01','Thương mại điện tử',3,'KTS-TCTM'),
 ('TCTM02','Thiết kế web',3,'KTS-TCTM'),
 ('TCTM03','Nhập môn công nghệ tài chính',3,'KTS-TCTM'),
 ('TOAN01','Đại số tuyến tính',3,'TCB-TOAN'),
 ('TOAN02','Xác suất thống kê',3,'TCB-TOAN'),
 ('TOAN03','Toán rời rạc',3,'TCB-TOAN'),
 ('TOAN04','Giải tích',3,'TCB-TOAN'),
 ('TOAN05','Nhập môn lập trình',3,'TCB-TOAN'),
 ('NN01','Tiếng Anh 2',3,'TCB-NN'),
 ('NN02','Tiếng Anh 3',3,'TCB-NN'),
 ('NN03','Tiếng Anh nâng cao 1',3,'TCB-NN'),
 ('NN04','Tiếng Anh nâng cao 2',3,'TCB-NN'),
 ('NN05','Tiếng Hàn 1',3,'TCB-NN'),
 ('LLCT01','Kinh tế chính trị Mác - Lênin',2,'TCB-LLCT'),
 ('LLCT02','Chủ nghĩa xã hội khoa học',2,'TCB-LLCT'),
 ('LLCT03','Lịch sử Đảng Cộng sản Việt Nam',2,'TCB-LLCT'),
 ('LLCT04','Pháp luật đại cương',2,'TCB-LLCT')
) AS s(code, name, credits, group_code)
JOIN department_groups g ON g.group_code = s.group_code
JOIN departments d ON d.id = g.department_id
ON CONFLICT (subject_code) DO NOTHING;

-- Liên kết môn chuyên ngành -> ngành (ngành phải cùng khoa với môn nên môn của Tổ cơ bản không liên kết).
INSERT INTO subject_majors (subject_id, major_id)
SELECT s.id, m.id
FROM (VALUES
 ('KHMT-CNPM','7480201'),('KHMT-CNPM','7480201B'),('KHMT-CNPM','7480201DT'),
 ('KHMT-HTTT','7480201'),('KHMT-HTTT','7480201B'),('KHMT-HTTT','7480201DT'),
 ('KHMT-AI','7480107'),('KHMT-AI','7480201'),
 ('KHMT-ATTT','7480202'),('KHMT-ATTT','7480201'),
 ('KTMT-NHUNG','7480108'),('KTMT-NHUNG','7480108B'),
 ('KTMT-DT','7480108'),('KTMT-DT','7480108B'),
 ('KTMT-KTMT','7480108'),('KTMT-KTMT','7480108B'),
 ('KTS-QTKD','7340101'),('KTS-QTKD','7340205'),
 ('KTS-MKT','7340115'),('KTS-MKT','7320106'),
 ('KTS-TCTM','7340205'),('KTS-TCTM','7340101')
) AS l(group_code, major_code)
JOIN department_groups g ON g.group_code = l.group_code
JOIN subjects s ON s.group_id = g.id
JOIN majors m ON m.major_code = l.major_code
ON CONFLICT DO NOTHING;

COMMIT;

SELECT g.group_code, count(s.*) AS so_mon FROM department_groups g
LEFT JOIN subjects s ON s.group_id = g.id GROUP BY g.group_code ORDER BY 1;
