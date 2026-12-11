export interface DepartmentOption { id: string; departmentCode: string; name: string; status: string }

export interface DepartmentGroup {
  id: number;
  departmentId: number;
  departmentName: string;
  groupCode: string;
  name: string;
  description: string | null;
  headTeacherId: number | null;
  headTeacherName: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  teacherCount: number;
  subjectCount: number;
}

export interface GroupTeacher {
  id: string;
  teacherCode: string;
  fullName: string;
  department: string;
  departmentId?: number | null;
  groupId?: number | null;
  status: string;
}

export interface GroupSubject {
  id: string;
  subjectCode: string;
  name: string;
  departmentId: number | null;
  groupId?: number | null;
}

export interface GroupFormState {
  departmentId: string;
  groupCode: string;
  name: string;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
}
