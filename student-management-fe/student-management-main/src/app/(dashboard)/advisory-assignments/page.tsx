'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { RefreshCw, Plus, Trash2, Loader2, GraduationCap } from 'lucide-react';

interface Teacher { id: string; teacherCode: string; fullName: string; status: string }
interface StudentClass { id: string; classCode: string; className: string; majorName: string; intakeYear: number; status: string }
interface Assignment { id: number; teacherId: number; teacherCode: string; teacherName: string; studentClassId: number; classCode: string; className: string; majorName: string; status: string; assignedAt: string; note?: string }

export default function AdvisoryAssignmentsPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<StudentClass[]>([]);
  const [rows, setRows] = useState<Assignment[]>([]);
  const [teacherId, setTeacherId] = useState('');
  const [classId, setClassId] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [t, c, a] = await Promise.all([
        apiRequest<Teacher[]>('/api/teachers'),
        apiRequest<StudentClass[]>('/api/student-classes'),
        apiRequest<Assignment[]>('/api/homeroom-assignments'),
      ]);
      setTeachers(t.filter(x => x.status?.toLowerCase() === 'active'));
      setClasses(c.filter(x => x.status?.toLowerCase() === 'active'));
      setRows(a);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu phân công cố vấn.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await apiRequest('/api/homeroom-assignments', {
        method: 'POST',
        body: { teacherId: Number(teacherId), studentClassId: Number(classId), note },
      });
      setTeacherId(''); setClassId(''); setNote('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tạo phân công cố vấn.');
    } finally { setSaving(false); }
  };

  const end = async (a: Assignment) => {
    if (!confirm('Kết thúc phân công cố vấn của ' + a.teacherName + ' đối với lớp ' + a.classCode + '?')) return;
    setError('');
    try {
      await apiRequest<void>('/api/homeroom-assignments/' + a.id, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể kết thúc phân công.');
    }
  };

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl sm:text-3xl font-bold text-primary">Phân công cố vấn học tập</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Gán giảng viên phụ trách lớp sinh viên hành chính. Nghiệp vụ này độc lập với phân công giảng dạy học phần.</p></div>
      <button onClick={() => void load()} disabled={loading} className="flex items-center gap-2 rounded-xl bg-surface-container px-3 py-2 text-sm"><RefreshCw className="h-4 w-4"/>Làm mới</button>
    </div>
    {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-error">{error}</p>}
    <form onSubmit={create} className="grid grid-cols-1 gap-3 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 sm:grid-cols-2">
      <label className="text-xs font-semibold">Giảng viên cố vấn
        <select required value={teacherId} onChange={e=>setTeacherId(e.target.value)} className="mt-1 block w-full rounded-lg bg-surface-container-low p-3 text-sm">
          <option value="">Chọn giảng viên</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.teacherCode} · {t.fullName}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold">Lớp sinh viên
        <select required value={classId} onChange={e=>setClassId(e.target.value)} className="mt-1 block w-full rounded-lg bg-surface-container-low p-3 text-sm">
          <option value="">Chọn lớp sinh viên</option>{classes.map(c=><option key={c.id} value={c.id}>{c.classCode} · {c.className} · {c.majorName}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold sm:col-span-2">Ghi chú (không bắt buộc)
        <input value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} className="mt-1 block w-full rounded-lg bg-surface-container-low p-3 text-sm" placeholder="Ví dụ: Cố vấn học tập khóa 2026"/>
      </label>
      <div className="sm:col-span-2 flex justify-end"><button disabled={saving || loading || !teachers.length || !classes.length} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm text-on-primary disabled:opacity-50">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>}Phân công cố vấn</button></div>
    </form>
    <section className="overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest">
      <div className="border-b border-outline-variant/20 p-4"><h2 className="font-semibold">Danh sách phân công</h2><p className="mt-1 text-xs text-on-surface-variant">Mỗi lớp sinh viên chỉ có một cố vấn đang hoạt động; lịch sử phân công cũ được giữ lại.</p></div>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-container-low"><tr>{['Giảng viên','Lớp sinh viên','Ngành','Trạng thái','Ngày phân công',''].map(x=><th key={x} className="p-3 text-left">{x}</th>)}</tr></thead>
        <tbody>{loading?<tr><td colSpan={6} className="p-8 text-center">Đang tải...</td></tr>:!rows.length?<tr><td colSpan={6} className="p-8 text-center text-on-surface-variant">Chưa có phân công cố vấn học tập.</td></tr>:rows.map(a=><tr key={a.id} className="border-t border-outline-variant/10">
          <td className="p-3"><div className="font-medium">{a.teacherName}</div><div className="text-xs text-on-surface-variant">{a.teacherCode}</div></td>
          <td className="p-3"><div className="font-medium">{a.classCode} · {a.className}</div></td><td className="p-3">{a.majorName}</td>
          <td className="p-3"><span className={a.status==='ACTIVE'?'text-success':'text-on-surface-variant'}>{a.status==='ACTIVE'?'Đang phụ trách':'Đã kết thúc'}</span></td>
          <td className="p-3 whitespace-nowrap">{new Date(a.assignedAt).toLocaleDateString('vi-VN')}</td>
          <td className="p-3 text-right">{a.status==='ACTIVE'&&<button onClick={()=>void end(a)} title="Kết thúc phân công" className="rounded-lg p-2 text-error hover:bg-error-container"><Trash2 className="h-4 w-4"/></button>}</td>
        </tr>)}</tbody></table></div>
    </section>
    <p className="text-xs text-on-surface-variant">Lưu ý: kết thúc phân công sẽ không xóa lịch sử. Muốn đổi cố vấn, hãy kết thúc phân công hiện tại rồi tạo phân công mới.</p>
  </div>;
}
