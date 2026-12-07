package com.example.student_management_api.enrollment;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.grade.GradeCalculator;
import com.example.student_management_api.coursesection.CourseSection;
import com.example.student_management_api.coursesection.CourseSectionRepository;
import com.example.student_management_api.student.Student;
import com.example.student_management_api.student.StudentRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class EnrollmentService {
    private static final List<Enrollment.Status> CAPACITY_STATUSES =
        List.of(Enrollment.Status.REGISTERED, Enrollment.Status.ACTIVE);

    private final EnrollmentRepository enrollments;
    private final StudentRepository students;
    private final CourseSectionRepository sections;
    private final JdbcTemplate jdbc;
    private final GradeCalculator gradeCalculator;

    public EnrollmentService(EnrollmentRepository enrollments, StudentRepository students,
                             CourseSectionRepository sections, JdbcTemplate jdbc,
                             GradeCalculator gradeCalculator) {
        this.enrollments = enrollments;
        this.students = students;
        this.sections = sections;
        this.jdbc = jdbc;
        this.gradeCalculator = gradeCalculator;
    }

    public List<EnrollmentResponse> list(Actor actor, Long courseSectionId, Long studentId, String status) {
        Enrollment.Status parsed = Text.parseEnum(
            Enrollment.Status.class, status, "Trạng thái đăng ký học phần không hợp lệ");
        List<Long> allowed = assignedSectionIds(actor);
        if (!actor.isAdmin() && courseSectionId != null && !allowed.contains(courseSectionId)) {
            throw Text.forbidden("Bạn không được phân công lớp học phần này");
        }
        if (!actor.isAdmin() && allowed.isEmpty()) return List.of();
        return enrollments.searchForActor(actor.isAdmin(), actor.isAdmin() ? List.of(0L) : allowed,
                courseSectionId, studentId, parsed)
            .stream()
            .map(EnrollmentResponse::from)
            .toList();
    }


    public record StudentCandidate(Long studentId, String studentCode, String fullName,
            String classCode, String className, String majorName) {}

    public List<StudentCandidate> eligibleStudents(Actor actor, Long courseSectionId, String search) {
        if (courseSectionId == null) throw Text.badRequest("Vui lòng chọn lớp học phần");
        requireSectionAccess(actor, courseSectionId);
        Integer sectionOpen = jdbc.queryForObject(
            "SELECT count(*) FROM course_sections WHERE id = ? AND status = 'OPEN'",
            Integer.class, courseSectionId);
        if (sectionOpen == null || sectionOpen == 0) {
            throw Text.conflict("Chỉ có thể thêm sinh viên khi lớp học phần đang mở đăng ký");
        }
        Integer occupied = jdbc.queryForObject("""
            SELECT count(*) FROM enrollments
            WHERE course_section_id = ? AND status IN ('REGISTERED', 'ACTIVE')
            """, Integer.class, courseSectionId);
        Integer capacity = jdbc.queryForObject(
            "SELECT capacity FROM course_sections WHERE id = ?", Integer.class, courseSectionId);
        if (capacity != null && occupied != null && occupied >= capacity) {
            throw Text.conflict("Lớp học phần đã đủ sĩ số");
        }

        String query = search == null ? "" : search.trim().toLowerCase();
        return jdbc.query("""
            SELECT st.id, st.student_code, st.full_name,
                   sc.class_code, sc.class_name, m.name AS major_name
            FROM students st
            JOIN student_classes sc ON sc.id = st.student_class_id
            JOIN majors m ON m.id = sc.major_id
            JOIN course_sections cs ON cs.id = ?
            WHERE st.status = 'ACTIVE'
              AND sc.status = 'ACTIVE'
              AND NOT EXISTS (
                SELECT 1 FROM enrollments e
                WHERE e.student_id = st.id AND e.course_section_id = cs.id
              )
              AND EXISTS (SELECT 1 FROM subject_majors sm
                          WHERE sm.subject_id = cs.subject_id AND sm.major_id = sc.major_id)
              AND (? = '' OR lower(st.student_code) LIKE ?
                   OR lower(st.full_name) LIKE ? OR lower(sc.class_code) LIKE ?)
            ORDER BY st.student_code
            LIMIT 100
            """, (rs, n) -> new StudentCandidate(rs.getLong("id"), rs.getString("student_code"),
                rs.getString("full_name"), rs.getString("class_code"),
                rs.getString("class_name"), rs.getString("major_name")),
            courseSectionId, query, "%" + query + "%", "%" + query + "%", "%" + query + "%");
    }

    public EnrollmentResponse get(Actor actor, Long id) {
        Enrollment enrollment = find(id);
        requireSectionAccess(actor, enrollment.getCourseSection().getId());
        return EnrollmentResponse.from(enrollment);
    }

    @Transactional
    public EnrollmentResponse create(Actor actor, EnrollmentRequest request) {
        if (request == null || request.studentId() == null || request.courseSectionId() == null) {
            throw Text.badRequest("Vui lòng chọn sinh viên và lớp học phần");
        }
        Student student = students.findWithStudentClassByIdForUpdate(request.studentId())
            .orElseThrow(() -> Text.badRequest("Sinh viên không tồn tại"));
        if (student.getStudentClass() == null) {
            throw Text.conflict("Chỉ được đăng ký sinh viên thuộc hệ đào tạo đại học");
        }
        if (student.getStatus() != Student.Status.ACTIVE) {
            throw Text.conflict("Chỉ được đăng ký sinh viên đang học");
        }

        // Lock the section row to serialize concurrent registrations and protect capacity.
        CourseSection section = sections.findByIdForUpdate(request.courseSectionId())
            .orElseThrow(() -> Text.badRequest("Lớp học phần không tồn tại"));
        requireSectionAccess(actor, section.getId());
        if (section.getStatus() != CourseSection.Status.OPEN) {
            throw Text.conflict("Lớp học phần chưa mở đăng ký hoặc đã đóng");
        }

        // A course may be shared by several majors, but a student can only enroll
        // when their major is included in the subject's curriculum mapping.
        Integer hasCurriculum = jdbc.queryForObject(
            "SELECT count(*) FROM subject_majors WHERE subject_id = ?",
            Integer.class, section.getSubject().getId());
        if (hasCurriculum == null || hasCurriculum == 0) {
            throw Text.conflict("Môn học chưa được cấu hình ngành áp dụng. Vui lòng liên hệ quản trị viên");
        }
        Integer eligible = jdbc.queryForObject("""
            SELECT count(*) FROM subject_majors
            WHERE subject_id = ? AND major_id = ?
            """, Integer.class, section.getSubject().getId(),
            student.getStudentClass().getMajor().getId());
        if (eligible == null || eligible == 0) {
            throw Text.conflict("Ngành đào tạo của sinh viên không áp dụng môn học phần này");
        }

        Enrollment previous = enrollments.findByStudentIdAndCourseSectionId(student.getId(), section.getId())
            .orElse(null);
        if (previous != null) {
            if (previous.getStatus() == Enrollment.Status.WITHDRAWN) {
                throw Text.conflict("Sinh viên đã rút khỏi lớp học phần này và không thể đăng ký lại");
            }
            throw Text.conflict("Sinh viên đã có trong danh sách lớp học phần");
        }

        long occupied = enrollments.countByCourseSectionIdAndStatusIn(section.getId(), CAPACITY_STATUSES);
        if (occupied >= section.getCapacity()) {
            throw Text.conflict("Lớp học phần đã đủ sĩ số");
        }

        Enrollment enrollment = new Enrollment();
        enrollment.setStudent(student);
        enrollment.setCourseSection(section);
        enrollment.setStatus(Enrollment.Status.REGISTERED);
        return EnrollmentResponse.from(enrollments.saveAndFlush(enrollment));
    }

    @Transactional
    public EnrollmentResponse updateStatus(Actor actor, Long id, String status) {
        actor.requireAdmin();
        Enrollment enrollment = enrollments.findByIdForUpdate(id)
            .orElseThrow(() -> Text.notFound("Không tìm thấy đăng ký học phần"));
        Enrollment.Status next = Text.parseEnum(
            Enrollment.Status.class, status, "Trạng thái đăng ký học phần không hợp lệ");
        if (next == null) throw Text.badRequest("Vui lòng cung cấp trạng thái mới");
        Enrollment.Status current = enrollment.getStatus();
        if (current == next) return EnrollmentResponse.from(enrollment);

        boolean allowed = switch (current) {
            case REGISTERED -> next == Enrollment.Status.ACTIVE || next == Enrollment.Status.WITHDRAWN;
            case ACTIVE -> next == Enrollment.Status.WITHDRAWN
                    || next == Enrollment.Status.COMPLETED || next == Enrollment.Status.FAILED;
            case WITHDRAWN, COMPLETED, FAILED -> false;
        };
        if (!allowed) {
            throw Text.conflict("Không thể chuyển trạng thái đăng ký từ " + current + " sang " + next);
        }
        if (next == Enrollment.Status.COMPLETED || next == Enrollment.Status.FAILED) {
            if (enrollment.getCourseSection().getStatus() != CourseSection.Status.IN_PROGRESS) {
                throw Text.conflict("Chỉ được chốt kết quả sinh viên khi lớp học phần đang diễn ra");
            }

            // Recalculate immediately before finalizing so an outdated/missing result
            // cannot be used to close an enrollment without a valid academic outcome.
            gradeCalculator.recalculate(enrollment.getId());
            Integer hasFinalOutcome = jdbc.queryForObject("""
                SELECT count(*) FROM university_grade_results
                WHERE enrollment_id = ? AND (total_score IS NOT NULL OR exam_banned = TRUE)
                """, Integer.class, enrollment.getId());
            if (hasFinalOutcome == null || hasFinalOutcome == 0) {
                throw Text.conflict(
                    "Chưa thể chốt kết quả học phần: cần đủ các thành phần điểm có trọng số hoặc sinh viên đã bị cấm thi");
            }
        }
        if (next == Enrollment.Status.WITHDRAWN) enrollment.setWithdrawnAt(Instant.now());
        else enrollment.setWithdrawnAt(null);
        enrollment.setStatus(next);
        return EnrollmentResponse.from(enrollment);
    }

    @Transactional
    public void delete(Actor actor, Long id) {
        Enrollment enrollment = enrollments.findByIdForUpdate(id)
            .orElseThrow(() -> Text.notFound("Không tìm thấy đăng ký học phần"));
        // Physical deletion is only for a mistaken, not-yet-started registration.
        // Final/withdrawn states must remain as history and must not be bypassed by deleting/re-registering.
        if (enrollment.getStatus() != Enrollment.Status.REGISTERED) {
            throw Text.conflict("Chỉ được xoá đăng ký ở trạng thái Đã đăng ký. Với sinh viên đang học, hãy chuyển sang Đã rút; đăng ký đã chốt phải được giữ để bảo toàn lịch sử.");
        }
        if (!actor.isAdmin()) {
            requireSectionAccess(actor, enrollment.getCourseSection().getId());
        }
        Integer used = jdbc.queryForObject("""
            SELECT (SELECT count(*) FROM university_attendance_records WHERE enrollment_id = ?)
                 + (SELECT count(*) FROM university_grade_records WHERE enrollment_id = ?)
            """, Integer.class, id, id);
        if (used != null && used > 0) {
            throw Text.conflict("Sinh viên đã có dữ liệu điểm danh hoặc điểm số trong lớp này, không thể xoá đăng ký. "
                + "Hãy chuyển trạng thái sang \"Đã rút\"");
        }
        // Kết quả tổng hợp (nếu có) chỉ chứa giá trị tính tự động, xoá cùng đăng ký.
        jdbc.update("DELETE FROM university_grade_results WHERE enrollment_id = ?", id);
        enrollments.delete(enrollment);
        enrollments.flush();
    }

    public void requireSectionAccess(Actor actor, Long sectionId) {
        if (actor.isAdmin()) return;
        if (actor.teacherId() == null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
        Integer allowed = jdbc.queryForObject("""
            SELECT count(*) FROM teaching_assignments
            WHERE teacher_id = ? AND course_section_id = ?
            """, Integer.class, actor.teacherId(), sectionId);
        if (allowed == null || allowed == 0) {
            throw Text.forbidden("Bạn không được phân công lớp học phần này");
        }
    }

    public List<Long> assignedSectionIds(Actor actor) {
        if (actor.isAdmin()) return List.of();
        if (actor.teacherId() == null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
        return jdbc.queryForList(
            "SELECT course_section_id FROM teaching_assignments WHERE teacher_id = ?",
            Long.class, actor.teacherId());
    }

    private Enrollment find(Long id) {
        return enrollments.findById(id)
            .orElseThrow(() -> Text.notFound("Không tìm thấy đăng ký học phần"));
    }
}
