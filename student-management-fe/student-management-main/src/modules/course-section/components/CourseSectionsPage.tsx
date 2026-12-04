'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/AuthContext';
import { CalendarClock, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  CourseSection,
  Semester,
  SectionStatus,
  SubjectOption,
  SECTION_STATUS_LABEL,
  errorMessage,
} from '../types';
import SessionsPanel from './SessionsPanel';

interface FormState {
  subjectId: string;
  semesterId: string;
  sectionCode: string;
  sectionName: string;
  capacity: string;
  status: SectionStatus;
  attendanceWeight: string;
  processWeight: string;
  midtermWeight: string;
  finalWeight: string;
}

const emptyForm: FormState = {
  subjectId: '',
  semesterId: '',
  sectionCode: '',
  sectionName: '',
  capacity: '40',
  status: 'draft',
  attendanceWeight: '10',
  processWeight: '20',
  midtermWeight: '30',
  finalWeight: '40',
};

const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? 0 : Number(v));

export default function CourseSectionsPage() {
  const { role } = useAuth();
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [sessionsFor, setSessionsFor] = useState<CourseSection | null>(null);

  const loadOptions = useCallback(async () => {
    try {
      const [sem, sub] = await Promise.all([
        apiRequest<Semester[]>(API_ENDPOINTS.semesters),
        apiRequest<SubjectOption[]>(API_ENDPOINTS.subjects),
      ]);
      setSemesters(sem);
      setSubjects(sub);
    } catch (e) {
      setError(errorMessage(e, 'Không thể tải danh sách học kỳ và môn học.'));
    }
  }, []);

  const loadSections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (semesterFilter) params.set('semesterId', semesterFilter);
      if (subjectFilter) params.set('subjectId', subjectFilter);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString();
      setSections(await apiRequest<CourseSection[]>(`${API_ENDPOINTS.courseSections}${qs ? `?${qs}` : ''}`));
    } catch (e) {
      setError(errorMessage(e, 'Không thể tải danh sách lớp học phần.'));
    } finally {
      setLoading(false);
    }
  }, [semesterFilter, subjectFilter, search]);

  useEffect(() => {
    if (role === 'admin') void loadOptions();
  }, [role, loadOptions]);

  useEffect(() => {
    if (role !== 'admin') return;
    const t = window.setTimeout(() => void loadSections(), 250);
    return () => window.clearTimeout(t);
  }, [role, loadSections]);

  const total = useMemo(
    () => num(form.attendanceWeight) + num(form.processWeight) + num(form.midtermWeight) + num(form.finalWeight),
    [form],
  );
  const totalOk = Math.abs(total - 100) < 0.005;

  if (role !== 'admin') {
    return (
      <p className="rounded-xl bg-surface-container-low p-4 text-sm">
        Chỉ quản trị viên mới được quản lý lớp học phần.
      </p>
    );
  }

  const startCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, semesterId: semesterFilter, subjectId: subjectFilter });
    setOpen(true);
  };

  const startEdit = (s: CourseSection) => {
    setEditingId(s.id);
    setForm({
      subjectId: s.subjectId,
      semesterId: s.semesterId,
      sectionCode: s.sectionCode,
      sectionName: s.sectionName,
      capacity: String(s.capacity),
      status: s.status,
      attendanceWeight: s.attendanceWeight,
      processWeight: s.processWeight,
      midtermWeight: s.midtermWeight,
      finalWeight: s.finalWeight,
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!totalOk) {
      setError('Tổng trọng số (chuyên cần + quá trình + giữa kỳ + cuối kỳ) phải bằng 100%.');
      return;
    }
    setSaving(true);
    try {
      const body = {
        subjectId: Number(form.subjectId),
        semesterId: Number(form.semesterId),
        sectionCode: form.sectionCode.trim(),
        sectionName: form.sectionName.trim(),
        capacity: Number(form.capacity),
        attendanceWeight: num(form.attendanceWeight),
        processWeight: num(form.processWeight),
        midtermWeight: num(form.midtermWeight),
        finalWeight: num(form.finalWeight),
        status: form.status,
      };
      await apiRequest(
        editingId ? `${API_ENDPOINTS.courseSections}/${editingId}` : API_ENDPOINTS.courseSections,
        { method: editingId ? 'PUT' : 'POST', body },
      );
      setOpen(false);
      setEditingId(null);
      await loadSections();
    } catch (err) {
      setError(errorMessage(err, 'Không thể lưu lớp học phần.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: CourseSection) => {
    if (!confirm(`Xoá lớp học phần ${s.sectionCode}? Chỉ xoá được khi chưa có buổi học, đăng ký, phân công hoặc điểm.`)) return;
    setError('');
    try {
      await apiRequest(`${API_ENDPOINTS.courseSections}/${s.id}`, { method: 'DELETE' });
      await loadSections();
    } catch (err) {
      setError(errorMessage(err, 'Không thể xoá lớp học phần. Lớp có thể đang có dữ liệu liên quan.'));
    }
  };

  const field = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';
  const setWeight = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [key]: e.target.value }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Quản lý lớp học phần</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Mở lớp theo học kỳ, cấu hình trọng số điểm và xếp lịch buổi học.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadSections()} className="px-3 py-2.5 rounded-xl bg-surface-container text-sm flex gap-2 items-center"><RotateCcw className="w-4 h-4" />Làm mới</button>
          <button onClick={startCreate} className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm flex gap-2 items-center"><Plus className="w-4 h-4" />Thêm lớp học phần</button>
        </div>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm whitespace-pre-line">{error}</p>}

      <div className="p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 flex flex-wrap gap-3 items-end">
        <label className="text-xs min-w-[200px]">Học kỳ
          <select value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)} className={field}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.academicYear})</option>)}
          </select>
        </label>
        <label className="text-xs min-w-[200px]">Môn học
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className={field}>
            <option value="">Tất cả môn học</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.subjectCode} · {s.name}</option>)}
          </select>
        </label>
        <label className="text-xs flex-1 min-w-[200px]">Tìm kiếm
          <span className="relative block">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Mã lớp, tên lớp hoặc tên môn" className={`${field} pl-9`} />
          </span>
        </label>
      </div>

      {open && (
        <form onSubmit={save} className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs">Môn học
            <select required value={form.subjectId} onChange={(e) => setForm((p) => ({ ...p, subjectId: e.target.value }))} className={field}>
              <option value="">Chọn môn học</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.subjectCode} · {s.name}</option>)}
            </select>
          </label>
          <label className="text-xs">Học kỳ
            <select required value={form.semesterId} onChange={(e) => setForm((p) => ({ ...p, semesterId: e.target.value }))} className={field}>
              <option value="">Chọn học kỳ</option>
              {semesters.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.academicYear})</option>)}
            </select>
          </label>
          <label className="text-xs">Mã lớp học phần
            <input required maxLength={30} placeholder="CTDL-01" value={form.sectionCode} onChange={(e) => setForm((p) => ({ ...p, sectionCode: e.target.value }))} className={field} />
          </label>
          <label className="text-xs">Tên lớp (tuỳ chọn)
            <input maxLength={150} value={form.sectionName} onChange={(e) => setForm((p) => ({ ...p, sectionName: e.target.value }))} className={field} />
          </label>
          <label className="text-xs">Sĩ số tối đa
            <input required type="number" min={1} max={1000} value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} className={field} />
          </label>
          <label className="text-xs">Trạng thái
            <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as SectionStatus }))} className={field}>
              {(Object.keys(SECTION_STATUS_LABEL) as SectionStatus[]).map((k) => <option key={k} value={k}>{SECTION_STATUS_LABEL[k]}</option>)}
            </select>
          </label>
          <fieldset className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-surface-container-low">
            <legend className="text-xs font-semibold px-1">Trọng số điểm (%)</legend>
            {([
              ['attendanceWeight', 'Chuyên cần'],
              ['processWeight', 'Quá trình'],
              ['midtermWeight', 'Giữa kỳ'],
              ['finalWeight', 'Cuối kỳ'],
            ] as [keyof FormState, string][]).map(([key, label]) => (
              <label key={key} className="text-xs">{label}
                <input required type="number" min={0} max={100} step="0.01" value={form[key]} onChange={setWeight(key)} className={field} />
              </label>
            ))}
            <p className={`col-span-2 sm:col-span-4 text-xs font-semibold ${totalOk ? 'text-secondary' : 'text-error'}`}>
              Tổng: {Math.round(total * 100) / 100}% {totalOk ? '✓' : '— phải bằng 100%'}
            </p>
          </fieldset>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Huỷ</button>
            <button disabled={saving || !totalOk} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">
              {saving ? 'Đang lưu...' : editingId ? 'Cập nhật lớp học phần' : 'Lưu lớp học phần'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/20">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>{['Mã lớp', 'Môn học', 'Học kỳ', 'Sĩ số', 'Trọng số CC/QT/GK/CK', 'Trạng thái', ''].map((x) => <th key={x} className="p-3 text-left">{x}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center">Đang tải...</td></tr>
            ) : !sections.length ? (
              <tr><td colSpan={7} className="p-8 text-center text-on-surface-variant">Chưa có lớp học phần phù hợp. Hãy tạo học kỳ và môn học trước khi mở lớp.</td></tr>
            ) : sections.map((s) => (
              <tr key={s.id} className="border-t border-outline-variant/10">
                <td className="p-3 font-mono font-semibold">{s.sectionCode}{s.sectionName && <div className="text-xs font-normal text-on-surface-variant">{s.sectionName}</div>}</td>
                <td className="p-3">{s.subjectCode} · {s.subjectName}</td>
                <td className="p-3">{s.semesterName}<div className="text-xs text-on-surface-variant">{s.academicYear}</div></td>
                <td className="p-3">{s.capacity}</td>
                <td className="p-3 font-mono text-xs">{s.attendanceWeight}/{s.processWeight}/{s.midtermWeight}/{s.finalWeight}</td>
                <td className="p-3">{SECTION_STATUS_LABEL[s.status] ?? s.status}</td>
                <td className="p-3 whitespace-nowrap">
                  <button onClick={() => setSessionsFor(s)} className="p-2 rounded-lg hover:bg-surface-container" title="Buổi học"><CalendarClock className="w-4 h-4" /></button>
                  <button onClick={() => startEdit(s)} className="p-2 rounded-lg hover:bg-surface-container" title="Sửa lớp học phần"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => void remove(s)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xoá lớp học phần"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sessionsFor && <SessionsPanel section={sessionsFor} onClose={() => setSessionsFor(null)} />}
    </div>
  );
}
