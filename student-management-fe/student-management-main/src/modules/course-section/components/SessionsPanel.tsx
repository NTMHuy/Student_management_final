'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { Pencil, Plus, Trash2, X, Zap } from 'lucide-react';
import {
  CourseSection,
  CourseSession,
  SessionStatus,
  SESSION_STATUS_LABEL,
  errorMessage,
} from '../types';

interface SessionForm {
  sessionDate: string;
  startTime: string;
  endTime: string;
  room: string;
  status: SessionStatus;
}

const emptyForm: SessionForm = { sessionDate: '', startTime: '07:00', endTime: '09:30', room: '', status: 'scheduled' };
const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

const hhmm = (t: string) => t.slice(0, 5);

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function addDays(iso: string, days: number): string {
  const d = parseDate(iso);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

export default function SessionsPanel({ section, onClose }: { section: CourseSection; onClose: () => void }) {
  const [sessions, setSessions] = useState<CourseSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SessionForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulk, setBulk] = useState({ firstDate: '', count: '15', startTime: '07:00', endTime: '09:30', room: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await apiRequest<CourseSession[]>(
        `${API_ENDPOINTS.courseSessions}?courseSectionId=${section.id}`,
      );
      setSessions([...rows].sort((a, b) =>
        a.sessionDate.localeCompare(b.sessionDate) || a.startTime.localeCompare(b.startTime)));
    } catch (e) {
      setError(errorMessage(e, 'Không thể tải danh sách buổi học.'));
    } finally {
      setLoading(false);
    }
  }, [section.id]);

  useEffect(() => { void load(); }, [load]);

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const startEdit = (s: CourseSession) => {
    setEditingId(s.id);
    setForm({ sessionDate: s.sessionDate, startTime: hhmm(s.startTime), endTime: hhmm(s.endTime), room: s.room, status: s.status });
    setFormOpen(true);
  };

  const payload = (f: SessionForm) => ({
    courseSectionId: Number(section.id),
    sessionDate: f.sessionDate,
    startTime: f.startTime,
    endTime: f.endTime,
    room: f.room.trim() || null,
    status: f.status,
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (form.endTime <= form.startTime) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest(
        editingId ? `${API_ENDPOINTS.courseSessions}/${editingId}` : API_ENDPOINTS.courseSessions,
        { method: editingId ? 'PUT' : 'POST', body: payload(form) },
      );
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Không thể lưu buổi học.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: CourseSession) => {
    if (!confirm(`Xoá buổi học ngày ${s.sessionDate}? Buổi đã có điểm danh sẽ không xoá được.`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`${API_ENDPOINTS.courseSessions}/${s.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Không thể xoá buổi học. Buổi học có thể đã có dữ liệu điểm danh.'));
    }
  };

  const createBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const count = Number(bulk.count);
    if (!bulk.firstDate || !Number.isInteger(count) || count < 1 || count > 60) {
      setError('Hãy chọn ngày đầu tiên và số buổi từ 1 đến 60.');
      return;
    }
    if (bulk.endTime <= bulk.startTime) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    setSaving(true);
    try {
      const requests = Array.from({ length: count }, (_, i) => payload({
        sessionDate: addDays(bulk.firstDate, 7 * i),
        startTime: bulk.startTime,
        endTime: bulk.endTime,
        room: bulk.room,
        status: 'scheduled',
      }));
      await apiRequest<CourseSession[]>(`${API_ENDPOINTS.courseSessions}/bulk`, {
        method: 'POST',
        body: requests,
      });
      setNotice(`Đã tạo thành công ${count} buổi học. Không có buổi nào bị bỏ sót.`);
      setBulkOpen(false);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Không thể tạo lịch học. Toàn bộ đợt tạo đã bị huỷ nếu có buổi không hợp lệ.'));
    } finally {
      setSaving(false);
    }
  };

  const weekdayHint = bulk.firstDate ? `Lặp lại vào ${WEEKDAYS[parseDate(bulk.firstDate).getDay()]} hằng tuần` : 'Chọn ngày đầu để lặp theo tuần';
  const input = 'block w-full mt-1 p-2.5 rounded-lg bg-surface-container-low text-sm';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-label="Buổi học">
      <div className="w-full max-w-4xl rounded-2xl bg-surface-container-lowest shadow-xl my-8">
        <div className="p-5 border-b border-outline-variant/20 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary">Buổi học — {section.sectionCode}</h2>
            <p className="text-xs text-on-surface-variant mt-1">{section.subjectName} · {section.semesterName}</p>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="p-2 rounded-lg hover:bg-surface-container"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <button onClick={startCreate} className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm flex gap-2 items-center"><Plus className="w-4 h-4" />Thêm buổi học</button>
            <button onClick={() => setBulkOpen((v) => !v)} className="px-4 py-2 rounded-xl bg-secondary-fixed/40 text-secondary text-sm flex gap-2 items-center"><Zap className="w-4 h-4" />Tạo nhanh nhiều buổi</button>
          </div>

          {error && <p role="alert" className="p-3 rounded-xl bg-error-container text-error text-sm whitespace-pre-line">{error}</p>}
          {notice && <p role="status" className="p-3 rounded-xl bg-secondary-fixed/40 text-sm">{notice}</p>}

          {bulkOpen && (
            <form onSubmit={createBulk} className="p-4 rounded-xl bg-surface-container-low grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
              <label className="text-xs col-span-2 sm:col-span-1">Ngày đầu tiên
                <input required type="date" value={bulk.firstDate} onChange={(e) => setBulk((p) => ({ ...p, firstDate: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Số buổi
                <input required type="number" min={1} max={60} value={bulk.count} onChange={(e) => setBulk((p) => ({ ...p, count: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Bắt đầu
                <input required type="time" value={bulk.startTime} onChange={(e) => setBulk((p) => ({ ...p, startTime: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Kết thúc
                <input required type="time" value={bulk.endTime} onChange={(e) => setBulk((p) => ({ ...p, endTime: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Phòng
                <input maxLength={100} value={bulk.room} onChange={(e) => setBulk((p) => ({ ...p, room: e.target.value }))} className={input} />
              </label>
              <p className="col-span-2 sm:col-span-4 text-xs text-on-surface-variant">{weekdayHint}.</p>
              <button disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">{saving ? 'Đang tạo...' : 'Tạo buổi học'}</button>
            </form>
          )}

          {formOpen && (
            <form onSubmit={save} className="p-4 rounded-xl bg-surface-container-low grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
              <label className="text-xs">Ngày học
                <input required type="date" value={form.sessionDate} onChange={(e) => setForm((p) => ({ ...p, sessionDate: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Bắt đầu
                <input required type="time" value={form.startTime} onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Kết thúc
                <input required type="time" value={form.endTime} onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Phòng
                <input maxLength={100} value={form.room} onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))} className={input} />
              </label>
              <label className="text-xs">Trạng thái
                <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as SessionStatus }))} className={input}>
                  {(Object.keys(SESSION_STATUS_LABEL) as SessionStatus[]).map((k) => <option key={k} value={k}>{SESSION_STATUS_LABEL[k]}</option>)}
                </select>
              </label>
              <div className="col-span-2 sm:col-span-5 flex justify-end gap-2">
                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg bg-surface-container text-sm">Huỷ</button>
                <button disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm disabled:opacity-50">{saving ? 'Đang lưu...' : editingId ? 'Cập nhật' : 'Lưu buổi học'}</button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-outline-variant/20">
            <table className="w-full text-sm">
              <thead className="bg-surface-container-low">
                <tr>{['#', 'Ngày', 'Giờ', 'Phòng', 'Trạng thái', ''].map((x) => <th key={x} className="p-3 text-left">{x}</th>)}</tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="p-6 text-center">Đang tải...</td></tr>
                ) : !sessions.length ? (
                  <tr><td colSpan={6} className="p-6 text-center text-on-surface-variant">Lớp học phần chưa có buổi học nào.</td></tr>
                ) : sessions.map((s, i) => (
                  <tr key={s.id} className="border-t border-outline-variant/10">
                    <td className="p-3">{i + 1}</td>
                    <td className="p-3 font-medium">{s.sessionDate} <span className="text-xs text-on-surface-variant">({WEEKDAYS[parseDate(s.sessionDate).getDay()]})</span></td>
                    <td className="p-3">{hhmm(s.startTime)}–{hhmm(s.endTime)}</td>
                    <td className="p-3">{s.room || '—'}</td>
                    <td className="p-3">{SESSION_STATUS_LABEL[s.status] ?? s.status}</td>
                    <td className="p-3 whitespace-nowrap">
                      <button onClick={() => startEdit(s)} className="p-2 rounded-lg hover:bg-surface-container" title="Sửa buổi học"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => void remove(s)} className="p-2 rounded-lg text-error hover:bg-error-container" title="Xoá buổi học"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
