'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api/client';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';

interface Department {
  id: string;
  departmentCode: string;
  name: string;
  description: string;
  status: string;
  headTeacherId?: string | number | null;
  headTeacherName?: string | null;
}

interface TeacherLite {
  id: string;
  teacherCode: string;
  fullName: string;
  department: string;
  departmentId?: string | number | null;
  status: string;
}

interface DepartmentForm {
  departmentCode: string;
  name: string;
  description: string;
  status: string;
  headTeacherId: string;
}

const emptyForm: DepartmentForm = { departmentCode: '', name: '', description: '', status: 'active', headTeacherId: '' };
const inputClass = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';

const belongsTo = (teacher: TeacherLite, department: Department) =>
  teacher.departmentId != null
    ? String(teacher.departmentId) === String(department.id)
    : teacher.department === department.name;

export default function DepartmentsPage() {
  const [items, setItems] = useState<Department[]>([]);
  const [teachers, setTeachers] = useState<TeacherLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [departments, teacherList] = await Promise.all([
        apiRequest<Department[]>('/api/departments'),
        apiRequest<TeacherLite[]>('/api/teachers').catch(() => [] as TeacherLite[]),
      ]);
      setItems(departments);
      setTeachers(teacherList);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải danh sách khoa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const teacherCountByDepartment = useMemo(() => {
    const counts = new Map<string, number>();
    for (const department of items) {
      counts.set(department.id, teachers.filter((t) => belongsTo(t, department)).length);
    }
    return counts;
  }, [items, teachers]);

  // Trưởng khoa phải là giảng viên đang công tác thuộc chính khoa này.
  const candidates = useMemo(
    () => (editing ? teachers.filter((t) => t.status === 'active' && belongsTo(t, editing)) : []),
    [editing, teachers],
  );
  const currentHeadId = editing?.headTeacherId != null ? String(editing.headTeacherId) : '';
  const currentHeadMissing = !!currentHeadId && !candidates.some((t) => String(t.id) === currentHeadId);

  const startCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setNotice('');
    setOpen(true);
  };

  const startEdit = (department: Department) => {
    setEditing(department);
    setForm({
      departmentCode: department.departmentCode,
      name: department.name,
      description: department.description || '',
      status: department.status || 'active',
      headTeacherId: department.headTeacherId != null ? String(department.headTeacherId) : '',
    });
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editing) {
        const body: Record<string, unknown> = {
          departmentCode: form.departmentCode,
          name: form.name,
          description: form.description,
          status: form.status,
        };
        // Backend giữ nguyên trưởng khoa nếu không gửi headTeacherId; "clearHead" dùng để bỏ chỉ định.
        if (form.headTeacherId !== currentHeadId) {
          if (form.headTeacherId === '') body.clearHead = true;
          else body.headTeacherId = Number(form.headTeacherId);
        }
        await apiRequest(`/api/departments/${editing.id}`, { method: 'PUT', body });
        close();
        setNotice(`Đã lưu khoa ${form.name}.`);
        await load();
      } else {
        const created = await apiRequest<Department>('/api/departments', {
          method: 'POST',
          body: {
            departmentCode: form.departmentCode,
            name: form.name,
            description: form.description,
            status: 'active',
          },
        });
        await load();
        // Khoa mới chưa có giảng viên nên chưa chọn được trưởng khoa: mở luôn form sửa để chọn sau.
        startEdit(created);
        setNotice(`Đã tạo khoa ${created.name}. Hãy thêm giảng viên vào khoa này rồi quay lại chọn trưởng khoa.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu khoa.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (department: Department) => {
    if (!confirm(`Xóa khoa ${department.name}? Chỉ xóa được khi khoa chưa có ngành hoặc dữ liệu liên quan.`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/departments/${department.id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể xóa khoa. Khoa có thể đang được sử dụng.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Quản lý khoa</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Khoa là đơn vị quản lý ngành đào tạo, môn học, tổ bộ môn và giảng viên.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="px-3 py-2.5 rounded-xl bg-surface-container text-sm flex gap-2 items-center">
            <RotateCcw className="w-4 h-4" />Làm mới
          </button>
          <button onClick={() => (open ? close() : startCreate())} className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm flex gap-2 items-center">
            <Plus className="w-4 h-4" />Thêm khoa
          </button>
        </div>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm">{error}</p>}
      {notice && <p role="status" className="p-3 rounded-xl bg-primary-container/20 text-on-surface text-sm">{notice}</p>}

      {open && (
        <form onSubmit={save} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <h2 className="sm:col-span-2 font-semibold">{editing ? `Sửa khoa ${editing.name}` : 'Thêm khoa mới'}</h2>

          <label className="text-xs">Mã khoa
            <input required maxLength={20} value={form.departmentCode}
              onChange={(e) => setForm((p) => ({ ...p, departmentCode: e.target.value }))}
              placeholder="VD: CNTT" className={inputClass} />
          </label>
          <label className="text-xs">Tên khoa
            <input required maxLength={150} value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Khoa Công nghệ thông tin" className={inputClass} />
          </label>
          <label className="text-xs sm:col-span-2">Mô tả
            <textarea value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className={inputClass} />
          </label>

          {editing && (
            <label className="text-xs">Trạng thái
              <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className={inputClass}>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Ngừng hoạt động</option>
              </select>
            </label>
          )}

          <label className={`text-xs ${editing ? '' : 'sm:col-span-2'}`}>Trưởng khoa
            <select
              value={form.headTeacherId}
              disabled={!editing}
              onChange={(e) => setForm((p) => ({ ...p, headTeacherId: e.target.value }))}
              className={`${inputClass} disabled:opacity-60`}
            >
              <option value="">Chưa chỉ định</option>
              {currentHeadMissing && editing && (
                <option value={currentHeadId}>{editing.headTeacherName || `Giảng viên #${currentHeadId}`} (hiện tại)</option>
              )}
              {candidates.map((t) => (
                <option key={t.id} value={t.id}>{t.teacherCode} · {t.fullName}</option>
              ))}
            </select>
            <span className="block mt-1 text-[11px] text-on-surface-variant">
              {!editing && 'Trưởng khoa phải là giảng viên đang công tác thuộc khoa, nên chỉ chọn được sau khi khoa đã có giảng viên. Sau khi lưu, form sẽ mở lại để bạn chọn.'}
              {editing && candidates.length > 0 && 'Chỉ hiển thị giảng viên đang công tác thuộc khoa này. Chọn "Chưa chỉ định" để bỏ trưởng khoa hiện tại.'}
              {editing && candidates.length === 0 && (
                <>Khoa chưa có giảng viên đang công tác. Hãy vào mục <Link href="/teachers" className="underline text-secondary">Giảng viên</Link>, gán giảng viên vào khoa này rồi quay lại.</>
              )}
            </span>
          </label>

          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={close} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Hủy</button>
            <button disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">
              {saving ? 'Đang lưu...' : 'Lưu khoa'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>
              {['Mã khoa', 'Tên khoa', 'Trưởng khoa', 'Giảng viên', 'Mô tả', 'Trạng thái', ''].map((x) => (
                <th key={x} className="p-3 text-left">{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center">Đang tải...</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={7} className="p-8 text-center text-on-surface-variant">Chưa có khoa. Hãy tạo khoa trước khi thêm ngành.</td></tr>
            ) : (
              items.map((d) => (
                <tr key={d.id} className="border-t border-outline-variant/10">
                  <td className="p-3 font-mono font-semibold">{d.departmentCode}</td>
                  <td className="p-3 font-medium">{d.name}</td>
                  <td className="p-3">
                    {d.headTeacherName || (
                      <button onClick={() => startEdit(d)} className="text-secondary underline text-xs">Chưa chỉ định · Chọn trưởng khoa</button>
                    )}
                  </td>
                  <td className="p-3">{teacherCountByDepartment.get(d.id) ?? 0}</td>
                  <td className="p-3">{d.description || '—'}</td>
                  <td className="p-3">{d.status === 'active' ? 'Đang hoạt động' : 'Ngừng hoạt động'}</td>
                  <td className="p-3 whitespace-nowrap">
                    <button onClick={() => startEdit(d)} className="p-2 rounded-lg hover:bg-surface-container" title="Sửa khoa / chọn trưởng khoa">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => void remove(d)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xóa khoa">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
