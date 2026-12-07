'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { Plus, Search, RotateCcw, Trash2, Pencil, X, Save } from 'lucide-react';

interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  studentClassId: number;
  studentClassCode: string;
  studentClassName: string;
  majorName: string;
  email: string;
  phone: string;
  notes?: string | null;
  status: 'active' | 'suspended' | 'transferred' | 'graduated' | 'archived';
}
interface StudentClass {
  id: string;
  classCode: string;
  className: string;
  majorName: string;
}
interface StudentFormState {
  fullName: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  studentClassId: string;
  email: string;
  phone: string;
  notes: string;
  status: Student['status'];
}

const EMPTY_FORM: StudentFormState = {
  fullName: '',
  dateOfBirth: '',
  gender: 'male',
  studentClassId: '',
  email: '',
  phone: '',
  notes: '',
  status: 'active',
};

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<StudentClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [studentRows, classRows] = await Promise.all([
        apiRequest<Student[]>('/api/students'),
        apiRequest<StudentClass[]>('/api/student-classes'),
      ]);
      setStudents(studentRows);
      setClasses(classRows);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu sinh viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    if (!query) return students;
    return students.filter((student) =>
      [
        student.studentCode,
        student.fullName,
        student.studentClassCode,
        student.studentClassName,
        student.majorName,
        student.email,
      ].join(' ').toLocaleLowerCase('vi').includes(query),
    );
  }, [students, search]);

  const closeForm = () => {
    setFormOpen(false);
    setEditingStudent(null);
    setForm(EMPTY_FORM);
  };

  const startCreate = () => {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const startEdit = (student: Student) => {
    setEditingStudent(student);
    setForm({
      fullName: student.fullName,
      dateOfBirth: student.dateOfBirth,
      gender: student.gender,
      studentClassId: String(student.studentClassId),
      email: student.email ?? '',
      phone: student.phone ?? '',
      notes: student.notes ?? '',
      status: student.status,
    });
    setFormOpen(true);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.studentClassId) {
      setError('Vui lòng chọn lớp sinh viên.');
      return;
    }

    setSaving(true);
    setError('');
    const payload = {
      ...form,
      fullName: form.fullName.trim(),
      studentClassId: Number(form.studentClassId),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      notes: form.notes.trim() || null,
    };

    try {
      if (editingStudent) {
        await apiRequest<Student>(`/api/students/${encodeURIComponent(editingStudent.id)}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await apiRequest<Student>('/api/students', { method: 'POST', body: payload });
      }
      closeForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu hồ sơ sinh viên.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (student: Student) => {
    setError('');
    try {
      const id = encodeURIComponent(student.id);
      const check = await apiRequest<{
        canDelete: boolean;
        enrollmentCount: number;
        universityAttendanceCount: number;
        universityGradeCount: number;
        legacyAttendanceCount: number;
        legacyGradeCount: number;
        classLeadershipCount: number;
        message: string;
      }>(`/api/students/${id}/deletion-check`);
      const details = [
        `Đăng ký học phần: ${check.enrollmentCount}`,
        `Điểm danh đại học: ${check.universityAttendanceCount}`,
        `Điểm đại học: ${check.universityGradeCount}`,
        `Điểm danh dữ liệu cũ: ${check.legacyAttendanceCount}`,
        `Điểm dữ liệu cũ: ${check.legacyGradeCount}`,
        `Vai trò lớp: ${check.classLeadershipCount}`,
      ].join('\\n');
      const action = check.canDelete ? 'XÓA VĨNH VIỄN' : 'LƯU TRỮ HỒ SƠ';
      if (!window.confirm(`${action} sinh viên ${student.fullName} ( ${student.studentCode} )?\\n\\n${details}\\n\\n${check.message}`)) return;
      const result = await apiRequest<{ deleted: boolean; archived: boolean; message: string }>(
        `/api/students/${id}`, { method: 'DELETE' },
      );
      window.alert(result.message);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể xử lý hồ sơ sinh viên.');
    }
  };

  const updateForm = <K extends keyof StudentFormState>(key: K, value: StudentFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary sm:text-3xl">Quản lý sinh viên</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Quản lý hồ sơ cá nhân, ngành và lớp sinh viên.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-surface-container px-3 py-2.5 text-sm disabled:opacity-50">
            <RotateCcw className="h-4 w-4" /> Làm mới
          </button>
          <button type="button" onClick={startCreate}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm text-on-primary">
            <Plus className="h-4 w-4" /> Thêm sinh viên
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-error">{error}</p>}

      {formOpen && (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-center justify-between sm:col-span-2 lg:col-span-3">
            <h2 className="font-semibold">{editingStudent ? 'Chỉnh sửa hồ sơ sinh viên' : 'Thêm sinh viên mới'}</h2>
            <button type="button" onClick={closeForm} aria-label="Đóng biểu mẫu" className="rounded-lg p-2 hover:bg-surface-container">
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="text-xs font-medium">Họ và tên *
            <input required maxLength={100} value={form.fullName} onChange={(e) => updateForm('fullName', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm" />
          </label>
          <label className="text-xs font-medium">Ngày sinh *
            <input required type="date" max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth}
              onChange={(e) => updateForm('dateOfBirth', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm" />
          </label>
          <label className="text-xs font-medium">Giới tính *
            <select value={form.gender} onChange={(e) => updateForm('gender', e.target.value as StudentFormState['gender'])}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm">
              <option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option>
            </select>
          </label>
          <label className="text-xs font-medium">Lớp sinh viên *
            <select required value={form.studentClassId} onChange={(e) => updateForm('studentClassId', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm">
              <option value="">Chọn lớp sinh viên</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.classCode} · {item.className} ({item.majorName})</option>)}
            </select>
          </label>
          <label className="text-xs font-medium">Email
            <input type="email" maxLength={255} value={form.email} onChange={(e) => updateForm('email', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm" />
          </label>
          <label className="text-xs font-medium">Số điện thoại
            <input maxLength={20} value={form.phone} onChange={(e) => updateForm('phone', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm" />
          </label>
          <label className="text-xs font-medium">Trạng thái
            <select value={form.status} onChange={(e) => updateForm('status', e.target.value as Student['status'])}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm">
              <option value="active">Đang học</option>
              <option value="suspended">Bảo lưu</option>
              <option value="transferred">Đã chuyển</option>\n              <option value="graduated">Đã tốt nghiệp</option>
            </select>
          </label>
          <label className="text-xs font-medium sm:col-span-2 lg:col-span-3">Ghi chú
            <textarea rows={2} value={form.notes} onChange={(e) => updateForm('notes', e.target.value)}
              className="mt-1 block w-full rounded-lg bg-surface-container-low p-2.5 text-sm" />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <button type="button" onClick={closeForm} className="rounded-lg bg-surface-container px-4 py-2 text-sm">Hủy</button>
            <button type="submit" disabled={saving || classes.length === 0}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-on-primary disabled:opacity-50">
              <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : editingStudent ? 'Lưu thay đổi' : 'Tạo sinh viên'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4">
        <div className="relative max-w-lg">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã sinh viên, họ tên, lớp, ngành hoặc email..."
            className="w-full rounded-xl bg-surface-container-low py-2.5 pl-9 pr-3 text-sm" />
        </div>
        <p className="mt-2 text-xs text-on-surface-variant">{filtered.length} sinh viên</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-outline-variant/20 bg-surface-container-lowest">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-low">
            <tr>{['Mã sinh viên', 'Họ và tên', 'Ngày sinh', 'Lớp sinh viên', 'Ngành', 'Email', 'Trạng thái', 'Thao tác'].map((heading) =>
              <th key={heading} className="whitespace-nowrap p-3 text-left">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="p-8 text-center">Đang tải dữ liệu...</td></tr>
              : filtered.length === 0 ? <tr><td colSpan={8} className="p-8 text-center text-on-surface-variant">Chưa có sinh viên phù hợp.</td></tr>
                : filtered.map((student) => (
                  <tr key={student.id} className="border-t border-outline-variant/10">
                    <td className="whitespace-nowrap p-3 font-mono text-xs font-semibold">{student.studentCode}</td>
                    <td className="whitespace-nowrap p-3 font-medium">{student.fullName}</td>
                    <td className="whitespace-nowrap p-3">{student.dateOfBirth}</td>
                    <td className="p-3">{student.studentClassCode} · {student.studentClassName}</td>
                    <td className="p-3">{student.majorName}</td>
                    <td className="p-3">{student.email || '—'}</td>
                    <td className="whitespace-nowrap p-3">
                      {student.status === 'active' ? 'Đang học' : student.status === 'suspended' ? 'Bảo lưu' : student.status === 'transferred' ? 'Đã chuyển' : student.status === 'graduated' ? 'Đã tốt nghiệp' : 'Đã lưu trữ'}
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <div className="flex gap-1">
                        <button type="button" onClick={() => startEdit(student)} disabled={student.status === 'archived'} title="Chỉnh sửa sinh viên" aria-label={`Chỉnh sửa ${student.fullName}`}
                          className="rounded-lg p-2 text-primary hover:bg-surface-container">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => void remove(student)} title="Xóa sinh viên" aria-label={`Xóa ${student.fullName}`}
                          className="rounded-lg p-2 text-error hover:bg-error-container">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
