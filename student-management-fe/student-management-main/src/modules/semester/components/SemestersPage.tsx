'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/AuthContext';
import { CalendarDays, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  Semester,
  SemesterStatus,
  SEMESTER_STATUS_LABEL,
  errorMessage,
} from '@/modules/course-section/types';

interface FormState {
  academicYear: string;
  termNumber: string;
  name: string;
  startDate: string;
  endDate: string;
  status: SemesterStatus;
}

const emptyForm: FormState = {
  academicYear: '',
  termNumber: '1',
  name: '',
  startDate: '',
  endDate: '',
  status: 'planned',
};

export default function SemestersPage() {
  const { role } = useAuth();
  const [items, setItems] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await apiRequest<Semester[]>(API_ENDPOINTS.semesters));
    } catch (e) {
      setError(errorMessage(e, 'Không thể tải danh sách học kỳ.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === 'admin') void load();
  }, [role, load]);

  if (role !== 'admin') {
    return (
      <p className="rounded-xl bg-surface-container-low p-4 text-sm">
        Chỉ quản trị viên mới được quản lý học kỳ.
      </p>
    );
  }

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const startEdit = (s: Semester) => {
    setEditingId(s.id);
    setForm({
      academicYear: s.academicYear,
      termNumber: String(s.termNumber),
      name: s.name,
      startDate: s.startDate,
      endDate: s.endDate,
      status: s.status,
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.endDate < form.startDate) {
      setError('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
      return;
    }
    setSaving(true);
    try {
      const body = {
        academicYear: form.academicYear.trim(),
        termNumber: Number(form.termNumber),
        name: form.name.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        status: form.status,
      };
      await apiRequest(
        editingId ? `${API_ENDPOINTS.semesters}/${editingId}` : API_ENDPOINTS.semesters,
        { method: editingId ? 'PUT' : 'POST', body },
      );
      setOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Không thể lưu học kỳ.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Semester) => {
    if (!confirm(`Xoá học kỳ ${s.name} (${s.academicYear})? Chỉ xoá được khi chưa có lớp học phần.`)) return;
    setError('');
    try {
      await apiRequest(`${API_ENDPOINTS.semesters}/${s.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Không thể xoá học kỳ. Học kỳ có thể đang có lớp học phần.'));
    }
  };

  const input = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Quản lý học kỳ</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Học kỳ là khung thời gian để mở các lớp học phần.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="px-3 py-2.5 rounded-xl bg-surface-container text-sm flex gap-2 items-center">
            <RotateCcw className="w-4 h-4" />Làm mới
          </button>
          <button onClick={startCreate} className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm flex gap-2 items-center">
            <Plus className="w-4 h-4" />Thêm học kỳ
          </button>
        </div>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm">{error}</p>}

      {open && (
        <form onSubmit={save} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs">Năm học
            <input required pattern="\d{4}-\d{4}" maxLength={9} placeholder="2026-2027" value={form.academicYear}
              onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))} className={input} />
          </label>
          <label className="text-xs">Học kỳ số
            <select value={form.termNumber} onChange={(e) => setForm((p) => ({ ...p, termNumber: e.target.value }))} className={input}>
              <option value="1">Học kỳ 1</option>
              <option value="2">Học kỳ 2</option>
              <option value="3">Học kỳ hè (3)</option>
            </select>
          </label>
          <label className="text-xs">Tên học kỳ
            <input required maxLength={100} placeholder="Học kỳ 1 năm học 2026-2027" value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={input} />
          </label>
          <label className="text-xs">Trạng thái
            <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as SemesterStatus }))} className={input}>
              {(Object.keys(SEMESTER_STATUS_LABEL) as SemesterStatus[]).map((k) => (
                <option key={k} value={k}>{SEMESTER_STATUS_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">Ngày bắt đầu
            <input required type="date" value={form.startDate}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className={input} />
          </label>
          <label className="text-xs">Ngày kết thúc
            <input required type="date" value={form.endDate}
              onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} className={input} />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Huỷ</button>
            <button disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">
              {saving ? 'Đang lưu...' : editingId ? 'Cập nhật học kỳ' : 'Lưu học kỳ'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>{['Năm học', 'Học kỳ', 'Tên', 'Thời gian', 'Trạng thái', ''].map((x) => <th key={x} className="p-3 text-left">{x}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center">Đang tải...</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={6} className="p-8 text-center text-on-surface-variant">
                <CalendarDays className="w-6 h-6 mx-auto mb-2" />Chưa có học kỳ. Hãy tạo học kỳ trước khi mở lớp học phần.
              </td></tr>
            ) : items.map((s) => (
              <tr key={s.id} className="border-t border-outline-variant/10">
                <td className="p-3 font-mono font-semibold">{s.academicYear}</td>
                <td className="p-3">HK{s.termNumber}</td>
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3">{s.startDate} → {s.endDate}</td>
                <td className="p-3">{SEMESTER_STATUS_LABEL[s.status] ?? s.status}</td>
                <td className="p-3 whitespace-nowrap">
                  <button onClick={() => startEdit(s)} className="p-2 rounded-lg hover:bg-surface-container" title="Sửa học kỳ"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => void remove(s)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xoá học kỳ"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
