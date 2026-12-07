export type TeacherStatus = 'active' | 'leave' | 'transferred';

export interface Teacher {
  id: string;
  teacherCode: string;
  fullName: string;
  gender?: 'male' | 'female';
  dateOfBirth?: string;
  titleRole: string; // e.g. "Giảng viên chính", "Trưởng bộ môn"
  department: string; // e.g. "Khoa Công nghệ thông tin"
  subjectTaught: string; // Managed through teaching assignments
  email: string;
  phone: string;
  status: TeacherStatus;
  avatarInitials: string;
  degree?: string; // "Thạc sĩ", "Tiến sĩ", "Cử nhân"
  notes?: string;
}

export interface TeacherFiltersState {
  search: string;
  department: string;
  status: string;
  degree: string;
}

export interface TeacherFormData {
  fullName: string;
  gender: 'male' | 'female';
  dateOfBirth: string;
  phone: string;
  email: string;
  department: string;
  degree: string;
  titleRole: string;
  subjectTaught: string;
  notes?: string;
  /** Trạng thái công tác. Bỏ trống thì giữ nguyên (sửa) hoặc mặc định "active" (thêm mới). */
  status?: TeacherStatus;
}
