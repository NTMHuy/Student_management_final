package com.example.student_management_api.teacher;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Gender;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.department.Department;
import com.example.student_management_api.department.DepartmentRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class TeacherService {

    private final TeacherRepository teachers;
    private final DepartmentRepository departments;
    private final JdbcTemplate jdbc;

    public TeacherService(TeacherRepository teachers, DepartmentRepository departments, JdbcTemplate jdbc) {
        this.teachers = teachers;
        this.departments = departments;
        this.jdbc = jdbc;
    }

    public List<TeacherResponse> list(String search, String department, String status, String degree) {
        String q = Text.normalizeQuery(search);
        String dep = Text.normalizeQuery(department);
        String deg = Text.normalizeQuery(degree);
        Teacher.Status st = Text.parseEnum(Teacher.Status.class, status, "Trạng thái không hợp lệ");

        return teachers.findAllByOrderByTeacherCode().stream()
                .filter(t -> q.isEmpty()
                        || Text.containsIgnoreCase(t.getTeacherCode(), q)
                        || Text.containsIgnoreCase(t.getFullName(), q)
                        || Text.containsIgnoreCase(t.getEmail(), q)
                        || Text.containsIgnoreCase(t.getPhone(), q)
                        || Text.containsIgnoreCase(t.getTitleRole(), q))
                .filter(t -> dep.isEmpty() || Text.containsIgnoreCase(t.getDepartment(), dep))
                .filter(t -> deg.isEmpty() || Text.containsIgnoreCase(t.getDegree(), deg))
                .filter(t -> st == null || t.getStatus() == st)
                .map(TeacherResponse::from)
                .toList();
    }

    public TeacherResponse get(Long id) {
        return TeacherResponse.from(find(id));
    }

    @Transactional
    public TeacherResponse create(Actor actor, TeacherRequest request) {
        actor.requireAdmin();
        Teacher teacher = new Teacher();
        apply(teacher, request, null);
        // Mã tạm để thỏa NOT NULL / UNIQUE, rồi đặt mã thật theo id vừa sinh
        teacher.setTeacherCode("TMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
        teachers.saveAndFlush(teacher);
        teacher.setTeacherCode("GV-" + (1000 + teacher.getId()));
        return TeacherResponse.from(teacher);
    }

    @Transactional
    public TeacherResponse update(Actor actor, Long id, TeacherRequest request) {
        actor.requireAdmin();
        Teacher teacher = find(id);
        apply(teacher, request, id);
        return TeacherResponse.from(teacher);
    }

    @Transactional
    public void delete(Actor actor, Long id) {
        actor.requireAdmin();
        // classes.homeroom_teacher_id, subjects.head_teacher_id, users.teacher_id: ON DELETE SET NULL
        teachers.delete(find(id));
    }

    private Teacher find(Long id) {
        return teachers.findById(id).orElseThrow(() -> Text.notFound("Không tìm thấy giảng viên"));
    }

    /**
     * Bảo vệ tính nhất quán giữa hồ sơ công tác và các phân công còn hiệu lực.
     * Các lớp DRAFT/OPEN/IN_PROGRESS vẫn là phân công đang hoạt động; chỉ lớp
     * COMPLETED/CANCELLED mới được xem là đã kết thúc.
     */
    private void requireConsistentWithExistingRoles(Long teacherId, Department newDepartment,
                                                    Teacher.Status newStatus) {
        departments.findByHeadTeacherId(teacherId).ifPresent(headOf -> {
            boolean leaving = !headOf.getId().equals(newDepartment.getId());
            boolean inactive = newStatus != Teacher.Status.ACTIVE;
            if (leaving || inactive) {
                throw Text.conflict("Giảng viên đang là trưởng khoa " + headOf.getName()
                        + ". Hãy chỉ định trưởng khoa khác trước khi đổi khoa hoặc ngừng công tác");
            }
        });

        if (newStatus != Teacher.Status.ACTIVE) {
            Integer activeTeaching = jdbc.queryForObject("""
                    SELECT count(*)
                    FROM teaching_assignments ta
                    JOIN course_sections cs ON cs.id = ta.course_section_id
                    WHERE ta.teacher_id = ?
                      AND cs.status NOT IN ('COMPLETED', 'CANCELLED')
                    """, Integer.class, teacherId);
            if (activeTeaching != null && activeTeaching > 0) {
                throw Text.conflict("Giảng viên còn " + activeTeaching
                        + " phân công giảng dạy chưa kết thúc. Hãy kết thúc hoặc huỷ các lớp học phần đó trước khi chuyển trạng thái công tác");
            }

            Integer activeAdvisory = jdbc.queryForObject("""
                    SELECT count(*)
                    FROM homeroom_assignments
                    WHERE teacher_id = ? AND status = 'ACTIVE'
                    """, Integer.class, teacherId);
            if (activeAdvisory != null && activeAdvisory > 0) {
                throw Text.conflict("Giảng viên còn " + activeAdvisory
                        + " phân công cố vấn học tập đang hoạt động. Hãy kết thúc phân công cố vấn trước khi chuyển trạng thái công tác");
            }
        }

        Integer foreign = jdbc.queryForObject("""
                SELECT count(*)
                FROM teaching_assignments ta
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN subjects s ON s.id = cs.subject_id
                WHERE ta.teacher_id = ?
                  AND cs.status NOT IN ('COMPLETED', 'CANCELLED')
                  AND s.department_id IS DISTINCT FROM ?
                """, Integer.class, teacherId, newDepartment.getId());
        if (foreign != null && foreign > 0) {
            throw Text.conflict("Giảng viên còn được phân công lớp học phần của khoa khác. "
                    + "Hãy xử lý các phân công đó trước khi đổi khoa");
        }

        Integer advisoryInOtherDepartment = jdbc.queryForObject("""
                SELECT count(*)
                FROM homeroom_assignments ha
                JOIN student_classes sc ON sc.id = ha.student_class_id
                JOIN majors m ON m.id = sc.major_id
                WHERE ha.teacher_id = ?
                  AND ha.status = 'ACTIVE'
                  AND m.department_id IS DISTINCT FROM ?
                """, Integer.class, teacherId, newDepartment.getId());
        if (advisoryInOtherDepartment != null && advisoryInOtherDepartment > 0) {
            throw Text.conflict("Giảng viên còn phụ trách lớp cố vấn thuộc khoa khác. "
                    + "Hãy kết thúc phân công cố vấn đó trước khi đổi khoa");
        }
    }

    private void apply(Teacher teacher, TeacherRequest r, Long selfId) {
        Gender gender = Text.parseEnum(Gender.class, r.gender(), "Giới tính không hợp lệ");
        if (gender != Gender.MALE && gender != Gender.FEMALE) {
            throw Text.badRequest("Giới tính không hợp lệ");
        }

        String email = Text.blankToNull(r.email());
        if (email != null) {
            email = email.toLowerCase();
            Optional<Teacher> existing = teachers.findByEmailIgnoreCase(email);
            if (existing.isPresent() && !existing.get().getId().equals(selfId)) {
                throw Text.conflict("Email đã được dùng bởi giảng viên khác");
            }
        }

        Teacher.Status status = Text.parseEnum(Teacher.Status.class, r.status(), "Trạng thái không hợp lệ");
        if (status != null) {
            teacher.setStatus(status);
        }

        // Giao diện gửi tên khoa chọn từ /api/departments; chuẩn hoá về departments.id.
        Department department = departments.findFirstByNameIgnoreCase(r.department().trim())
                .orElseThrow(() -> Text.badRequest("Khoa không tồn tại. Vui lòng chọn khoa trong danh sách"));
        if (department.getStatus() != Department.Status.ACTIVE) {
            throw Text.badRequest("Không thể gán giảng viên vào khoa đã ngừng hoạt động");
        }
        if (selfId != null) {
            requireConsistentWithExistingRoles(selfId, department, teacher.getStatus());
        }

        teacher.setFullName(r.fullName().trim());
        teacher.setGender(gender);
        teacher.setDateOfBirth(r.dateOfBirth());
        teacher.setEmail(email);
        teacher.setPhone(Text.blankToNull(r.phone()));
        // Đổi khoa hoặc ngừng công tác thì rời tổ bộ môn (tổ phải cùng khoa với giảng viên).
        if (teacher.getGroupId() != null
                && (!department.getId().equals(teacher.getDepartmentId())
                    || teacher.getStatus() != Teacher.Status.ACTIVE)) {
            jdbc.update("UPDATE department_groups SET head_teacher_id = NULL WHERE head_teacher_id = ?",
                    teacher.getId());
            teacher.setGroupId(null);
        }
        teacher.setDepartment(department.getName());
        teacher.setDepartmentId(department.getId());
        teacher.setDegree(Text.blankToNull(r.degree()));
        teacher.setTitleRole(Text.blankToNull(r.titleRole()));
        teacher.setSubjectTaught(Text.blankToNull(r.subjectTaught()));
        teacher.setNotes(Text.blankToNull(r.notes()));
    }
}
