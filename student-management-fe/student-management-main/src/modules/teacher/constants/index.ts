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
  maternity: {
    label: "Nghỉ thai sản",
    badgeVariant: "warning",
  },
  transferred: {
    label: "Đã chuyển công tác",
    badgeVariant: "neutral",
  },
};

// Danh sách khoa được tải động từ API /api/departments.
