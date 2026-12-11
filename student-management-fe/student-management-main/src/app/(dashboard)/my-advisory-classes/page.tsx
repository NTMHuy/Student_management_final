'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { RefreshCw, Users, GraduationCap } from 'lucide-react';

interface AdvisoryClass { studentClassId: number; classCode: string; className: string; majorName: string; intakeYear: number; status: string; studentCount: number }
interface Student { id: number; studentCode: string; fullName: string; email?: string; phone?: string; status: string }

export default function MyAdvisoryClassesPage() {
  const [classes, setClasses] = useState<AdvisoryClass[]>([]);
  const [selected, setSelected] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [error, setError] = useState('');
  const studentsRequestId = useRef(0);

  const loadClasses = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await apiRequest<AdvisoryClass[]>('/api/homeroom-assignments/my-classes');
      setClasses(data);
      setSelected(prev => data.some(c=>String(c.studentClassId)===prev) ? prev : data[0] ? String(data[0].studentClassId) : '');
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể tải lớp cố vấn.'); }
    finally { setLoading(false); }
  }, []);

  const loadStudents = useCallback(async () => {
    const requestId = ++studentsRequestId.current;
    if (!selected) { setStudents([]); setStudentsLoading(false); return; }
    setStudentsLoading(true);
    setError('');
    try {
      const data = await apiRequest<Student[]>('/api/homeroom-assignments/my-classes/' + selected + '/students');
      if (requestId === studentsRequestId.current) setStudents(data);
    } catch (e) {
      if (requestId === studentsRequestId.current) {
        setStudents([]);
        setError(e instanceof Error ? e.message : 'Không thể tải danh sách sinh viên.');
      }
    } finally {
      if (requestId === studentsRequestId.current) setStudentsLoading(false);
    }
  }, [selected]);

  useEffect(() => { void loadClasses(); }, [loadClasses]);
  useEffect(() => { void loadStudents(); }, [loadStudents]);
  const active = classes.find(c=>String(c.studentClassId)===selected);

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl sm:text-3xl font-bold text-primary">Lớp cố vấn học tập</h1>
      <p className="mt-1 text-sm text-on-surface-variant">Giáo viên chỉ xem danh sách và thông tin sinh viên. Việc tạo hồ sơ, chuyển lớp hoặc cập nhật lớp hành chính do quản trị viên thực hiện trong mục Quản lý sinh viên.</p></div>
      <button onClick={()=>{void loadClasses();}} disabled={loading} className="flex items-center gap-2 rounded-xl bg-surface-container px-3 py-2 text-sm"><RefreshCw className="h-4 w-4"/>Làm mới</button></div>
    {error&&<p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-error">{error}</p>}
    {loading?<p>Đang tải danh sách lớp...</p>:!classes.length?<p className="rounded-xl bg-surface-container-low p-5 text-sm">Bạn chưa được phân công làm cố vấn học tập cho lớp sinh viên nào.</p>:<>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest p-4"><div className="flex items-center gap-2 text-xs text-on-surface-variant"><GraduationCap className="h-4 w-4"/>Số lớp cố vấn</div><p className="mt-2 text-2xl font-bold">{classes.length}</p></div>
        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest p-4"><div className="flex items-center gap-2 text-xs text-on-surface-variant"><Users className="h-4 w-4"/>Tổng sinh viên</div><p className="mt-2 text-2xl font-bold">{classes.reduce((sum,c)=>sum+c.studentCount,0)}</p></div>
        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest p-4"><div className="text-xs text-on-surface-variant">Lớp đang xem</div><p className="mt-2 truncate font-semibold">{active?.classCode || '—'}</p></div>
      </div>
      <label className="block rounded-xl border border-outline-variant/20 bg-surface-container-lowest p-4 text-xs font-semibold">Chọn lớp sinh viên
        <select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-1 block w-full rounded-lg bg-surface-container-low p-3 text-sm">{classes.map(c=><option key={c.studentClassId} value={c.studentClassId}>{c.classCode} · {c.className} · {c.majorName}</option>)}</select>
      </label>
      <section className="overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest">
        <div className="border-b border-outline-variant/20 p-4"><h2 className="font-semibold">Danh sách sinh viên lớp {active?.classCode}</h2><p className="mt-1 text-xs text-on-surface-variant">{active?.majorName} · Khóa {active?.intakeYear} · {students.length} sinh viên</p></div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-container-low"><tr>{['Mã sinh viên','Họ và tên','Email','Số điện thoại','Trạng thái'].map(x=><th key={x} className="p-3 text-left">{x}</th>)}</tr></thead><tbody>
          {studentsLoading?<tr><td colSpan={5} className="p-8 text-center">Đang tải sinh viên...</td></tr>:!students.length?<tr><td colSpan={5} className="p-8 text-center text-on-surface-variant">Lớp hiện chưa có hồ sơ sinh viên được gán vào. Vui lòng liên hệ quản trị viên để tạo hồ sơ hoặc cập nhật trường Lớp sinh viên trong mục Quản lý sinh viên.</td></tr>:students.map(s=><tr key={s.id} className="border-t border-outline-variant/10"><td className="p-3 font-mono">{s.studentCode}</td><td className="p-3 font-medium">{s.fullName}</td><td className="p-3">{s.email||'—'}</td><td className="p-3">{s.phone||'—'}</td><td className="p-3">{s.status}</td></tr>)}
        </tbody></table></div>
      </section>
    </>}
  </div>;
}
