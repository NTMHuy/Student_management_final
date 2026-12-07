'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { apiRequest } from '@/lib/api/client';
import {
  Search,
  Bell,
  ChevronDown,
  Menu,
  LogOut,
  Settings,
  User as UserIcon,
  AlertTriangle,
} from 'lucide-react';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

interface AttendanceWarning {
  studentId: number;
  studentCode: string;
  fullName: string;
  studentClassName?: string | null;
  totalMissed: number;
  unexcused: number;
  excused: number;
}

// Cảnh báo chuyên cần: sinh viên vắng từ 3 buổi trở lên trong 30 ngày gần nhất.
const WARNING_DAYS = 30;
const WARNING_MIN_ABSENCES = 3;

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const { user, role, logout, isAuthenticated } = useAuth();
  const router = useRouter();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [warnings, setWarnings] = useState<AttendanceWarning[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const rows = await apiRequest<AttendanceWarning[]>(
        `/api/attendance/warnings?days=${WARNING_DAYS}&minAbsences=${WARNING_MIN_ABSENCES}`,
      );
      setWarnings(rows);
    } catch {
      setWarnings([]);
      setNotificationsError('Không thể tải thông báo. Vui lòng thử lại sau.');
    } finally {
      setNotificationsLoading(false);
    }
  }, [isAuthenticated]);

  // Tải khi vào trang để hiện số trên chuông; tải lại mỗi lần mở chuông để dữ liệu mới nhất.
  useEffect(() => { void loadNotifications(); }, [loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setIsBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchValue.trim()) {
      router.push(`/students?search=${encodeURIComponent(searchValue.trim())}`);
    }
  };

  const toggleBell = () => {
    const next = !isBellOpen;
    setIsBellOpen(next);
    setIsDropdownOpen(false);
    if (next) void loadNotifications();
  };

  const handleLogout = () => {
    logout();
    setIsDropdownOpen(false);
    router.push('/login');
  };

  const displayName = user?.name || user?.email || 'Người dùng';
  const roleLabel = role === 'admin' ? 'Quản trị viên' : 'Giảng viên';

  return (
    <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 bg-surface-container-lowest/90 backdrop-blur-md border-b border-outline-variant/30 z-40 px-4 lg:px-6 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
      {/* Left: Mobile Menu Toggle & Global Search */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-on-surface-variant hover:bg-surface-container transition-colors"
          aria-label="Mở menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Tìm sinh viên theo tên hoặc mã sinh viên..."
            className="w-full pl-9 pr-4 py-2 bg-surface-container-low text-on-surface placeholder:text-outline text-xs sm:text-sm rounded-xl border border-outline-variant/30 focus:outline-none focus:border-secondary focus:bg-surface-container-lowest transition-all"
          />
        </form>
      </div>

      {/* Right: Notifications & User profile */}
      <div className="flex items-center gap-3 sm:gap-5">
        {/* Thông báo: cảnh báo chuyên cần lấy từ /api/attendance/warnings */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={toggleBell}
            className="relative p-2 rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
            title="Thông báo"
            aria-label={warnings.length ? `Thông báo (${warnings.length} cảnh báo)` : 'Thông báo'}
            aria-expanded={isBellOpen}
          >
            <Bell className="w-5 h-5" />
            {warnings.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-error text-white text-[10px] font-bold flex items-center justify-center">
                {warnings.length > 9 ? '9+' : warnings.length}
              </span>
            )}
          </button>

          {isBellOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface-container-lowest shadow-2xl border border-outline-variant/30 z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-variant/20">
                <p className="text-xs font-semibold text-on-surface">Cảnh báo chuyên cần</p>
                <p className="text-[11px] text-on-surface-variant">
                  Sinh viên vắng từ {WARNING_MIN_ABSENCES} buổi trở lên trong {WARNING_DAYS} ngày gần nhất
                </p>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notificationsLoading ? (
                  <p className="p-4 text-center text-xs text-on-surface-variant">Đang tải...</p>
                ) : notificationsError ? (
                  <p role="alert" className="p-4 text-center text-xs text-error">{notificationsError}</p>
                ) : warnings.length === 0 ? (
                  <p className="p-4 text-center text-xs text-on-surface-variant">Chưa có sinh viên nào cần cảnh báo.</p>
                ) : (
                  <ul className="divide-y divide-outline-variant/10">
                    {warnings.map((w) => (
                      <li key={w.studentId} className="px-4 py-3 flex gap-3">
                        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-error" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-on-surface truncate">
                            {w.fullName} <span className="font-mono text-on-surface-variant">· {w.studentCode}</span>
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            Vắng {w.totalMissed} buổi (không phép {w.unexcused}, có phép {w.excused})
                            {w.studentClassName ? ` · Lớp ${w.studentClassName}` : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Link
                href="/attendance/history"
                onClick={() => setIsBellOpen(false)}
                className="block px-4 py-2.5 text-center text-xs font-semibold text-secondary hover:bg-surface-container border-t border-outline-variant/20"
              >
                Xem lịch sử điểm danh
              </Link>
            </div>
          )}
        </div>

        <div className="h-6 w-px bg-outline-variant/30 hidden sm:block" />

        {/* User Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => { setIsDropdownOpen(!isDropdownOpen); setIsBellOpen(false); }}
            className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-surface-container-low transition-colors cursor-pointer select-none"
            aria-expanded={isDropdownOpen}
          >
            <div className="flex flex-col text-right hidden sm:flex">
              <span className="text-xs sm:text-sm font-semibold text-on-surface leading-tight">{displayName}</span>
              <span className="text-[11px] text-secondary font-semibold">{roleLabel}</span>
            </div>

            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-xs shadow-sm">
              <UserIcon className="w-4 h-4" />
            </div>

            <ChevronDown className="w-4 h-4 text-outline" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-surface-container-lowest shadow-2xl border border-outline-variant/30 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-outline-variant/20 mb-1">
                <p className="text-xs font-semibold text-on-surface">{displayName}</p>
                <p className="text-[11px] text-on-surface-variant truncate">{user?.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-primary-fixed text-primary text-[10px] font-semibold">
                  {roleLabel}
                </span>
              </div>

              <Link
                href="/settings"
                onClick={() => setIsDropdownOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Cài đặt tài khoản</span>
              </Link>

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-error hover:bg-error-container transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Đăng xuất / đổi tài khoản</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
