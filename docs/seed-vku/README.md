# Dữ liệu mẫu theo VKU (daotao.vku.udn.vn)

Chạy trong pgAdmin (Query Tool, chọn đúng database của dự án) lần lượt từng file, theo thứ tự:

| File | Nội dung | Phụ thuộc |
|---|---|---|
| `01_khoa_to_nganh.sql` | 4 khoa/tổ cơ bản, 13 tổ bộ môn, 11 ngành | - |
| `02_giang_vien.sql` | 26 giảng viên, trưởng khoa, trưởng tổ | 01 |
| `03_mon_hoc.sql` | 62 môn học, liên kết môn - ngành | 01 |
| `04_lop_va_sinh_vien.sql` | 10 lớp sinh hoạt, 200 sinh viên | 01 |
| `05_co_van_hoc_tap.sql` | cố vấn học tập cho 10 lớp | 02, 04 |
| `06_hoc_ky_lop_hoc_phan_tuy_chon.sql` | (tuỳ chọn) học kỳ, 6 lớp học phần, buổi học, đăng ký | 02, 03, 04 |

Mọi file chạy lại được nhiều lần (dùng `ON CONFLICT` / `NOT EXISTS`). Chạy xong mỗi file có một câu SELECT kiểm tra.
Chạy trước khi backend đã áp dụng migration V1-V12.

Thật (lấy từ trang): tên 3 khoa + Tổ cơ bản, 11 ngành và mã ngành, tên các môn học.
Giả định / bịa: ngành thuộc khoa nào, tên các tổ bộ môn, mã môn, số tín chỉ, giảng viên, sinh viên, email, điện thoại.
