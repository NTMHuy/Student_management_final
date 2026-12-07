import { TeacherStatus } from "../types";

export const TEACHER_STATUS_MAP: Record<
  TeacherStatus,
  { label: string; badgeVariant: "success" | "warning" | "error" | "neutral" }
> = {
  active: {
    label: "Đang công tác",
    badgeVariant: "success",
  },
  leave: {
    label: "Tạm nghỉ công tác",
    badgeVariant: "warning",
  },
  transferred: {
    label: "Đã chuyển công tác",
    badgeVariant: "neutral",
  },
};

/** Các lựa chọn hiển thị trong form chỉnh sửa trạng thái công tác của giảng viên. */
export const TEACHER_STATUS_OPTIONS: { value: TeacherStatus; label: string }[] = [
  { value: "active", label: "Đang công tác" },
  { value: "leave", label: "Tạm nghỉ công tác (nghỉ phép / thai sản)" },
  { value: "transferred", label: "Đã chuyển công tác / nghỉ việc" },
];

// Danh sách khoa được tải động từ API /api/departments.
