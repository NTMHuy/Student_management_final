export type SemesterStatus = 'planned' | 'open' | 'in_progress' | 'completed' | 'archived';
export type SectionStatus = 'draft' | 'open' | 'in_progress' | 'completed' | 'cancelled';
export type SessionStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Semester {
  id: string;
  academicYear: string;
  termNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  status: SemesterStatus;
}

export interface CourseSection {
  id: string;
  sectionCode: string;
  sectionName: string;
  capacity: number;
  status: SectionStatus;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semesterId: string;
  semesterName: string;
  academicYear: string;
  termNumber: number;
  processWeight: string;
  midtermWeight: string;
  finalWeight: string;
  attendanceWeight: string;
}

export interface SubjectOption {
  id: string;
  subjectCode: string;
  name: string;
}

export interface CourseSession {
  id: string;
  courseSectionId: string;
  sectionCode: string;
  subjectCode: string;
  subjectName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  room: string;
  status: SessionStatus;
}

export const SEMESTER_STATUS_LABEL: Record<SemesterStatus, string> = {
  planned: 'Dự kiến',
  open: 'Đang mở',
  in_progress: 'Đang diễn ra',
  completed: 'Đã kết thúc',
  archived: 'Lưu trữ',
};

export const SECTION_STATUS_LABEL: Record<SectionStatus, string> = {
  draft: 'Nháp',
  open: 'Mở đăng ký',
  in_progress: 'Đang học',
  completed: 'Đã kết thúc',
  cancelled: 'Đã huỷ',
};

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  scheduled: 'Đã lên lịch',
  completed: 'Đã diễn ra',
  cancelled: 'Đã huỷ',
};

export const errorMessage = (e: unknown, fallback: string) =>
  e instanceof Error && e.message ? e.message : fallback;
