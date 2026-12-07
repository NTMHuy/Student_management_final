'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api/client';
import { Search, RotateCcw, Plus, UserCheck } from 'lucide-react';

interface StudentClass {
  id: string;
  classCode: string;
  className: string;
  intakeYear: number;
  status: string;
  majorCode: string;
  majorName: string;
  departmentName: string;
}
interface Major { id: string; majorCode: string; name: string; departmentName: string }
interface TeacherLite { id: string; teacherCode: string; fullName: string; department: string; status: string }
interface Assignment {
  id: number;
  teacherId: number;
  teacherCode: string;
  teacherName: string;
  studentClassId: number;
  status: string;
}

const emptyForm = () => ({ majorId: '', classCode: '', className: '', intakeYear: String(new Date().getFullYear()) });
const field = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';

export default function ClassesPage() {
  const [items, setItems] = useState<StudentClass[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [teachers, setTeachers] = useState<TeacherLite[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm());
  // Cố vấn học tập: lớp đang được chỉnh cố vấn và giảng viên được chọn
  const [advisorClassId, setAdvisorClassId] = useState<string | null>(null);
  const [advisorTeacherId, setAdvisorTeacherId] = useState('');
  const [advisorBusy, setAdvisorBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [classes, majorList, teacherList, assignmentList] = await Promise.all([
        apiRequest<StudentClass[]>('/api/student-classes'),
        apiRequest<Major[]>('/api/majors'),
        apiRequest<TeacherLite[]>('/api/teachers').catch(() => [] as TeacherLite[]),
        apiRequest<Assignment[]>('/api/homeroom-assignments').catch(() => [] as Assignment[]),
      ]);
      setItems(classes);
      setMajors(majorList);
      setTeachers(teacherList.filter((t) => t.status?.toLowerCase() === 'active'));
      setAssignments(assignmentList);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải lớp sinh viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const advisorByClass = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const a of assignments) if (a.status === 'ACTIVE') map.set(String(a.studentClassId), a);
    return map;
  }, [assignments]);

  const filtered = useMemo(
    () => items.filter((x) => [x.classCode, x.className, x.majorName, x.departmentName]
      .join(' ').toLowerCase().includes(search.toLowerCase())),
    [items, search],
  );

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest<StudentClass>('/api/student-classes', {
        method: 'POST',
        body: { ...form, majorId: Number(form.majorId), intakeYear: Number(form.intakeYear), status: 'active' },
      });
      setOpen(false);
      setForm(emptyForm());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo lớp sinh viên.');
    } finally {
      setSaving(false);
    }
  };

  const startAdvisorEdit = (c: StudentClass) => {
    const current = advisorByClass.get(String(c.id));
    setAdvisorClassId(String(c.id));
    setAdvisorTeacherId(current ? String(current.teacherId) : '');
    setNotice('');
  };

  const saveAdvisor = async (c: StudentClass) => {
    if (!advisorTeacherId) return;
    const current = advisorByClass.get(String(c.id));
    if (current && String(current.teacherId) === advisorTeacherId) {
      setAdvisorClassId(null);
      return;
    }
    setAdvisorBusy(true);
    setError('');
    try {
      // replace: kết thúc cố vấn cũ (nếu có) và tạo cố vấn mới trong cùng một giao dịch.
      await apiRequest('/api/homeroom-assignments', {
        method: 'POST',
        body: { teacherId: Number(advisorTeacherId), studentClassId: Number(c.id), note: '', replace: true },
      });
      setAdvisorClassId(null);
      setNotice(`Đã cập nhật cố vấn học tập cho lớp ${c.classCode}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân công cố vấn học tập.');
    } finally {
      setAdvisorBusy(false);
    }
  };

  const endAdvisor = async (c: StudentClass) => {
    const current = advisorByClass.get(String(c.id));
    if (!current) return;
    if (!confirm(`Kết thúc phân công cố vấn của ${current.teacherName} đối với lớp ${c.classCode}?`)) return;
    setAdvisorBusy(true);
    setError('');
    try {
      await apiRequest<void>(`/api/homeroom-assignments/${current.id}`, { method: 'DELETE' });
      setAdvisorClassId(null);
      setNotice(`Đã kết thúc phân công cố vấn của lớp ${c.classCode}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết thúc phân công cố vấn.');
    } finally {
      setAdvisorBusy(false);
    }
  };

  const teacherOptionsFor = (c: StudentClass) =>
    [...teachers].sort((a, b) => Number(b.department === c.departmentName) - Number(a.department === c.departmentName));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Quản lý lớp sinh viên</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Danh sách lớp theo ngành và năm tuyển sinh. Có thể chỉ định cố vấn học tập ngay tại cột &quot;Cố vấn học tập&quot;
            {' '}(hoặc xem lịch sử tại <Link href="/advisory-assignments" className="underline text-secondary">Phân công cố vấn học tập</Link>).
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="px-3 py-2.5 rounded-xl bg-surface-container text-sm flex items-center gap-2">
            <RotateCcw className="w-4 h-4" />Làm mới
          </button>
          <button onClick={() => setOpen((v) => !v)} className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />Thêm lớp
          </button>
        </div>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm">{error}</p>}
      {notice && <p role="status" className="p-3 rounded-xl bg-primary-container/20 text-on-surface text-sm">{notice}</p>}

      {open && (
        <form onSubmit={create} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="text-xs">Ngành
            <select required value={form.majorId} onChange={(e) => setForm((p) => ({ ...p, majorId: e.target.value }))} className={field}>
              <option value="">Chọn ngành</option>
              {majors.map((m) => <option key={m.id} value={m.id}>{m.majorCode} · {m.name}</option>)}
            </select>
          </label>
          <label className="text-xs">Mã lớp
            <input required maxLength={20} value={form.classCode} onChange={(e) => setForm((p) => ({ ...p, classCode: e.target.value }))} className={field} />
          </label>
          <label className="text-xs">Tên lớp
            <input required maxLength={100} value={form.className} onChange={(e) => setForm((p) => ({ ...p, className: e.target.value }))} className={field} />
          </label>
          <label className="text-xs">Năm tuyển sinh
            <input required type="number" min="2000" max="2200" value={form.intakeYear} onChange={(e) => setForm((p) => ({ ...p, intakeYear: e.target.value }))} className={field} />
          </label>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Đóng</button>
            <button disabled={saving || !majors.length} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">
              {saving ? 'Đang lưu...' : 'Lưu lớp'}
            </button>
          </div>
        </form>
      )}

      <div className="p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm mã lớp, tên lớp hoặc ngành..." className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface-container-low text-sm" />
        </div>
        <p className="text-xs text-on-surface-variant mt-2">{filtered.length} lớp sinh viên</p>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>
              {['Mã lớp', 'Tên lớp', 'Ngành', 'Khoa', 'Năm tuyển sinh', 'Cố vấn học tập', 'Trạng thái'].map((x) => (
                <th key={x} className="p-3 text-left whitespace-nowrap">{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center">Đang tải...</td></tr>
            ) : !filtered.length ? (
              <tr><td colSpan={7} className="p-8 text-center text-on-surface-variant">Chưa có lớp sinh viên phù hợp.</td></tr>
            ) : (
              filtered.map((x) => {
                const advisor = advisorByClass.get(String(x.id));
                const isActive = x.status === 'active';
                const editingAdvisor = advisorClassId === String(x.id);
                return (
                  <React.Fragment key={x.id}>
                    <tr className="border-t border-outline-variant/10">
                      <td className="p-3 font-mono font-semibold">{x.classCode}</td>
                      <td className="p-3">{x.className}</td>
                      <td className="p-3">{x.majorCode} · {x.majorName}</td>
                      <td className="p-3">{x.departmentName}</td>
                      <td className="p-3">{x.intakeYear}</td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {advisor ? (
                            <span><span className="font-medium">{advisor.teacherName}</span> <span className="text-xs text-on-surface-variant">{advisor.teacherCode}</span></span>
                          ) : (
                            <span className="text-on-surface-variant">Chưa phân công</span>
                          )}
                          {isActive && (
                            <button
                              onClick={() => (editingAdvisor ? setAdvisorClassId(null) : startAdvisorEdit(x))}
                              className="p-1.5 rounded-lg text-secondary hover:bg-surface-container"
                              title={advisor ? 'Đổi cố vấn học tập' : 'Chỉ định cố vấn học tập'}
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-1 rounded-lg bg-surface-container text-xs">{isActive ? 'Đang hoạt động' : 'Đã lưu trữ'}</span>
                      </td>
                    </tr>
                    {editingAdvisor && (
                      <tr className="bg-surface-container-low/60">
                        <td colSpan={7} className="p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold">Cố vấn học tập của lớp {x.classCode}:</span>
                            <select
                              value={advisorTeacherId}
                              onChange={(e) => setAdvisorTeacherId(e.target.value)}
                              className="min-w-[260px] p-2.5 rounded-lg bg-surface-container-lowest text-sm border border-outline-variant/30"
                              aria-label="Chọn giảng viên cố vấn"
                            >
                              <option value="">Chọn giảng viên đang công tác</option>
                              {teacherOptionsFor(x).map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.teacherCode} · {t.fullName}{t.department === x.departmentName ? ' (cùng khoa)' : ` (${t.department})`}
                                </option>
                              ))}
                            </select>
                            <button
                              disabled={advisorBusy || !advisorTeacherId}
                              onClick={() => void saveAdvisor(x)}
                              className="px-3 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50"
                            >
                              {advisorBusy ? 'Đang lưu...' : advisor ? 'Đổi cố vấn' : 'Chỉ định'}
                            </button>
                            {advisor && (
                              <button disabled={advisorBusy} onClick={() => void endAdvisor(x)} className="px-3 py-2 rounded-lg text-error hover:bg-error-container text-sm disabled:opacity-50">
                                Kết thúc phân công
                              </button>
                            )}
                            <button onClick={() => setAdvisorClassId(null)} className="px-3 py-2 rounded-lg bg-surface-container text-sm">Hủy</button>
                          </div>
                          {!teachers.length && <p className="mt-2 text-[11px] text-error">Chưa có giảng viên đang công tác để chỉ định.</p>}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
