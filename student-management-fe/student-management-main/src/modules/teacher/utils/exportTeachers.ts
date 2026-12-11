import writeXlsxFile from 'write-excel-file/browser';
import { TEACHER_STATUS_MAP } from '../constants';
import { Teacher } from '../types';

const COLUMNS: { header: string; width: number; value: (t: Teacher) => string }[] = [
  { header: 'Mã giảng viên', width: 16, value: (t) => t.teacherCode },
  { header: 'Họ và tên', width: 28, value: (t) => t.fullName },
  { header: 'Giới tính', width: 10, value: (t) => (t.gender === 'female' ? 'Nữ' : t.gender === 'male' ? 'Nam' : '') },
  // API trả ngày sinh dạng yyyy-mm-dd
  { header: 'Ngày sinh', width: 14, value: (t) => t.dateOfBirth?.split('-').reverse().join('/') ?? '' },
  { header: 'Email', width: 30, value: (t) => t.email },
  { header: 'Số điện thoại', width: 16, value: (t) => t.phone },
  { header: 'Khoa', width: 34, value: (t) => t.department },
  { header: 'Học vị', width: 14, value: (t) => t.degree ?? '' },
  { header: 'Chức danh', width: 24, value: (t) => t.titleRole },
  { header: 'Trạng thái', width: 20, value: (t) => TEACHER_STATUS_MAP[t.status]?.label ?? t.status },
];

export function exportTeachersToExcel(teachers: Teacher[]): Promise<void> {
  // Mọi ô là chuỗi để giữ số 0 đầu của số điện thoại.
  const header = COLUMNS.map((c) => ({ value: c.header, type: String, fontWeight: 'bold' as const }));
  const rows = teachers.map((t) => COLUMNS.map((c) => ({ value: c.value(t) || '', type: String })));
  return writeXlsxFile([header, ...rows], {
    sheet: 'Giảng viên',
    columns: COLUMNS.map(({ width }) => ({ width })),
    stickyRowsCount: 1,
  }).toFile('danh-sach-giang-vien.xlsx');
}
