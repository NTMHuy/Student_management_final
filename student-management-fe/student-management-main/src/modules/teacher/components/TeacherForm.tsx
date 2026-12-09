import React, { useState, useEffect } from 'react';
import { Teacher, TeacherFormData, TeacherStatus } from '../types';
import { X, Save, UserPlus, ChevronDown } from 'lucide-react';
import { apiRequest } from '@/lib/api/client';

interface StatusImpact {
  teacherId: number;
  teacherName: string;
  teachingAssignments: { sectionCode: string; sectionName: string; subjectName: string; semesterName: string; status: string }[];
  advisoryAssignments: { classCode: string; className: string; majorName: string }[];
}

interface DepartmentOption { id: string; departmentCode: string; name: string; status: string; }

interface TeacherFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: TeacherFormData) => Promise<void>;
  initialData?: Teacher | null;
}

export const TeacherForm: React.FC<TeacherFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const [formData, setFormData] = useState<TeacherFormData>({
    fullName: '',
    gender: 'male',
    dateOfBirth: '1985-06-20',
    phone: '',
    email: '',
    department: '',
    degree: 'Thạc sĩ',
    titleRole: 'Giảng viên',
    subjectTaught: '',
    notes: '',
    status: 'active',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsError, setDepartmentsError] = useState('');
  const [pendingStatusChange, setPendingStatusChange] = useState<TeacherFormData | null>(null);
  const [statusImpact, setStatusImpact] = useState<StatusImpact | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setDepartmentsLoading(true);
    setDepartmentsError('');
    apiRequest<DepartmentOption[]>('/api/departments')
      .then((items) => {
        if (!cancelled) setDepartments(items.filter((item) => item.status === 'active'));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDepartmentsError(error instanceof Error ? error.message : 'Không thể tải danh sách khoa.');
        }
      })
      .finally(() => {
        if (!cancelled) setDepartmentsLoading(false);
      });
    return () => { cancelled = true; };
  }, [isOpen]);

  useEffect(() => {
    if (initialData) {
      setFormData({
        fullName: initialData.fullName,
        gender: initialData.gender || 'male',
        dateOfBirth: initialData.dateOfBirth || '',
        phone: initialData.phone,
        email: initialData.email,
        department: initialData.department,
        degree: initialData.degree || 'Thạc sĩ',
        titleRole: initialData.titleRole,
        subjectTaught: '',
        notes: initialData.notes || '',
        status: initialData.status,
      });
    } else {
      setFormData({
        fullName: '',
        gender: 'male',
        dateOfBirth: '',
        phone: '',
        email: '',
        department: '',
        degree: 'Thạc sĩ',
        titleRole: 'Giảng viên',
        subjectTaught: '',
        notes: '',
        status: 'active',
      });
    }
  }, [initialData, isOpen]);

  const saveForm = async (data: TeacherFormData) => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      await onSubmit(data);
      setPendingStatusChange(null);
      setStatusImpact(null);
      onClose();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Không thể cập nhật trạng thái giảng viên.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (formData.status === 'maternity' && formData.gender !== 'female') {
      window.alert('Chỉ giảng viên nữ mới được chọn trạng thái nghỉ thai sản.');
      return;
    }
    if (initialData && formData.status !== initialData.status) {
      setIsCheckingStatus(true);
      try {
        const impact = await apiRequest<StatusImpact>(
          `/api/teachers/${encodeURIComponent(initialData.id)}/status-impact`,
        );
        if (impact.teachingAssignments.length || impact.advisoryAssignments.length) {
          setStatusImpact(impact);
          setPendingStatusChange({ ...formData });
          return;
        }
      } finally {
        setIsCheckingStatus(false);
      }
    }
    await saveForm(formData);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-xl bg-surface-container-lowest shadow-2xl z-10 flex flex-col justify-between animate-in slide-in-from-right duration-300 h-full border-l border-outline-variant/30">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Drawer Header */}
          <div className="h-16 px-6 bg-surface-container-low flex items-center justify-between border-b border-outline-variant/20">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-on-surface">
                  {initialData ? 'Chỉnh sửa hồ sơ giảng viên' : 'Hồ sơ giảng viên - Thêm mới'}
                </h2>
                <p className="text-[11px] text-on-surface-variant">
                  {initialData
                    ? `Mã: ${initialData.teacherCode} • Cập nhật thông tin công tác`
                    : 'Nhập thông tin giảng viên vào hệ thống quản lý sinh viên'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl text-on-surface-variant hover:bg-surface-container-high flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Form Body */}
          <form
            id="teacher-drawer-form"
            onSubmit={handleSubmit}
            className="p-6 overflow-y-auto flex-1 space-y-4"
          >
            {/* Mã GV & Họ tên */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Mã giảng viên <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  readOnly
                  value={initialData?.teacherCode || 'GV-1009'}
                  className="w-full h-11 px-3.5 bg-surface-container text-primary font-mono text-xs font-semibold rounded-xl outline-none cursor-not-allowed border border-outline-variant/30"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Họ và tên giảng viên <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="VD: Nguyễn Thị Minh Tâm"
                  className="w-full h-11 px-3.5 bg-surface-container-low text-on-surface placeholder:text-outline text-xs sm:text-sm rounded-xl outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all border border-transparent focus:border-secondary"
                />
              </div>
            </div>

            {/* Giới tính & Ngày sinh */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Giới tính <span className="text-error">*</span>
                </label>
                <div className="flex items-center gap-4 h-11 px-3 bg-surface-container-low rounded-xl">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs sm:text-sm text-on-surface">
                    <input
                      type="radio"
                      name="gender"
                      value="male"
                      checked={formData.gender === 'male'}
                      onChange={() => setFormData({ ...formData, gender: 'male', status: formData.status === 'maternity' ? 'active' : formData.status })}
                      className="text-secondary focus:ring-secondary"
                    />
                    <span>Nam</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs sm:text-sm text-on-surface">
                    <input
                      type="radio"
                      name="gender"
                      value="female"
                      checked={formData.gender === 'female'}
                      onChange={() => setFormData({ ...formData, gender: 'female' })}
                      className="text-secondary focus:ring-secondary"
                    />
                    <span>Nữ</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Ngày sinh <span className="text-error">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  className="w-full h-11 px-3 bg-surface-container-low text-on-surface text-xs sm:text-sm rounded-xl outline-none focus:ring-2 focus:ring-secondary/20 transition-all border border-transparent focus:border-secondary"
                />
              </div>
            </div>

            {/* Số điện thoại & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Số điện thoại <span className="text-error">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="09xx xxx xxx"
                  className="w-full h-11 px-3.5 bg-surface-container-low text-on-surface placeholder:text-outline text-xs sm:text-sm rounded-xl outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all border border-transparent focus:border-secondary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Email công tác <span className="text-error">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="ten@university.edu.vn"
                  className="w-full h-11 px-3.5 bg-surface-container-low text-on-surface placeholder:text-outline text-xs sm:text-sm rounded-xl outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all border border-transparent focus:border-secondary"
                />
              </div>
            </div>

            {/* Khoa / đơn vị công tác & Trình độ học vấn */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Khoa / đơn vị công tác <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <select
                    required
                    value={formData.department}
                    disabled={departmentsLoading || departments.length === 0}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full h-11 px-3 pr-9 bg-surface-container-low text-on-surface text-xs sm:text-sm rounded-xl outline-none focus:ring-2 focus:ring-secondary/20 appearance-none disabled:opacity-60"
                  >
                    <option value="">
                      {departmentsLoading ? 'Đang tải danh sách khoa...' : 'Chọn khoa công tác'}
                    </option>
                    {formData.department && !departments.some((department) => department.name === formData.department) && (
                      <option value={formData.department}>{formData.department} (dữ liệu cũ)</option>
                    )}
                    {departments.map((department) => (
                      <option key={department.id} value={department.name}>
                        {department.departmentCode} - {department.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline w-[18px] h-[18px] pointer-events-none" />
                </div>
                {departmentsError && (
                  <p className="mt-1 text-[11px] text-error">{departmentsError}</p>
                )}
                {!departmentsLoading && !departmentsError && departments.length === 0 && (
                  <p className="mt-1 text-[11px] text-error">Chưa có khoa đang hoạt động. Vui lòng tạo khoa trước.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Học vị
                </label>
                <div className="relative">
                  <select
                    value={formData.degree}
                    onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                    className="w-full h-11 pl-3 pr-8 bg-surface-container-low text-on-surface text-xs sm:text-sm rounded-xl appearance-none outline-none focus:ring-2 focus:ring-secondary/20 cursor-pointer"
                  >
                    <option value="Cử nhân">Cử nhân</option>
                    <option value="Thạc sĩ">Thạc sĩ</option>
                    <option value="Tiến sĩ">Tiến sĩ</option>
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline w-[18px] h-[18px] pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Chức vụ & Môn học được phân công */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Chức danh học thuật / chức vụ
                </label>
                <input
                  type="text"
                  value={formData.titleRole}
                  onChange={(e) => setFormData({ ...formData, titleRole: e.target.value })}
                  placeholder="VD: Giảng viên, Giảng viên chính, Trưởng bộ môn"
                  className="w-full h-11 px-3.5 bg-surface-container-low text-on-surface text-xs sm:text-sm rounded-xl outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all border border-transparent focus:border-secondary"
                />
              </div>


            </div>

            {/* Trạng thái công tác */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                Trạng thái công tác
              </label>
              <select
                value={formData.status ?? 'active'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as TeacherStatus })}
                className="w-full h-11 px-3 bg-surface-container-low text-on-surface text-xs sm:text-sm rounded-xl outline-none focus:ring-2 focus:ring-secondary/20 border border-transparent focus:border-secondary"
              >
                <option value="active">Đang công tác</option>
                <option value="leave">Tạm nghỉ công tác</option>
                <option value="maternity" disabled={formData.gender !== 'female'}>Nghỉ thai sản (chỉ giảng viên nữ)</option>
                <option value="transferred">Đã chuyển công tác</option>
              </select>
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Chỉ giảng viên đang công tác mới được phân công giảng dạy hoặc làm trưởng khoa.
              </p>
            </div>

            {/* Ghi chú thêm */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                Ghi chú bổ sung
              </label>
              <textarea
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Quá trình công tác, chứng chỉ chuyên môn, thông tin bổ sung..."
                className="w-full p-3 bg-surface-container-low text-on-surface placeholder:text-outline text-xs sm:text-sm rounded-xl outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all resize-none border border-transparent focus:border-secondary"
              />
            </div>
          </form>

          {pendingStatusChange && statusImpact && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
              <div role="alertdialog" aria-modal="true" aria-labelledby="teacher-status-warning-title"
                className="w-full max-w-lg rounded-2xl bg-surface-container-lowest p-6 shadow-2xl">
                <h3 id="teacher-status-warning-title" className="text-base font-bold text-on-surface">
                  Xác nhận thay đổi trạng thái giảng viên
                </h3>
                <p className="mt-2 text-sm text-on-surface-variant">
                  {statusImpact.teacherName} hiện vẫn đang được phân công các công việc dưới đây.
                  Nếu tiếp tục, trạng thái công tác sẽ thay đổi nhưng các phân công hiện tại vẫn được giữ nguyên.
                </p>
                {statusImpact.teachingAssignments.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-on-surface">Lớp học phần đang giảng dạy ({statusImpact.teachingAssignments.length})</p>
                    <ul className="mt-1 max-h-32 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-on-surface-variant">
                      {statusImpact.teachingAssignments.map((item) => (
                        <li key={`${item.sectionCode}-${item.semesterName}`}>
                          {item.sectionCode} – {item.sectionName} ({item.subjectName}, {item.semesterName})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {statusImpact.advisoryAssignments.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-on-surface">Lớp cố vấn học tập ({statusImpact.advisoryAssignments.length})</p>
                    <ul className="mt-1 max-h-32 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-on-surface-variant">
                      {statusImpact.advisoryAssignments.map((item) => (
                        <li key={item.classCode}>{item.classCode} – {item.className} ({item.majorName})</li>
                      ))}
                    </ul>
                  </div>
                )}
                {submitError && <p role="alert" className="mt-3 rounded-lg bg-error/10 p-3 text-sm text-error">{submitError}</p>}
                <p className="mt-4 text-xs text-error">
                  Hãy xác nhận rằng bạn muốn đổi trạng thái và giữ nguyên các phân công này.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => { setPendingStatusChange(null); setStatusImpact(null); setSubmitError(''); }}
                    className="rounded-xl border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface">
                    Quay lại
                  </button>
                  <button type="button" disabled={isSubmitting}
                    onClick={() => pendingStatusChange && void saveForm({ ...pendingStatusChange, confirmAssignmentImpact: true })}
                    className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary disabled:opacity-50">
                    {isSubmitting ? 'Đang lưu...' : 'Xác nhận thay đổi'}
                  </button>
                </div>
              </div>
            </div>
          )}

                    {/* Drawer Footer */}
          <div className="p-4 px-6 bg-surface-container-low border-t border-outline-variant/20 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              form="teacher-drawer-form"
              disabled={isSubmitting || isCheckingStatus}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary hover:bg-primary text-xs font-semibold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isCheckingStatus ? 'Đang kiểm tra phân công...' : isSubmitting ? 'Đang lưu...' : 'Lưu hồ sơ giảng viên'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
