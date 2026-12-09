'use client';
import React,{useCallback,useEffect,useState} from 'react';
import {apiRequest} from '@/lib/api/client';
import {API_ENDPOINTS} from '@/lib/api/endpoints';
import {RefreshCw,Plus,Trash2,Loader2} from 'lucide-react';
interface Teacher{id:string;teacherCode:string;fullName:string}
interface EligibleSection{id:number;sectionCode:string;sectionName:string;subjectName:string;semesterName:string}
interface Assignment{id:number;teacherId:number;teacherName:string;courseSectionId:number;sectionCode:string;sectionName:string;subjectName:string;semesterName:string}
export default function TeachingAssignmentsPage(){
 const [teachers,setTeachers]=useState<Teacher[]>([]),[sections,setSections]=useState<EligibleSection[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]);
 const [loadedKey,setLoadedKey]=useState(''),[refreshKey,setRefreshKey]=useState(0);
 const [teacherId,setTeacherId]=useState(''),[sectionId,setSectionId]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const sectionsKey=teacherId+':'+refreshKey,sectionsLoading=!!teacherId&&loadedKey!==sectionsKey;
 const load=useCallback(async()=>{setLoading(true);setError('');try{const [t,a]=await Promise.all([apiRequest<Teacher[]>(API_ENDPOINTS.teachers),apiRequest<Assignment[]>(API_ENDPOINTS.assignments)]);setTeachers(t);setAssignments(a);setRefreshKey(k=>k+1)}catch(e){setError(e instanceof Error?e.message:'Không thể tải dữ liệu phân công.')}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  if(!teacherId)return;
  let cancelled=false;
  const key=teacherId+':'+refreshKey;
  apiRequest<EligibleSection[]>(API_ENDPOINTS.assignments+'/eligible-sections?teacherId='+encodeURIComponent(teacherId))
   .then(r=>{if(cancelled)return;setSections(r);setSectionId(cur=>r.some(x=>String(x.id)===cur)?cur:'');setLoadedKey(key)})
   .catch(e=>{if(cancelled)return;setSections([]);setSectionId('');setError(e instanceof Error?e.message:'Không thể tải các lớp học phần phù hợp.');setLoadedKey(key)});
  return()=>{cancelled=true};
 },[teacherId,refreshKey]);
 const changeTeacher=(id:string)=>{setTeacherId(id);setSectionId('');setSections([]);setError('')};
 const create=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);setError('');try{await apiRequest<Assignment>(API_ENDPOINTS.assignments,{method:'POST',body:{teacherId:Number(teacherId),courseSectionId:Number(sectionId)}});changeTeacher('');await load()}catch(e){setError(e instanceof Error?e.message:'Không thể tạo phân công.')}finally{setSaving(false)}};
 const remove=async(a:Assignment)=>{if(!confirm('Xóa phân công '+a.teacherName+' – '+a.sectionCode+'?'))return;try{await apiRequest<void>(API_ENDPOINTS.assignments+'/'+a.id,{method:'DELETE'});await load()}catch(e){setError(e instanceof Error?e.message:'Không thể xóa phân công.')}};
 return <div className="flex flex-col gap-5"><div className="flex justify-between items-end gap-3"><div><h1 className="text-2xl sm:text-3xl font-bold text-primary">Phân công giảng dạy</h1><p className="text-sm text-on-surface-variant mt-1">Phân công giảng viên phụ trách lớp học phần.</p></div><button onClick={()=>void load()} disabled={loading} className="px-3 py-2 rounded-xl bg-surface-container text-sm flex items-center gap-2"><RefreshCw className="w-4 h-4"/>Làm mới</button></div>
 {error&&<p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm">{error}</p>}
 <form onSubmit={create} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="text-xs">Giảng viên<select required value={teacherId} onChange={e=>changeTeacher(e.target.value)} className="block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm"><option value="">Chọn giảng viên</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.teacherCode} · {t.fullName}</option>)}</select></label><label className="text-xs">Lớp học phần<select required value={sectionId} onChange={e=>setSectionId(e.target.value)} disabled={!teacherId||sectionsLoading} className="block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm disabled:opacity-60"><option value="">{!teacherId?'Chọn giảng viên trước':sectionsLoading?'Đang tải...':sections.length?'Chọn lớp học phần':'Không có lớp học phần phù hợp'}</option>{sections.map(s=><option key={s.id} value={s.id}>{s.sectionCode} · {s.subjectName} · {s.semesterName}</option>)}</select>{teacherId&&!sectionsLoading&&<span className="block mt-1 text-on-surface-variant">{sections.length?`${sections.length} lớp học phần giảng viên này có thể dạy.`:'Không có lớp nào: cần môn thuộc đúng khoa/tổ bộ môn của giảng viên, lớp chưa kết thúc và chưa được phân công.'}</span>}</label><div className="sm:col-span-2 flex justify-end"><button disabled={saving||loading} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm flex gap-2 items-center disabled:opacity-50">{saving?<Loader2 className="w-4 h-4 animate-spin"/>:<Plus className="w-4 h-4"/>}Tạo phân công</button></div></form>
 <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20"><table className="w-full text-sm"><thead className="bg-surface-container-low"><tr>{['Giảng viên','Lớp học phần','Môn học','Học kỳ',''].map(x=><th key={x} className="p-3 text-left">{x}</th>)}</tr></thead><tbody>{loading?<tr><td colSpan={5} className="p-8 text-center">Đang tải...</td></tr>:!assignments.length?<tr><td colSpan={5} className="p-8 text-center text-on-surface-variant">Chưa có phân công.</td></tr>:assignments.map(a=><tr key={a.id} className="border-t border-outline-variant/10"><td className="p-3 font-medium">{a.teacherName}</td><td className="p-3 font-mono">{a.sectionCode}</td><td className="p-3">{a.subjectName}</td><td className="p-3">{a.semesterName}</td><td className="p-3 text-right"><button onClick={()=>void remove(a)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xóa"><Trash2 className="w-4 h-4"/></button></td></tr>)}</tbody></table></div>
 </div>;
}
