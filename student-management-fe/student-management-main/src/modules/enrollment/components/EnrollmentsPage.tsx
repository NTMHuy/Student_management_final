'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { apiRequest } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  Candidate,
  ENROLLMENT_STATUS_LABEL,
  EnrollmentRow,
  SECTION_STATUS_LABEL,
  SectionSummary,
  occupiesCapacity,
} from '../types';

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const allowedEnrollmentStatuses = (status: string) => {
  if (status === 'registered') return ['registered', 'active', 'withdrawn'];
  if (status === 'active') return ['active', 'withdrawn', 'completed', 'failed'];
  return [status];
};

export default function EnrollmentsPage() {
  const { role, isLoading: authLoading } = useAuth();
  const [sections, setSections] = useState<SectionSummary[]>([]);
  const [selected, setSelected] = useState('');
  const [roster, setRoster] = useState<EnrollmentRow[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const active = useMemo(() => sections.find((s) => s.id === selected), [sections, selected]);
  const occupied = roster.filter((r) => occupiesCapacity(r.status)).length;
  const isOpen = active?.status === 'open';

  const loadSections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<SectionSummary[]>(API_ENDPOINTS.courseSections);
      setSections(data);
      setSelected((prev) => (data.some((s) => s.id === prev) ? prev : data[0]?.id ?? ''));
    } catch (e) {
      setError(errorText(e, 'Không thể tải danh sách lớp học phần.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRoster = useCallback(async () => {
    if (!selected) {
      setRoster([]);
      return;
    }
    setRosterLoading(true);
    try {
      setRoster(await apiRequest<EnrollmentRow[]>(`${API_ENDPOINTS.enrollments}?courseSectionId=${selected}`));
    } catch (e) {
      setError(errorText(e, 'Không thể tải danh sách sinh viên của lớp học phần.'));
    } finally {
      setRosterLoading(false);
    }
  }, [selected]);

  const loadCandidates = useCallback(async () => {
    if (!selected) return;
    setCandidateLoading(true);
    setCandidates([]);
    try {
      setCandidates(
        await apiRequest<Candidate[]>(
          `${API_ENDPOINTS.enrollments}/eligible?courseSectionId=${selected}&search=${encodeURIComponent(search)}`,
        ),
      );
    } catch (e) {
      // 409: lớp chưa mở đăng ký hoặc đã đủ sĩ số — hiển thị nguyên văn thông báo của máy chủ.
      setError(errorText(e, 'Không thể tải danh sách sinh viên đủ điều kiện.'));
    } finally {
      setCandidateLoading(false);
    }
  }, [selected, search]);

  useEffect(() => {
    if (role === 'admin') void loadSections();
  }, [role, loadSections]);
  useEffect(() => {
    setShowAdd(false);
    void loadRoster();
  }, [loadRoster]);
  useEffect(() => {
    if (showAdd) void loadCandidates();
  }, [showAdd, loadCandidates]);

  const run = async (id: string, action: () => Promise<unknown>, fallback: string) => {
    setBusyId(id);
    setError('');
    try {
      await action();
      await loadRoster();
      if (showAdd) await loadCandidates();
    } catch (e) {
      setError(errorText(e, fallback));
    } finally {
      setBusyId(null);
    }
  };

  const add = (studentId: number) =>
    run(
      `add-${studentId}`,
      () =>
        apiRequest(API_ENDPOINTS.enrollments, {
          method: 'POST',
          body: { studentId, courseSectionId: Number(selected) },
        }),
      'Không thể thêm sinh viên vào lớp học phần.',
    );

  const changeStatus = (row: EnrollmentRow, status: string) =>
    run(
      row.id,
      () =>
        apiRequest(`${API_ENDPOINTS.enrollments}/${row.id}/status?status=${status.toUpperCase()}`, {
          method: 'PATCH',
        }),
      'Không thể đổi trạng thái đăng ký.',
    );

  const remove = (row: EnrollmentRow) => {
    if (!window.confirm(`Xoá đăng ký của ${row.studentName} (${row.studentCode}) khỏi lớp ${row.sectionCode}?`)) return;
    void run(
      row.id,
      () => apiRequest(`${API_ENDPOINTS.enrollments}/${row.id}`, { method: 'DELETE' }),
      'Không thể xoá đăng ký. Sinh viên có thể đã có điểm danh hoặc điểm số; hãy đổi trạng thái sang "Đã rút".',
    );
  };

  if (authLoading) return <p className="text-sm">Đang tải...</p>;
  if (role !== 'admin') {
    return (
      <p role="alert" className="rounded-xl bg-error-container p-4 text-sm text-error">
        Chỉ quản trị viên được truy cập trang này.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-primary">Đăng ký học phần</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Thêm, đổi trạng thái hoặc xoá sinh viên trong bất kỳ lớp học phần nào.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-error">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-sm">Đang tải lớp học phần...</p>
      ) : !sections.length ? (
        <p className="rounded-xl bg-surface-container-low p-5 text-sm">
          Chưa có lớp học phần nào. Hãy tạo lớp học phần trước khi đăng ký sinh viên.
        </p>
      ) : (
        <>
          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4 flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[280px] text-xs font-semibold">
              Lớp học phần
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="mt-1 block w-full rounded-xl bg-surface-container-low p-3 text-sm"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sectionCode} · {s.subjectName} · {s.semesterName} · {SECTION_STATUS_LABEL[s.status] ?? s.status}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => void loadRoster()}
              className="flex items-center gap-2 rounded-xl bg-surface-container px-3 py-3 text-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Làm mới
            </button>
            <button
              onClick={() => setShowAdd((v) => !v)}
              disabled={!isOpen}
              title={isOpen ? '' : 'Chỉ lớp đang mở đăng ký mới được thêm sinh viên'}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm text-on-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <UserPlus className="w-4 h-4" />
              {showAdd ? 'Đóng thêm sinh viên' : 'Thêm sinh viên'}
            </button>
          </div>

          {active && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/20 bg-surface-container-lowest px-3 py-2">
                <Users className="w-4 h-4 text-primary" />
                Sĩ số: <b>{occupied}</b>/{active.capacity}
              </span>
              <span className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest px-3 py-2">
                Trạng thái lớp: <b>{SECTION_STATUS_LABEL[active.status] ?? active.status}</b>
              </span>
              {!isOpen && (
                <span className="text-xs text-on-surface-variant">
                  Chỉ thêm được sinh viên khi lớp đang mở đăng ký. Đổi trạng thái lớp ở trang Lớp học phần.
                </span>
              )}
            </div>
          )}

          {showAdd && (
            <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4 flex flex-col gap-3">
              <div>
                <h2 className="font-semibold">Thêm sinh viên vào lớp học phần</h2>
                <p className="text-xs text-on-surface-variant mt-1">
                  Chỉ hiển thị sinh viên đang học, chưa đăng ký lớp này và thuộc ngành áp dụng môn học.
                </p>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-outline" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã sinh viên, họ tên hoặc mã lớp..."
                  className="w-full rounded-xl bg-surface-container-low py-2.5 pl-9 pr-3 text-sm"
                />
              </div>
              {candidateLoading ? (
                <p className="text-sm">Đang tìm sinh viên...</p>
              ) : !candidates.length ? (
                <p className="text-sm text-on-surface-variant">
                  Không có sinh viên phù hợp hoặc tất cả đã được đăng ký.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-container-low">
                      <tr>
                        {['Mã sinh viên', 'Họ tên', 'Lớp sinh viên', 'Ngành', ''].map((h) => (
                          <th key={h} className="p-3 text-left whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {candidates.map((c) => (
                        <tr key={c.studentId} className="border-t border-outline-variant/10">
                          <td className="p-3 font-mono">{c.studentCode}</td>
                          <td className="p-3 font-medium">{c.fullName}</td>
                          <td className="p-3">
                            {c.classCode} · {c.className}
                          </td>
                          <td className="p-3">{c.majorName}</td>
                          <td className="p-3">
                            <button
                              disabled={busyId !== null}
                              onClick={() => void add(c.studentId)}
                              className="rounded-lg bg-primary px-3 py-2 text-xs text-on-primary disabled:opacity-50"
                            >
                              {busyId === `add-${c.studentId}` ? 'Đang thêm...' : 'Thêm vào lớp'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest overflow-hidden">
            <div className="p-4 border-b border-outline-variant/20">
              <h2 className="font-semibold">Danh sách sinh viên</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                {active?.sectionCode} · {active?.subjectName}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-container-low">
                  <tr>
                    {['Mã sinh viên', 'Họ tên', 'Trạng thái đăng ký', ''].map((h) => (
                      <th key={h} className="p-3 text-left whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rosterLoading ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center">
                        Đang tải...
                      </td>
                    </tr>
                  ) : roster.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-on-surface-variant">
                        Chưa có sinh viên đăng ký lớp học phần này.
                      </td>
                    </tr>
                  ) : (
                    roster.map((r) => (
                      <tr key={r.id} className="border-t border-outline-variant/10">
                        <td className="p-3 font-mono">{r.studentCode}</td>
                        <td className="p-3 font-medium">{r.studentName}</td>
                        <td className="p-3">
                          <select
                            value={r.status}
                            disabled={busyId === r.id || ['withdrawn', 'completed', 'failed'].includes(r.status)}
                            onChange={(e) => void changeStatus(r, e.target.value)}
                            className="rounded-lg bg-surface-container-low p-2 text-sm disabled:opacity-60"
                            aria-label={`Trạng thái đăng ký của ${r.studentName}`}
                          >
                            {allowedEnrollmentStatuses(r.status).map((value) => (
                              <option key={value} value={value}>
                                {ENROLLMENT_STATUS_LABEL[value]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3">
                          <button
                            disabled={busyId === r.id || r.status !== 'registered'}
                            onClick={() => remove(r)}
                            className="p-2 rounded-lg text-error hover:bg-error-container disabled:opacity-50"
                            title={r.status === 'registered' ? 'Xoá đăng ký nhầm' : 'Chỉ đăng ký chưa bắt đầu mới được xoá; hãy chuyển trạng thái nếu cần'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
