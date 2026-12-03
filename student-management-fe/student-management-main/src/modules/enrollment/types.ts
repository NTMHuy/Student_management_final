export type EnrollmentStatus = 'registered' | 'active' | 'completed' | 'failed' | 'withdrawn';

export interface SectionSummary {
  id: string;
  sectionCode: string;
  sectionName: string;
  capacity: number;
  status: string;
  subjectCode: string;
  subjectName: string;
  semesterName: string;
}

export interface EnrollmentRow {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  courseSectionId: string;
  sectionCode: string;
  subjectCode: string;
  subjectName: string;
  semesterName: string;
  status: string;
}

export interface Candidate {
  studentId: number;
  studentCode: string;
  fullName: string;
  classCode: string;
  className: string;
  majorName: string;
}

export const ENROLLMENT_STATUS_LABEL: Record<string, string> = {
  registered: 'Đã đăng ký',
  active: 'Đang học',
  completed: 'Hoàn thành',
  failed: 'Không đạt',
  withdrawn: 'Đã rút',
};

export const SECTION_STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  open: 'Đang mở đăng ký',
  in_progress: 'Đang diễn ra',
  completed: 'Đã kết thúc',
  cancelled: 'Đã huỷ',
};

/** Trạng thái chiếm chỗ trong sĩ số lớp (khớp backend: REGISTERED, ACTIVE). */
export const occupiesCapacity = (status: string) => status === 'registered' || status === 'active';
