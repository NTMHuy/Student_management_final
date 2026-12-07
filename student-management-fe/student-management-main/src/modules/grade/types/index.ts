export type GradeComponent = 'PROCESS' | 'MIDTERM' | 'FINAL';
export interface GradeScore { id:number|null; componentType:GradeComponent; attemptNumber:number; score:number|null; note:string|null }
export type EnrollmentStatus = 'REGISTERED' | 'ACTIVE' | 'COMPLETED' | 'FAILED' | 'WITHDRAWN';
export interface StudentGradeRecord { id:string; enrollmentStatus:EnrollmentStatus; enrollmentId:number; studentId:number; studentCode:string; fullName:string; scores:GradeScore[]; processAverage:number|null; midtermScore:number|null; finalScore:number|null; totalScore:number|null; processWeight:number; midtermWeight:number; finalWeight:number; attendanceWeight:number; attendanceScore:number|null; examBanned:boolean; examBanOverride:boolean|null; examBanOverrideNote:string|null; heldSessions:number; unexcusedCount:number; lateCount:number; excusedCount:number }
export interface GradeFiltersState { courseSectionId:string }
export type ExamBanChoice = 'BAN' | 'ALLOW' | 'AUTO';
