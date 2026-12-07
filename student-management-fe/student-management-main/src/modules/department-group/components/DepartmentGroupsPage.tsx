'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/AuthContext';
import { Layers, Pencil, Plus, RotateCcw, Trash2, UserMinus, Users, X } from 'lucide-react';
import type {
  DepartmentGroup, DepartmentOption, GroupFormState, GroupSubject, GroupTeacher,
} from '../types';

const emptyForm: GroupFormState = { departmentId: '', groupCode: '', name: '', description: '', status: 'ACTIVE' };
const msg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const input = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';

export default function DepartmentGroupsPage() {
  const { role, isLoading: authLoading } = useAuth();
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [groups, setGroups] = useState<DepartmentGroup[]>([]);
  const [teachers, setTeachers] = useState<GroupTeacher[]>([]);
  const [subjects, setSubjects] = useState<GroupSubject[]>([]);
  const [filterDept, setFilterDept] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentGroup | null>(null);
  const [form, setForm] = useState<GroupFormState>(emptyForm);
  const [addTeacherId, setAddTeacherId] = useState('');
  const [addSubjectId, setAddSubjectId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [d, g, t, s] = await Promise.all([
        apiRequest<DepartmentOption[]>(API_ENDPOINTS.departments),
        apiRequest<DepartmentGroup[]>(API_ENDPOINTS.departmentGroups),
        apiRequest<GroupTeacher[]>(API_ENDPOINTS.teachers),
        apiRequest<GroupSubject[]>(API_ENDPOINTS.subjects),
      ]);
      setDepartments(d); setGroups(g); setTeachers(t); setSubjects(s);
    } catch (e) {
      setError(msg(e, 'Không thể tải dữ liệu tổ bộ môn.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (role === 'admin') void load(); else setLoading(false); }, [role, load]);
  // Chọn một tổ thì cuộn xuống khung quản lý thành viên / tổ trưởng để người dùng thấy ngay.
  useEffect(() => {
    if (selectedId != null) document.getElementById('group-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selectedId]);

  const visible = useMemo(
    () => groups.filter(g => !filterDept || String(g.departmentId) === filterDept),
    [groups, filterDept],
  );
  const selected = groups.find(g => g.id === selectedId) ?? null;
  const members = selected ? teachers.filter(t => t.groupId === selected.id) : [];
  const teacherCandidates = selected
    ? teachers.filter(t => t.departmentId === selected.departmentId && t.status === 'active' && (t.groupId == null))
    : [];
  const groupSubjects = selected ? subjects.filter(s => s.groupId === selected.id) : [];
  const subjectCandidates = selected
    ? subjects.filter(s => s.departmentId === selected.departmentId && s.groupId == null)
    : [];

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true); setError('');
    try { await action(); await load(); } catch (e) { setError(msg(e, fallback)); } finally { setBusy(false); }
  };

  const startCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, departmentId: filterDept });
    setFormOpen(true);
  };
  const startEdit = (g: DepartmentGroup) => {
    setEditing(g);
    setForm({ departmentId: String(g.departmentId), groupCode: g.groupCode, name: g.name, description: g.description ?? '', status: g.status });
    setFormOpen(true);
  };
  const closeForm = () => { setFormOpen(false); setEditing(null); setForm(emptyForm); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (editing) {
        // PUT ghi đè tổ trưởng: luôn gửi lại tổ trưởng hiện tại để không bị bỏ chỉ định ngoài ý muốn.
        await apiRequest(`${API_ENDPOINTS.departmentGroups}/${editing.id}`, {
          method: 'PUT',
          body: { groupCode: form.groupCode, name: form.name, description: form.description, status: form.status, headTeacherId: editing.headTeacherId },
        });
      } else {
        const created = await apiRequest<DepartmentGroup>(API_ENDPOINTS.departmentGroups, {
          method: 'POST',
          body: { departmentId: Number(form.departmentId), groupCode: form.groupCode, name: form.name, description: form.description },
        });
        setSelectedId(created.id);
      }
      closeForm();
    }, 'Không thể lưu tổ bộ môn.');
  };

  const removeGroup = (g: DepartmentGroup) => {
    if (!confirm(`Xóa tổ bộ môn ${g.name}? Chỉ xóa được khi tổ không còn giảng viên và môn học.`)) return;
    void run(async () => {
      await apiRequest(`${API_ENDPOINTS.departmentGroups}/${g.id}`, { method: 'DELETE' });
      if (selectedId === g.id) setSelectedId(null);
    }, 'Không thể xóa tổ bộ môn.');
  };

  const setHead = (g: DepartmentGroup, headTeacherId: number | null) => run(
    () => apiRequest(`${API_ENDPOINTS.departmentGroups}/${g.id}`, {
      method: 'PUT',
      body: { groupCode: g.groupCode, name: g.name, description: g.description ?? '', status: g.status, headTeacherId },
    }),
    'Không thể cập nhật tổ trưởng.',
  );

  const member = (kind: 'teachers' | 'subjects', id: string, add: boolean) => {
    if (!selected) return;
    void run(async () => {
      await apiRequest(`${API_ENDPOINTS.departmentGroups}/${selected.id}/${kind}/${id}`, { method: add ? 'PUT' : 'DELETE' });
      if (add) { setAddTeacherId(''); setAddSubjectId(''); }
    }, add ? 'Không thể thêm vào tổ bộ môn.' : 'Không thể gỡ khỏi tổ bộ môn.');
  };

  if (authLoading) return <p className="p-6 text-sm">Đang tải...</p>;
  if (role !== 'admin') return <p role="alert" className="p-6 rounded-xl bg-error-container text-error text-sm">Chỉ quản trị viên được quản lý tổ bộ môn.</p>;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Quản lý tổ bộ môn</h1>
          <p className="text-sm text-on-surface-variant mt-1">Tổ bộ môn thuộc khoa. Môn học đã giao cho tổ chỉ được phân công cho giảng viên của tổ đó.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="px-3 py-2.5 rounded-xl bg-surface-container text-sm flex gap-2 items-center"><RotateCcw className="w-4 h-4" />Làm mới</button>
          <button onClick={() => (formOpen ? closeForm() : startCreate())} className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm flex gap-2 items-center"><Plus className="w-4 h-4" />Thêm tổ bộ môn</button>
        </div>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm">{error}</p>}

      <div className="flex items-center gap-3">
        <label htmlFor="grp-dept" className="text-xs font-semibold">Khoa</label>
        <select id="grp-dept" value={filterDept} onChange={e => setFilterDept(e.target.value)} className="px-3 py-2 rounded-xl bg-surface-container-low text-sm">
          <option value="">Tất cả khoa</option>
          {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {formOpen && (
        <form onSubmit={submit} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <h2 className="sm:col-span-2 font-semibold">{editing ? `Sửa tổ ${editing.name}` : 'Thêm tổ bộ môn'}</h2>
          <label className="text-xs">Khoa
            <select required disabled={!!editing} value={form.departmentId} onChange={e => setForm(p => ({ ...p, departmentId: e.target.value }))} className={input}>
              <option value="">Chọn khoa</option>
              {departments.filter(d => d.status === 'active' || String(d.id) === form.departmentId).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label className="text-xs">Mã tổ
            <input required maxLength={20} value={form.groupCode} onChange={e => setForm(p => ({ ...p, groupCode: e.target.value }))} placeholder="VD: TBM-PM" className={input} />
          </label>
          <label className="text-xs">Tên tổ
            <input required maxLength={150} value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Tổ Phần mềm" className={input} />
          </label>
          {editing && (
            <label className="text-xs">Trạng thái
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as GroupFormState['status'] }))} className={input}>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="INACTIVE">Ngừng hoạt động</option>
              </select>
            </label>
          )}
          <label className="text-xs sm:col-span-2">Mô tả
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className={input} />
          </label>
          {!editing && (
            <p className="sm:col-span-2 text-[11px] text-on-surface-variant">
              Tổ trưởng được chỉ định sau khi tạo tổ: thêm giảng viên vào tổ, rồi chọn tổ trưởng trong khung quản lý thành viên hiện ra bên dưới.
            </p>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={closeForm} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Hủy</button>
            <button disabled={busy} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">{busy ? 'Đang lưu...' : 'Lưu tổ bộ môn'}</button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>{['Mã tổ', 'Tên tổ', 'Khoa', 'Tổ trưởng', 'Giảng viên', 'Môn học', 'Trạng thái', ''].map(x => <th key={x} className="p-3 text-left">{x}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="p-8 text-center">Đang tải...</td></tr>
              : !visible.length ? <tr><td colSpan={8} className="p-8 text-center text-on-surface-variant">Chưa có tổ bộ môn{filterDept ? ' trong khoa này' : ''}.</td></tr>
              : visible.map(g => (
                <tr key={g.id} className={`border-t border-outline-variant/10 cursor-pointer ${selectedId === g.id ? 'bg-primary-container/20' : ''}`} onClick={() => setSelectedId(g.id)}>
                  <td className="p-3 font-mono font-semibold">{g.groupCode}</td>
                  <td className="p-3 font-medium">{g.name}</td>
                  <td className="p-3">{g.departmentName}</td>
                  <td className="p-3">{g.headTeacherName || <span className="text-on-surface-variant">Chưa chỉ định</span>}</td>
                  <td className="p-3">{g.teacherCount}</td>
                  <td className="p-3">{g.subjectCount}</td>
                  <td className="p-3">{g.status === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng hoạt động'}</td>
                  <td className="p-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setSelectedId(g.id)} className="p-2 rounded-lg text-secondary hover:bg-surface-container" title="Quản lý giảng viên, môn học và tổ trưởng"><Users className="w-4 h-4" /></button>
                    <button onClick={() => startEdit(g)} className="p-2 rounded-lg hover:bg-surface-container" title="Sửa tổ"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => removeGroup(g)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xóa tổ"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <section id="group-detail" className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold flex items-center gap-2"><Layers className="w-5 h-5" />{selected.groupCode} · {selected.name}</h2>
              <p className="text-xs text-on-surface-variant mt-1">{selected.departmentName} · {members.length} giảng viên · {groupSubjects.length} môn học</p>
            </div>
            <button onClick={() => setSelectedId(null)} aria-label="Đóng" className="p-2 rounded-lg hover:bg-surface-container"><X className="w-4 h-4" /></button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Giảng viên trong tổ</h3>
              <label className="text-xs">Tổ trưởng
                <select disabled={busy || !members.length} value={selected.headTeacherId ?? ''} onChange={e => void setHead(selected, e.target.value ? Number(e.target.value) : null)} className={input}>
                  <option value="">Chưa chỉ định</option>
                  {members.filter(t => t.status === 'active').map(t => <option key={t.id} value={t.id}>{t.teacherCode} · {t.fullName}</option>)}
                </select>
              </label>
              <ul className="divide-y divide-outline-variant/10 rounded-xl border border-outline-variant/20">
                {!members.length ? <li className="p-3 text-sm text-on-surface-variant">Tổ chưa có giảng viên. Hãy thêm giảng viên ở ô bên dưới, sau đó chọn tổ trưởng.</li>
                  : members.map(t => (
                    <li key={t.id} className="p-3 flex items-center justify-between gap-2 text-sm">
                      <span><span className="font-mono">{t.teacherCode}</span> · {t.fullName}{selected.headTeacherId === Number(t.id) && <b className="ml-2 text-xs text-secondary">Tổ trưởng</b>}</span>
                      <button disabled={busy} onClick={() => member('teachers', t.id, false)} className="p-1.5 rounded-lg text-error hover:bg-error-container" title="Gỡ khỏi tổ"><UserMinus className="w-4 h-4" /></button>
                    </li>
                  ))}
              </ul>
              <div className="flex gap-2">
                <select value={addTeacherId} onChange={e => setAddTeacherId(e.target.value)} className="flex-1 p-2.5 rounded-lg bg-surface-container-low text-sm" aria-label="Chọn giảng viên">
                  <option value="">{teacherCandidates.length ? 'Chọn giảng viên cùng khoa chưa có tổ' : 'Không còn giảng viên phù hợp'}</option>
                  {teacherCandidates.map(t => <option key={t.id} value={t.id}>{t.teacherCode} · {t.fullName}</option>)}
                </select>
                <button disabled={busy || !addTeacherId || selected.status !== 'ACTIVE'} onClick={() => member('teachers', addTeacherId, true)} className="px-3 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">Thêm</button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Môn học do tổ phụ trách</h3>
              <ul className="divide-y divide-outline-variant/10 rounded-xl border border-outline-variant/20">
                {!groupSubjects.length ? <li className="p-3 text-sm text-on-surface-variant">Tổ chưa phụ trách môn học nào.</li>
                  : groupSubjects.map(s => (
                    <li key={s.id} className="p-3 flex items-center justify-between gap-2 text-sm">
                      <span><span className="font-mono">{s.subjectCode}</span> · {s.name}</span>
                      <button disabled={busy} onClick={() => member('subjects', s.id, false)} className="p-1.5 rounded-lg text-error hover:bg-error-container" title="Gỡ khỏi tổ"><Trash2 className="w-4 h-4" /></button>
                    </li>
                  ))}
              </ul>
              <div className="flex gap-2">
                <select value={addSubjectId} onChange={e => setAddSubjectId(e.target.value)} className="flex-1 p-2.5 rounded-lg bg-surface-container-low text-sm" aria-label="Chọn môn học">
                  <option value="">{subjectCandidates.length ? 'Chọn môn học cùng khoa chưa có tổ' : 'Không còn môn học phù hợp'}</option>
                  {subjectCandidates.map(s => <option key={s.id} value={s.id}>{s.subjectCode} · {s.name}</option>)}
                </select>
                <button disabled={busy || !addSubjectId || selected.status !== 'ACTIVE'} onClick={() => member('subjects', addSubjectId, true)} className="px-3 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">Thêm</button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
