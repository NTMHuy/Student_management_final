import { apiRequest } from "@/lib/api/client";
import { ExamBanChoice, GradeFiltersState, StudentGradeRecord, GradeScore } from "../types";
interface GradeApiRow {
 enrollmentId:number; studentId:number; studentCode:string; fullName:string;
 sectionCode:string; subjectName:string; enrollmentStatus:'REGISTERED'|'ACTIVE'|'COMPLETED'|'FAILED'|'WITHDRAWN'; scores:GradeScore[];
 processAverage:number|null; midtermScore:number|null; finalScore:number|null; totalScore:number|null;
 processWeight:number|string; midtermWeight:number|string; finalWeight:number|string; attendanceWeight:number|string|null;
 attendanceScore:number|null; examBanned:boolean; examBanOverride:boolean|null; examBanOverrideNote:string|null;
 heldSessions:number; unexcusedCount:number; lateCount:number; excusedCount:number;
}
const num=(v:number|string|null|undefined)=>v===null||v===undefined?0:Number(v);
export const gradeService = {
 async getGradeRecords(filters:GradeFiltersState):Promise<StudentGradeRecord[]> {
  const rows=await apiRequest<GradeApiRow[]>(`/api/grades?courseSectionId=${encodeURIComponent(filters.courseSectionId)}`);
  return rows.map(r=>({id:String(r.enrollmentId),enrollmentId:r.enrollmentId,studentId:r.studentId,
   studentCode:r.studentCode,fullName:r.fullName,enrollmentStatus:r.enrollmentStatus,scores:r.scores,processAverage:r.processAverage,
   midtermScore:r.midtermScore,finalScore:r.finalScore,totalScore:r.totalScore,
   processWeight:num(r.processWeight),midtermWeight:num(r.midtermWeight),finalWeight:num(r.finalWeight),
   attendanceWeight:num(r.attendanceWeight),attendanceScore:r.attendanceScore,examBanned:r.examBanned,
   examBanOverride:r.examBanOverride,examBanOverrideNote:r.examBanOverrideNote,
   heldSessions:r.heldSessions,unexcusedCount:r.unexcusedCount,lateCount:r.lateCount,excusedCount:r.excusedCount}));
 },
 async saveAllGrades(filters:GradeFiltersState,records:StudentGradeRecord[]):Promise<void> {
  const entries=records.filter(r=>r.enrollmentStatus==='REGISTERED'||r.enrollmentStatus==='ACTIVE').flatMap(r=>r.scores.filter(s=>!(r.examBanned&&s.componentType==="FINAL")).map(s=>({enrollmentId:r.enrollmentId,
   componentType:s.componentType,attemptNumber:s.attemptNumber,score:s.score,note:s.note})));
  await apiRequest<void>("/api/grades/batch",{method:"PUT",
   body:{courseSectionId:Number(filters.courseSectionId),entries}});
 }
,
 async overrideExamBan(enrollmentId:number,choice:ExamBanChoice,note:string):Promise<void> {
  await apiRequest<void>("/api/grades/exam-ban",{method:"PUT",
   body:{enrollmentId,banned:choice==="BAN"?true:choice==="ALLOW"?false:null,note:choice==="AUTO"?null:note.trim()}});
 }
};
