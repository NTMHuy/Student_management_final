import React,{useEffect,useState} from "react";
import {Modal} from "@/components/ui/Modal";
import {ExamBanChoice,StudentGradeRecord} from "../types";
interface Props { record:StudentGradeRecord|null; onClose:()=>void; onSubmit:(enrollmentId:number,choice:ExamBanChoice,note:string)=>Promise<void> }
const options:{value:ExamBanChoice;label:string;hint:string}[]=[
 {value:"BAN",label:"Cấm thi",hint:"Sinh viên không được dự thi, không có điểm tổng kết."},
 {value:"ALLOW",label:"Cho phép thi",hint:"Bỏ qua quy tắc tự động (ví dụ vắng có lý do chính đáng)."},
 {value:"AUTO",label:"Trở về tự động",hint:"Hệ thống tự quyết định theo số buổi vắng."},
];
export const ExamBanModal:React.FC<Props>=({record,onClose,onSubmit})=>{
 const [choice,setChoice]=useState<ExamBanChoice>("AUTO"),[note,setNote]=useState(""),[saving,setSaving]=useState(false),[error,setError]=useState("");
 useEffect(()=>{if(!record)return;setChoice(record.examBanOverride===true?"BAN":record.examBanOverride===false?"ALLOW":"AUTO");setNote(record.examBanOverrideNote??"");setError("")},[record]);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!record)return;
  if(choice!=="AUTO"&&!note.trim()){setError("Vui lòng nhập lý do ghi đè.");return}
  setSaving(true);setError("");
  try{await onSubmit(record.enrollmentId,choice,note);onClose()}
  catch(err){setError(err instanceof Error?err.message:"Không thể ghi đè cấm thi.")}
  finally{setSaving(false)}};
 return <Modal isOpen={!!record} onClose={onClose} title="Ghi đè cấm thi" description={record?record.studentCode+" · "+record.fullName:""}>
  <form onSubmit={submit} className="flex flex-col gap-3">
   {options.map(o=><label key={o.value} className="flex gap-3 p-3 rounded-xl border border-outline-variant/30 cursor-pointer"><input type="radio" name="exam-ban" checked={choice===o.value} onChange={()=>setChoice(o.value)} className="mt-1"/><span><span className="block text-sm font-semibold">{o.label}</span><span className="block text-xs text-on-surface-variant">{o.hint}</span></span></label>)}
   {choice!=="AUTO"&&<label className="text-xs font-semibold">Lý do (bắt buộc)<textarea required value={note} onChange={e=>setNote(e.target.value)} maxLength={500} className="block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm font-normal"/></label>}
   {error&&<p role="alert" className="text-sm text-error">{error}</p>}
   <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Hủy</button><button disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">{saving?"Đang lưu...":"Lưu"}</button></div>
  </form></Modal>;
};
