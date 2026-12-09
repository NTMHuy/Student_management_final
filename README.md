# Student Management System — University Edition

> Project status: **Finalization / logic review**  
> Active development branch: `feature/university-student-management`  
> Default branch: `main` (do not merge this branch until the final verification checklist is complete)

This README is the working progress tracker for completing the university student-management system. Update the checkboxes whenever a task is finished. A task is only considered complete after its code is implemented **and** the relevant verification has passed.

## 1. Project overview

The project is being transitioned from a K-12 school-management system into a university academic-management system.

### Main technology

- Backend: Java 21, Spring Boot, Spring Data JPA, Spring Security/JWT.
- Database: PostgreSQL.
- Database migrations: Flyway.
- Frontend: Next.js, React, TypeScript.
- Deployment: Dockerfiles and Railway configuration/documentation are present in the repository history; current live deployment status must be verified separately.

### University academic modules

- Departments and majors.
- Student classes and student profiles.
- Semesters and course sections.
- Student course enrollment.
- Teacher teaching assignments.
- Course sessions and attendance.
- Grade components, attempts and final results.

## 1b. Roadmap to a complete system (by role)

Target behaviour (agreed with the project owner, 2026-12-03). Tick items as they are merged.

### Admin
- [x] Manage faculties (khoa) incl. faculty head, and subject groups (tổ bộ môn) — UI + API (`/departments`, `/department-groups`).
- [x] Manage majors (ngành), students, subjects (with applicable majors), lecturers (screens already existed).
- [x] Manage lecturer accounts (`/users`, already existed — to be re-tested).
- [x] Manage semesters, course sections (weights incl. attendance), course sessions — `/semesters`, `/course-sections` (sessions panel + bulk create).
- [x] Assign lecturers to course sections (eligibility: same faculty / group, ACTIVE, section not closed).
- [x] Enroll / withdraw / change status of students in any course section — `/enrollments`.
- [x] Intervene in attendance and grades of any section as admin (same screens as lecturers; `/api/teaching-options` returns all sections for admin).
- [x] Override exam bans (gradebook modal). [ ] University-wide dashboard statistics (check `DashboardService`).

### Lecturer
- [x] See only assigned sections; add students to an assigned section (eligible = ACTIVE, matching major, capacity left, section OPEN) and remove mistaken REGISTERED enrollments (`/my-classes`).
- [x] Take attendance for any session of an assigned section that has already started (future sessions rejected with 409, cancelled sessions rejected).
- [x] Attendance defaults to PRESENT for every student and session (no record = present); only recorded absences/lates reduce the attendance score.
- [x] Total score only requires components whose weight is > 0 (V11); the gradebook explains why a total is missing (banned / missing components).
- [x] Enter process / midterm / final scores; see attendance score, exam-ban status and total; override an exam ban with a reason.
- [ ] Dashboard limited to assigned sections.

### System
- [ ] Section lifecycle (DRAFT → OPEN → IN_PROGRESS → COMPLETED / CANCELLED) enforced and visible in UI.
- [ ] Every action is authorised on the server (admin vs. assigned lecturer), never only hidden in the UI.
- [ ] Vietnamese error messages for every 4xx; no raw 500 on foreign-key conflicts.
- [x] Frontend `tsc` and `next build` pass (verified 2026-12-03). [ ] backend `./mvnw test` passes (to be verified by the owner — Maven is not reachable from the authoring sandbox).
- [ ] Manual test script (section 3) updated for the new screens.

## 2. Current progress

### 2.1 Implemented on the active branch

The following code changes have been committed to `feature/university-student-management`. They are marked as implemented, not as fully verified in a local build.

- [x] Add university student profile editing UI (create, update, delete, search and list).
- [x] Align student profile backend operations with university student classes.
- [x] Keep legacy K-12 student records without a university student class out of the university student API.
- [x] Restrict course-session detail access to administrators and teachers assigned to the relevant course section.
- [x] Query teacher course sessions by assigned course-section IDs instead of loading every session and filtering in application memory.
- [x] Scope enrollment read operations to administrators and teachers assigned to the relevant course section.
- [x] Serialize enrollment capacity checks by locking the target course-section row within the registration transaction.
- [x] Reject attendance records for cancelled course sessions.
- [x] Return a clear conflict when a student tries to register again after withdrawing from the same course section.

### 2.1b Lecturer / faculty / attendance rules (implemented, not yet verified by a Maven build)

- [x] V9/V10 migrations (verified on a clean PostgreSQL 16 database, V1–V10).
- [x] Faculty head (`departments.head_teacher_id`): must be an ACTIVE lecturer of that faculty; one faculty per lecturer.
- [x] Subject groups (`department_groups`, API `/api/department-groups`): lecturers and subjects belong to at most one group of their own faculty.
- [x] Teaching assignment eligibility: lecturer ACTIVE, same faculty as the subject, same group when the subject has one, section not COMPLETED/CANCELLED.
- [x] Attendance score and exam ban (`GradeCalculator`):
  - attendance score = 10 − 0.5 × excused − 1 × unexcused − 0.25 × late (min 0), over sessions already held;
  - held sessions = non-cancelled sessions dated today or earlier (Asia/Ho_Chi_Minh);
  - automatic exam ban when attendance score < 5; lecturer override via `PUT /api/grades/exam-ban` (reason required);
  - banned students cannot receive a FINAL score and have no total score;
  - default section weights: attendance 10, process 20, midterm 30, final 40 (V12 migrates open sections to these weights).
- [ ] Frontend for: faculty head, subject groups, attendance weight, attendance score / exam-ban override in the gradebook.

### 2.2 Audit findings — discovered, not yet fully resolved

The following findings were confirmed by source review and the attendance screenshot. Keep them visible until the corresponding end-to-end verification passes.

- [ ] **Course-session data completeness:** the screenshot shows course section `CTDL-01` has only one selectable session (2026-10-20, 07:30–09:30, A101). The dropdown itself is rendering; the immediate issue is that only one session is returned for that section. Inspect the administrator scheduling workflow and database rows before treating this as a frontend defect. Do not generate recurring sessions automatically without confirming the institution's timetable rules.
- [ ] **Course-session scheduling validation:** added overlap checks for the same course section and room conflicts across sections (case/whitespace-insensitive room matching); cancelled sessions do not reserve a slot. Code implemented; backend tests and real timetable verification pending.
- [ ] **Batch attendance duplicate protection:** reject empty batches and duplicate enrollment IDs; validate the complete request before writing records. Code implemented; automated/backend verification pending.
- [ ] **Attendance edit policy:** define and enforce whether attendance can be edited after a session is marked COMPLETED. Current save validation blocks CANCELLED sessions but does not distinguish SCHEDULED from COMPLETED.
- [ ] **Attendance warning semantics:** warning totals count EXCUSED and UNEXCUSED records (not LATE); adjusted the date boundary so a 30-day window includes exactly today and the previous 29 days. Confirm the institution's threshold policy and whether separate course sessions on the same day count independently.
- [ ] **Attendance history completeness:** endpoint currently caps results at 500 without pagination. Add explicit pagination or a documented bounded date range.
- [ ] **Enrollment listing scalability:** moved role, section, student and status filtering into a fetch-joined database query (avoids loading every enrollment and N+1 relationship queries). Pagination is still pending.

### 2.3 Remaining work — prioritized


#### P0 — Build and regression verification

- [ ] Pull the latest branch and confirm the local working tree is clean before testing.
- [ ] Run backend tests and package build; fix compilation, migration, and test failures.
- [ ] Run frontend lint/typecheck/build; fix TypeScript and runtime integration issues.
- [ ] Verify that the latest student, course-session, enrollment and attendance changes compile together.
- [ ] Add automated tests for the new authorization and enrollment-capacity rules.
- [ ] Verify Flyway migrations V1–V6 against a clean PostgreSQL database and an existing database backup.
- [ ] Do not run destructive migration/reset commands against the deployed database.

#### P1 — Student profiles and academic data

- [ ] Verify the student API request/response contract end-to-end: `studentClassId`, `studentCode`, gender, date of birth, email, phone, notes and status.
- [ ] Verify create, edit, search, filter and delete student flows.
- [ ] Verify that deleting a student with enrollments, grades or attendance is handled safely and returns a useful error; prefer archival/status change where historical records must be retained.
- [ ] Review database queries for student listing and add pagination/filtering at repository level if the dataset can grow.
- [ ] Check all university forms for consistent validation, loading states, empty states and API error messages.
- [ ] Confirm class, major, department and semester relationships and prevent invalid/inactive academic records from being selected.

#### P1 — Enrollment

- [ ] Test two or more concurrent registration requests when only one seat remains; capacity must never be exceeded.
- [ ] Verify the database has a unique constraint for the student/course-section pair, so duplicate registrations are prevented even outside the service path.
- [ ] Verify capacity counting includes exactly the statuses that occupy a seat.
- [ ] Verify withdrawn enrollment behavior and the intended policy for re-enrollment.
- [ ] Verify section status, student status, student-class eligibility and semester consistency before registration.
- [ ] Replace unbounded `findAll()` filtering in enrollment listing with database-side filters and pagination.
- [ ] Review whether enrollment operations should be available to students in a future self-service workflow; current API reads/writes are administrator-only.

#### P1 — Attendance and course sessions

- [ ] Review all attendance endpoints for teacher assignment authorization, not only the frontend route.
- [ ] Verify teachers can only view/update attendance for sessions belonging to their assigned course sections.
- [ ] Verify cancelled sessions cannot receive attendance and completed sessions follow the intended edit policy.
- [ ] Verify an enrollment must belong to the same course section as the course session.
- [ ] Verify batch attendance rejects duplicate enrollment IDs and invalid attendance statuses.
- [ ] Verify attendance history and warning calculations use university enrollment/session records, not legacy class attendance.
- [ ] Verify course-session time validation, date conflicts, room conflicts and course-section status rules.
- [ ] Add repository-level queries and pagination for attendance history and warning reports.

#### P1 — Grades

- [ ] Verify teacher authorization is scoped to the assigned course section for list and batch update endpoints.
- [ ] Verify score validation (0–10), decimal rounding, component names and attempt numbers.
- [ ] Verify weighted final-score calculation, missing-component behavior and recalculation after edits.
- [ ] Verify grade-component weights are validated and remain consistent for a course section.
- [ ] Verify attempts cannot overwrite or expose another student's grade.
- [ ] Verify the frontend clears stale displayed totals until the latest edited scores have been recalculated.
- [ ] Add automated tests for grade calculation and authorization edge cases.

#### P2 — Frontend/backend integration and product quality

- [ ] Review every university page for legacy K-12 labels, fields, routes, filters and API calls.
- [ ] Verify navigation and role-based access for administrator and teacher.
- [ ] Verify responsive layouts, loading/empty/error states and destructive-action confirmations.
- [ ] Check that every form sends the exact DTO expected by its backend endpoint.
- [ ] Check API error handling for 400, 401, 403, 404, 409 and 500 responses.
- [ ] Remove dead legacy code only after confirming it is no longer referenced by active routes.

#### P2 — Delivery readiness

- [ ] Update architecture and API documentation to describe the university model.
- [ ] Update `docs/university-transition-plan.md` so it reflects the actual implementation status.
- [ ] Verify Docker builds for backend and frontend.
- [ ] Verify Railway environment variables, health checks, database connectivity and deployment configuration.
- [ ] Prepare a safe data migration/backup plan for any existing K-12 data.
- [ ] Run a complete acceptance test using administrator and teacher accounts.
- [ ] Review the complete diff against `main`; merge only after all P0 items and critical P1 items are complete.

## 3. Acceptance test checklist

Use test data in a local or staging database, not production.

### Academic setup

- [ ] Administrator creates a department and a major.
- [ ] Administrator creates a student class under that major.
- [ ] Administrator creates a semester and opens a course section.
- [ ] Administrator creates a university student and assigns the student to the student class.
- [ ] Administrator assigns a teacher to the course section.
- [ ] Administrator schedules course sessions for that section.

### Enrollment

- [ ] Administrator registers an active university student in an open course section.
- [ ] Duplicate registration is rejected.
- [ ] Registration is rejected when the course section is full.
- [ ] Concurrent registration cannot exceed the course-section capacity.
- [ ] A withdrawn registration follows the documented re-enrollment policy.

### Teaching and attendance

- [ ] Assigned teacher can view the course section and its sessions.
- [ ] Teacher cannot view another teacher's course-session detail or attendance.
- [ ] Teacher records attendance for students enrolled in that course section.
- [ ] Attendance cannot be recorded for a cancelled session.
- [ ] Attendance history and warning information match the saved records.

### Grades

- [ ] Assigned teacher enters process, midterm and final scores.
- [ ] Invalid scores and invalid attempts are rejected.
- [ ] Final result is recalculated correctly when a component changes.
- [ ] Teacher cannot access grades for an unassigned course section.

## 4. Local verification commands

Run commands from the corresponding project directory. Use the repository's Maven wrapper and package scripts where available.

### Backend

```bash
cd student-management-api
./mvnw test
./mvnw package
```

On Windows Command Prompt:

```bat
cd student-management-api
mvnw.cmd test
mvnw.cmd package
```

### Frontend

```bash
cd student-management-fe/student-management-main
npm ci
npm run lint
npm run build
```

If the package defines a dedicated type-check script, run it as well:

```bash
npm run typecheck
```

Do not assume a command passed merely because it is listed here; record the actual result below.

## 5. Progress log

| Date | Change | Status |
|---|---|---|
| 2026-12-01 | Added teacher authorization to course-session detail endpoint | Implemented; local verification pending |
| 2026-12-01 | Queried teacher sessions only for assigned course sections | Implemented; local verification pending |
| 2026-12-01 | Added university student profile create/edit UI and isolated legacy K-12 profiles from university student API | Implemented; local verification pending |
| 2026-12-01 | Restricted enrollment reads to administrators | Implemented; local verification pending |
| 2026-12-01 | Added course-section row locking around enrollment capacity checks | Implemented; local concurrency test pending |
| 2026-12-01 | Rejected attendance for cancelled sessions | Implemented; local verification pending |
| 2026-12-01 | Clarified duplicate registration behavior after withdrawal | Implemented; policy test pending |
| 2026-12-02 | Attendance batch rejects empty payloads and duplicate enrollment IDs before writing | Implemented; backend test/build pending |
| 2026-12-02 | Recorded attendance/course-session logic findings from code and screenshot review | Audit findings tracked; fixes pending |
| 2026-12-02 | Added backend conflict checks for overlapping sessions in the same section and room conflicts across sections | Implemented; backend tests and institutional timetable rules verification pending |\n| 2026-12-02 | Replaced in-memory enrollment list filtering with actor-scoped database query and fetch joins | Implemented; backend tests and API compatibility verification pending |\n| 2026-12-02 | Corrected attendance warning date boundary to include exactly the requested number of calendar days | Implemented; backend tests pending |
| 2026-12-02 | Grade batch now validates empty/null/duplicate entries and score range before writes | Implemented; backend tests pending |
| 2026-12-02 | Replaced grade N+1 score loading with a single query for all enrollments in the selected section | Implemented; backend tests pending |

## 6. Working rules

1. Continue development on `feature/university-student-management`.
2. Do not merge into `main` until the final review and acceptance checklist are complete.
3. Before editing a file, inspect its current version on the active branch and preserve unrelated work.
4. Prefer small commits with one clear purpose.
5. A task moves to `[x]` only after its code change is committed and its required verification has passed. If code is committed but not tested, keep it under “implemented; verification pending”.
6. Update this README in the same work session whenever a task is completed, blocked or newly discovered.
7. Never run destructive database operations against production without a verified backup and explicit approval.

---

**Current next step:** verify the latest branch locally (backend build/tests and frontend typecheck/build), then fix any integration failures before expanding the next module review.
- [x] Teacher status editable in the teacher form (active / leave / maternity / transferred; V13 adds MATERNITY); dean can be cleared (`clearHeadTeacher`); header bell shows an empty panel and the fake role switcher was removed (role comes from the account).


## 8. Cập nhật xử lý Giai đoạn 1 — Lỗi 3 và 4 (2026-12-07)

Theo yêu cầu, tạm giữ nguyên Lỗi 1 và 2 (thời điểm điểm danh và sửa điểm danh sau khi buổi học hoàn thành), không chỉnh sửa hai phần này.

### Lỗi 3 — Vòng đời lớp học phần

- [x] Thêm kiểm soát chuyển trạng thái tại backend:
  - `DRAFT → OPEN` hoặc `DRAFT → CANCELLED`.
  - `OPEN → IN_PROGRESS` hoặc `OPEN → CANCELLED`.
  - `IN_PROGRESS → COMPLETED` hoặc `IN_PROGRESS → CANCELLED`.
  - `COMPLETED` và `CANCELLED` là trạng thái kết thúc, không được mở lại.
- [x] Không cho chuyển sang `IN_PROGRESS` nếu chưa có buổi học hợp lệ.
- [x] Không cho chuyển sang `COMPLETED` nếu chưa có buổi học hoàn thành, còn buổi `SCHEDULED`, hoặc còn đăng ký `REGISTERED/ACTIVE`.
- [x] Hủy các buổi học còn `SCHEDULED` trong cùng transaction khi hủy lớp; từ chối hủy nếu đã có buổi hoàn thành, điểm số hoặc sinh viên đang đăng ký/học.
- [x] Khóa dòng lớp học phần khi cập nhật/xóa để tránh hai thao tác quản trị đồng thời vượt qua kiểm tra.
- [x] Không cho giảm sức chứa thấp hơn số đăng ký đang chiếm chỗ.
- [x] Không cho đổi môn/học kỳ khi đã có đăng ký, buổi học hoặc phân công; không cho đổi trọng số sau khi phát sinh điểm.
- [x] Không cho xóa lớp học phần đã có buổi học, đăng ký hoặc phân công; hướng người quản trị dùng trạng thái hủy.
- [ ] Backend compile/test và kiểm thử chuyển trạng thái trên PostgreSQL: pending.
- [ ] Kiểm thử UI Admin tạo lớp, mở đăng ký, bắt đầu, hoàn thành, hủy: pending.

### Lỗi 4 — Scope API lớp học phần theo vai trò

- [x] `GET /api/course-sections`: Admin xem toàn bộ; Giảng viên chỉ xem lớp có teaching assignment của chính mình.
- [x] `GET /api/course-sections/{id}`: kiểm tra quyền truy cập theo phân công ở backend; không dựa vào ẩn/hiện giao diện.
- [x] Truy vấn lọc/tìm kiếm được chuyển xuống repository và thực hiện bằng điều kiện `EXISTS` trên `teaching_assignments`.
- [x] Các API tạo/sửa/xóa tiếp tục yêu cầu Admin.
- [ ] Kiểm thử API bằng hai tài khoản Giảng viên A/B và Admin: pending.
- [ ] Kiểm tra tương thích frontend và các màn hình hiện gọi `/api/course-sections`: pending.

### Files đã cập nhật

- `CourseSectionService.java`
- `CourseSectionController.java`
- `CourseSectionRepository.java`

**Lưu ý:** Các thay đổi đã được commit trực tiếp lên `feature/university-student-management`, nhưng chưa được xác nhận bằng chạy Maven/test tích hợp hoặc thao tác UI thực tế. Không coi Lỗi 3 và 4 là nghiệm thu xong cho đến khi checklist kiểm thử phía trên đạt.


## 9. Xử lý xóa và lưu trữ hồ sơ sinh viên (2026-12-07)

- [x] Bổ sung trạng thái hồ sơ đại học `GRADUATED` và `ARCHIVED` bằng migration V14; không thay đổi trạng thái hay dữ liệu cũ.
- [x] Thêm API `GET /api/students/{id}/deletion-check` để trả số lượng liên kết học vụ trước khi thao tác.
- [x] Kiểm tra đăng ký học phần, điểm danh/điểm đại học, dữ liệu điểm danh/điểm phổ thông cũ và quan hệ lớp trưởng/lớp phó.
- [x] Khóa hồ sơ sinh viên trong transaction trước khi kiểm tra và xử lý xóa.
- [x] `DELETE /api/students/{id}`: chỉ xóa vật lý khi không có liên kết lịch sử; nếu có dữ liệu thì chuyển `ARCHIVED`, không xóa dây chuyền.
- [x] Chặn chỉnh sửa hồ sơ đã lưu trữ; hỗ trợ trạng thái `GRADUATED`.
- [x] Frontend hiển thị số lượng liên kết và xác nhận rõ hành động xóa vĩnh viễn hay lưu trữ.
- [x] Sửa thông báo lỗi ràng buộc dữ liệu; không tuyên bố có audit log khi chưa triển khai audit log riêng.
- [ ] Chạy Maven test/package và frontend lint/build sau khi pull thay đổi.
- [ ] Kiểm tra migration V14 trên bản sao database và xác nhận UI/API với hồ sơ có/không có lịch sử.

**Lưu ý:** `ARCHIVED` là trạng thái lưu trữ nghiệp vụ, không phải audit log. Hồ sơ lưu trữ vẫn nằm trong bảng `students`; hiện chưa có màn hình khôi phục hoặc nhật ký ai thực hiện thao tác.


## 10. Sửa lỗi hiển thị bảng điểm sau khi kết thúc học phần (2026-12-07)

- [x] Sửa truy vấn `GET /api/grades?courseSectionId=...` để tiếp tục trả về sinh viên có đăng ký `COMPLETED` và `FAILED`, không chỉ `REGISTERED/ACTIVE`.
- [x] Giữ nguyên điều kiện của API ghi điểm và ghi đè cấm thi: chỉ cho phép đăng ký còn hiệu lực (`REGISTERED/ACTIVE`), do đó hồ sơ điểm cuối kỳ được xem lại nhưng không thể sửa sau khi kết thúc.
- [x] `GradeCalculator.recalculateSection()` đã tính lại cho cả bốn trạng thái; truy vấn bảng điểm hiện đồng bộ với phạm vi tính toán.
- [ ] Chạy Maven test/package và kiểm tra giao diện bảng điểm với một sinh viên `COMPLETED`, một sinh viên `FAILED` và một sinh viên đang học.

**Phạm vi thay đổi:** chỉ mở rộng danh sách đọc bảng điểm; không thay đổi quy tắc tính điểm, trạng thái đăng ký hoặc quyền ghi điểm.


## 11. Siết vòng đời đăng ký học phần và đồng bộ lưu trữ sinh viên (2026-12-07)

- [x] Chỉ cho phép chuyển trạng thái theo luồng: `REGISTERED → ACTIVE/WITHDRAWN`; `ACTIVE → WITHDRAWN/COMPLETED/FAILED`.
- [x] `WITHDRAWN`, `COMPLETED`, `FAILED` là trạng thái kết thúc; không cho khôi phục hoặc chuyển qua lại. Gửi lại đúng trạng thái hiện tại là thao tác không thay đổi dữ liệu.
- [x] Chỉ cho phép chốt `COMPLETED/FAILED` khi lớp học phần đang `IN_PROGRESS`; ngăn chốt kết quả trước khi lớp bắt đầu hoặc sau khi đã đóng/hủy.
- [x] Khóa dòng đăng ký bằng `PESSIMISTIC_WRITE` khi cập nhật trạng thái và xóa để tránh hai thao tác quản trị đồng thời ghi đè trạng thái.
- [x] Chỉ cho phép xóa vật lý đăng ký ở trạng thái `REGISTERED`; không thể xóa `WITHDRAWN/COMPLETED/FAILED` rồi đăng ký lại để né quy tắc trạng thái cuối. Frontend cũng vô hiệu hóa nút xóa ở các trạng thái khác.
- [x] Khóa dòng sinh viên trong lúc tạo đăng ký học phần. Cùng cơ chế khóa với thao tác lưu trữ hồ sơ, tránh tạo đăng ký mới đồng thời với việc chuyển sinh viên sang `ARCHIVED`.
- [x] Bổ sung trạng thái đăng ký vào DTO bảng điểm để frontend phân biệt sinh viên đang học và đã chốt kết quả.
- [x] Khóa toàn bộ ô điểm, thêm lần điểm quá trình và thao tác ghi đè cấm thi đối với đăng ký đã kết thúc.
- [x] Frontend chỉ gửi dữ liệu điểm của đăng ký `REGISTERED/ACTIVE`; tránh gửi lại điểm của sinh viên `COMPLETED/FAILED` khiến toàn bộ batch bị từ chối.
- [x] Trang đăng ký học phần chỉ hiển thị các trạng thái chuyển tiếp hợp lệ; trạng thái cuối không còn cho chọn lại.
- [ ] Chạy Maven test/package và kiểm tra các chuyển trạng thái hợp lệ/không hợp lệ trên PostgreSQL.
- [ ] Kiểm tra đồng thời giữa tạo đăng ký và lưu trữ sinh viên bằng transaction riêng.

**Phạm vi:** thay đổi ở backend; chưa thay đổi nhãn hoặc lựa chọn trạng thái trên giao diện. Nếu frontend đang gửi các chuyển trạng thái cũ không còn hợp lệ, cần điều chỉnh sau khi rà soát màn hình quản lý đăng ký.


## 12. Rà soát điều kiện chốt kết quả học phần (2026-12-07)

- [x] Phát hiện lỗ hổng: Admin có thể chuyển đăng ký ACTIVE sang COMPLETED/FAILED chỉ dựa trên trạng thái lớp IN_PROGRESS, kể cả khi chưa có điểm tổng kết; việc này có thể khiến lớp học phần được đóng mà hồ sơ điểm còn trống.
- [x] Backend tính lại kết quả ngay trước khi chốt đăng ký.
- [x] Chỉ cho phép chốt COMPLETED/FAILED khi có total_score hợp lệ hoặc sinh viên bị cấm thi (exam_banned = TRUE).
- [x] Không thay đổi luồng WITHDRAWN và không thay đổi chính sách thời điểm/chỉnh sửa điểm danh đã được yêu cầu giữ nguyên.
- [ ] Chạy Maven test/package và kiểm tra trên PostgreSQL: một hồ sơ đủ điểm, một hồ sơ thiếu thành phần điểm, một hồ sơ bị cấm thi.

**Lưu ý:** Đây là kiểm tra ở tầng nghiệp vụ; cần kiểm thử tích hợp để xác nhận GradeCalculator và transaction hoạt động đúng trên database hiện tại.


## 13. Rà soát các lỗi 5–8 (2026-12-07)

Phạm vi tiếp tục theo danh sách lỗi đã thống nhất: giữ nguyên lỗi 1 và 2; lỗi 3 và 4 đã được triển khai trước đó. Không dùng ghi chú này thay cho kết quả kiểm thử.

### Lỗi 5 — Xóa / lưu trữ hồ sơ sinh viên
- **Đã triển khai:** kiểm tra số lượng đăng ký học phần, điểm danh và điểm đại học, dữ liệu điểm danh/điểm cũ, vai trò lớp trưởng; nếu có dữ liệu liên quan thì chuyển trạng thái `ARCHIVED`, nếu không có mới xóa vật lý.
- **Đã triển khai:** khóa hồ sơ sinh viên trong giao dịch xóa và khóa hồ sơ khi tạo đăng ký học phần để tránh tranh chấp giữa lưu trữ và đăng ký.
- **Cần xác minh:** chạy migration V14 trên PostgreSQL và kiểm thử hai nhánh xóa vật lý/lưu trữ với dữ liệu thực tế.

### Lỗi 6 — Vòng đời đăng ký học phần
- **Đã triển khai:** quy tắc chuyển trạng thái `REGISTERED → ACTIVE/WITHDRAWN`, `ACTIVE → WITHDRAWN/COMPLETED/FAILED`; các trạng thái `WITHDRAWN/COMPLETED/FAILED` là trạng thái kết thúc.
- **Đã triển khai:** khóa bản ghi đăng ký khi cập nhật/xóa; chỉ xóa vật lý đăng ký ở trạng thái `REGISTERED`; ngăn đăng ký lại một bản ghi đã rút.
- **Đã triển khai:** đồng bộ giao diện bảng điểm để không gửi/chỉnh sửa điểm của đăng ký đã kết thúc.
- **Cần rà soát thêm:** quy tắc nghiệp vụ xác định `COMPLETED` hay `FAILED` phải khớp kết quả điểm; hiện tại backend kiểm tra có kết quả tổng kết hoặc cấm thi nhưng chưa đối chiếu ngưỡng đạt/rớt. Không tự đặt ngưỡng khi chưa có quy định học vụ được thống nhất.

### Lỗi 7 — Trạng thái giảng viên và phân công
- **Phát hiện:** kiểm tra cũ chỉ bao quát một số phân công gắn với khoa/tổ bộ môn, có thể bỏ sót phân công giảng dạy khác hoặc phân công cố vấn học tập đang hoạt động.
- **Đã sửa trên nhánh:** khi đổi giảng viên khỏi trạng thái `ACTIVE`, backend kiểm tra toàn bộ phân công giảng dạy thuộc lớp chưa `COMPLETED/CANCELLED` và phân công cố vấn `ACTIVE`; yêu cầu xử lý các phân công trước.
- **Đã bổ sung:** khi đổi khoa, kiểm tra phân công lớp học phần và lớp cố vấn thuộc khoa khác.
- **Cần xác minh:** kiểm thử cập nhật trạng thái và đổi khoa qua API với giảng viên có từng loại phân công.

### Lỗi 8 — Tạo hàng loạt buổi học
- **Phát hiện:** giao diện cũ gọi POST từng buổi, nên một đợt có thể lưu một phần khi gặp buổi trùng lịch/phòng.
- **Đã sửa trên nhánh:** thêm `POST /api/course-sessions/bulk`, giới hạn 1–60 buổi và một lớp học phần cho mỗi đợt; lưu trong một giao dịch, flush từng buổi để phát hiện xung đột, rollback toàn bộ nếu một buổi không hợp lệ.
- **Đã sửa trên nhánh:** giao diện tạo nhanh gửi một request duy nhất và chỉ thông báo thành công khi cả đợt được lưu.
- **Cần xác minh:** thử một đợt hoàn toàn hợp lệ và một đợt có một ngày/phòng bị trùng; đợt lỗi phải không tạo thêm bất kỳ buổi nào.

### Commit triển khai trong đợt này
- `747aac3`: kiểm tra trạng thái giảng viên với mọi phân công đang hiệu lực.
- `dc3235e`: thêm API tạo hàng loạt buổi học theo giao dịch nguyên tử.
- `875fa20`: công khai endpoint tạo hàng loạt.
- `58287b6`: chuyển giao diện tạo nhanh sang endpoint hàng loạt.

### Trạng thái xác minh
- **Đã sửa mã nguồn:** lỗi 7 và lỗi 8.
- **Đã có triển khai từ trước, cần nghiệm thu:** lỗi 5 và lỗi 6.
- **Chưa xác nhận trong môi trường PostgreSQL thực tế:** migration V14, API tạo hàng loạt và các tình huống phân quyền/trạng thái.
- Chưa đánh dấu các mục trên là đã kiểm thử thành công nếu chưa có log chạy backend và kết quả API tương ứng.


## 14. Docker hóa đa môi trường (2026-12-08)

### Mục tiêu kiến trúc

- [x] Chọn Docker Compose dùng chung cho local, staging và production; cấu hình khác nhau qua environment/secrets.
- [x] PostgreSQL 16 chạy trong container, dữ liệu lưu ở named volume `student_management_postgres_data`.
- [x] Backend Spring Boot kết nối DB qua hostname nội bộ `db:5432`; không dùng `localhost` bên trong container.
- [x] Frontend Next.js chuyển tiếp `/api/*` qua `BACKEND_URL=http://api:8080`, giữ cookie cùng origin; không đưa hostname Docker nội bộ vào bundle trình duyệt.
- [x] Chỉ publish web và PostgreSQL lên loopback mặc định; API chỉ expose trong mạng Docker.
- [x] Healthcheck cho PostgreSQL, backend Actuator và frontend; Compose đợi dịch vụ phụ thuộc healthy.
- [x] Dockerfile backend/frontend dùng multi-stage build và chạy runtime bằng user không phải root.
- [x] Bật Next.js standalone output; thêm file env mẫu và ignore env secrets.
- [x] Viết hướng dẫn vận hành, backup/migration, cấu hình HTTPS và cảnh báo lệnh xóa volume.

### Files đã thêm / cập nhật

- `docker-compose.yml`
- `.env.docker.example`
- `docs/docker-deployment.md`
- `student-management-api/Dockerfile`
- `student-management-fe/student-management-main/Dockerfile`
- `student-management-fe/student-management-main/next.config.ts`
- `.gitignore`

### Việc chưa nghiệm thu

- [ ] Chạy `docker compose config` trên máy local sau khi tạo `.env`.
- [ ] Build cả hai image và khởi động đủ ba container.
- [ ] Xác nhận Flyway chạy hết migration V1–V14 trên PostgreSQL container.
- [ ] Kiểm tra login/logout, cookie HttpOnly, refresh trang và các request API qua proxy.
- [ ] Kiểm tra restart container không mất dữ liệu; thực hiện backup/restore thử.
- [ ] Kiểm thử các luồng nghiệp vụ Admin/Giảng viên sau khi chạy toàn hệ thống trong Docker.
- [ ] Thiết lập TLS reverse proxy, secret manager, backup định kỳ, log/monitoring và chính sách cập nhật image trước khi đưa ra Internet.

**Trạng thái:** cấu hình Docker đã được commit lên branch; chưa có xác nhận build/run trên Docker Engine thực tế. Không đánh dấu Docker là production-ready cho đến khi hoàn thành checklist nghiệm thu và hardening vận hành.


## 15. Điều chỉnh trạng thái giảng viên và cảnh báo phân công (2026-12-09)

- [x] Chỉ cho phép chọn trạng thái `MATERNITY` khi giới tính giảng viên là nữ; kiểm tra ở backend để không thể bỏ qua bằng cách gọi API trực tiếp.
- [x] Khi thay đổi trạng thái, API kiểm tra các lớp học phần chưa `COMPLETED/CANCELLED` và các lớp cố vấn có phân công `ACTIVE`.
- [x] Nếu còn phân công, giao diện hiển thị danh sách lớp học phần/lớp cố vấn cụ thể và yêu cầu người quản trị xác nhận.
- [x] Backend yêu cầu cờ xác nhận rõ ràng trong request cập nhật và kiểm tra lại phân công ngay lúc lưu, tránh trường hợp dữ liệu phân công phát sinh sau bước xem cảnh báo.
- [x] Không tự động xóa phân công giảng dạy hoặc kết thúc phân công cố vấn khi đổi trạng thái.
- [x] Giữ nguyên quy tắc bảo vệ trưởng khoa và không cho đổi khoa nếu còn phân công thuộc khoa khác.
- [ ] Chạy Maven test/package và frontend lint/build.
- [ ] Kiểm thử API: nữ chọn MATERNITY thành công; nam chọn MATERNITY bị từ chối; đổi trạng thái có phân công bị từ chối nếu thiếu cờ xác nhận và thành công nếu xác nhận.
- [ ] Kiểm thử UI với giảng viên có đồng thời lớp học phần và lớp cố vấn; xác nhận nút quay lại không lưu, xác nhận mới lưu và các phân công vẫn còn nguyên.

**Trạng thái:** đã cập nhật mã nguồn trực tiếp trên `feature/university-student-management`; chưa chạy kiểm thử cục bộ hoặc kiểm thử tích hợp. Không đánh dấu nghiệm thu cho đến khi checklist trên hoàn tất.


### Bổ sung xử lý lỗi xác nhận đổi trạng thái (2026-12-09)

- [x] Chỉ kiểm tra phân công thuộc khoa khác khi hồ sơ thực sự thay đổi khoa; không chặn thao tác chỉ đổi trạng thái.
- [x] Sửa khai báo TypeScript của `confirmAssignmentImpact` để truyền đúng cờ xác nhận.
- [x] Khi API từ chối cập nhật, giữ hộp thoại xác nhận và hiển thị nội dung lỗi thay vì đóng form hoặc để lỗi không hiển thị.
- [ ] Build lại Docker, kiểm thử xác nhận đổi trạng thái với giảng viên có lớp học phần/cố vấn.


## 16. Gộp trạng thái nghỉ và giữ nguyên chức vụ (2026-12-09)

- Bỏ `MATERNITY`; migration V15 chuyển dữ liệu cũ sang `LEAVE` ("Nghỉ công tác"). Thay cho các quy tắc về nghỉ thai sản ở mục 15.
- Đổi trạng thái không gỡ trưởng khoa, tổ trưởng, tổ bộ môn, lớp học phần hay lớp cố vấn.
- Phân công hoặc bổ nhiệm mới vẫn yêu cầu giảng viên đang công tác.
