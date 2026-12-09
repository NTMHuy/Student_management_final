package com.example.student_management_api.teacher;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.auth.ActorResolver;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * University teaching assignments are scoped to a course section, not a school class/subject pair.
 */
@RestController
@RequestMapping("/api/teaching-assignments")
public class TeachingAssignmentController {
    private final JdbcTemplate jdbc;
    private final ActorResolver actors;

    public TeachingAssignmentController(JdbcTemplate jdbc, ActorResolver actors) {
        this.jdbc = jdbc;
        this.actors = actors;
    }

    public record Assignment(
            Long id,
            Long teacherId,
            String teacherName,
            Long courseSectionId,
            String sectionCode,
            String sectionName,
            Long subjectId,
            String subjectCode,
            String subjectName,
            Long semesterId,
            String semesterName) {}

    public record AssignmentRequest(Long teacherId, Long courseSectionId) {}

    @GetMapping
    public List<Assignment> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long teacherId,
            @RequestParam(required = false) Long courseSectionId) {
        Actor actor = actors.from(jwt);
        if (!actor.isAdmin()) {
            if (actor.teacherId() == null
                    || (teacherId != null && !teacherId.equals(actor.teacherId()))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Bạn không có quyền xem phân công này");
            }
            teacherId = actor.teacherId();
        }

        return jdbc.query("""
                SELECT ta.id,
                       t.id AS teacher_id, t.full_name AS teacher_name,
                       cs.id AS course_section_id, cs.section_code, cs.section_name,
                       s.id AS subject_id, s.subject_code, s.name AS subject_name,
                       sem.id AS semester_id, sem.name AS semester_name
                FROM teaching_assignments ta
                JOIN teachers t ON t.id = ta.teacher_id
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN subjects s ON s.id = cs.subject_id
                JOIN semesters sem ON sem.id = cs.semester_id
                WHERE (CAST(? AS BIGINT) IS NULL OR ta.teacher_id = ?)
                  AND (CAST(? AS BIGINT) IS NULL OR ta.course_section_id = ?)
                ORDER BY t.full_name, sem.academic_year, sem.term_number, cs.section_code
                """,
                (rs, row) -> new Assignment(
                        rs.getLong("id"),
                        rs.getLong("teacher_id"),
                        rs.getString("teacher_name"),
                        rs.getLong("course_section_id"),
                        rs.getString("section_code"),
                        rs.getString("section_name"),
                        rs.getLong("subject_id"),
                        rs.getString("subject_code"),
                        rs.getString("subject_name"),
                        rs.getLong("semester_id"),
                        rs.getString("semester_name")),
                teacherId, teacherId, courseSectionId, courseSectionId);
    }

    /** Lớp học phần mà một giảng viên có thể được phân công (dùng cho ô chọn ở trang phân công). */
    public record EligibleSection(
            Long id,
            String sectionCode,
            String sectionName,
            Long subjectId,
            String subjectCode,
            String subjectName,
            Long semesterId,
            String semesterName,
            String status) {}

    /**
     * Danh sách lớp học phần giảng viên này dạy được. Dùng chung quy tắc với {@link #requireEligible}:
     * giảng viên đang công tác, môn thuộc đúng khoa, nếu môn giao cho tổ bộ môn thì phải cùng tổ,
     * lớp chưa kết thúc/huỷ. Loại thêm các lớp giảng viên đã được phân công để không chọn trùng.
     */
    @GetMapping("/eligible-sections")
    public List<EligibleSection> eligibleSections(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam Long teacherId) {
        actors.from(jwt).requireAdmin();

        List<java.util.Map<String, Object>> teacher = jdbc.queryForList(
                "SELECT status, department_id, group_id FROM teachers WHERE id = ?", teacherId);
        if (teacher.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giảng viên không tồn tại");
        }
        Object departmentId = teacher.get(0).get("department_id");
        if (!"ACTIVE".equals(teacher.get(0).get("status")) || departmentId == null) {
            return List.of();
        }
        Object groupId = teacher.get(0).get("group_id");

        return jdbc.query("""
                SELECT cs.id, cs.section_code, cs.section_name,
                       s.id AS subject_id, s.subject_code, s.name AS subject_name,
                       sem.id AS semester_id, sem.name AS semester_name, cs.status
                FROM course_sections cs
                JOIN subjects s ON s.id = cs.subject_id
                JOIN semesters sem ON sem.id = cs.semester_id
                WHERE cs.status NOT IN ('COMPLETED', 'CANCELLED')
                  AND s.department_id = ?
                  AND (s.group_id IS NULL OR s.group_id = CAST(? AS BIGINT))
                  AND NOT EXISTS (
                      SELECT 1 FROM teaching_assignments ta
                      WHERE ta.course_section_id = cs.id AND ta.teacher_id = ?)
                ORDER BY sem.academic_year DESC, sem.term_number DESC, s.name, cs.section_code
                """,
                (rs, row) -> new EligibleSection(
                        rs.getLong("id"),
                        rs.getString("section_code"),
                        rs.getString("section_name"),
                        rs.getLong("subject_id"),
                        rs.getString("subject_code"),
                        rs.getString("subject_name"),
                        rs.getLong("semester_id"),
                        rs.getString("semester_name"),
                        rs.getString("status")),
                departmentId, groupId, teacherId);
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public Assignment create(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody AssignmentRequest request) {
        actors.from(jwt).requireAdmin();
        if (request == null || request.teacherId() == null || request.courseSectionId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cần chọn giáo viên và lớp học phần");
        }

        requireEligible(request.teacherId(), request.courseSectionId());

        try {
            jdbc.update("""
                    INSERT INTO teaching_assignments (teacher_id, course_section_id)
                    VALUES (?, ?)
                    """, request.teacherId(), request.courseSectionId());
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Giáo viên đã được phân công vào lớp học phần này");
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Giáo viên hoặc lớp học phần không tồn tại");
        }

        return findAssignment(request.teacherId(), request.courseSectionId());
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        actors.from(jwt).requireAdmin();
        int deleted = jdbc.update("DELETE FROM teaching_assignments WHERE id = ?", id);
        if (deleted == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Không tìm thấy phân công giảng dạy");
        }
    }

    /**
     * Giảng viên chỉ được dạy môn thuộc khoa của mình, phải đang công tác,
     * và học phần chưa kết thúc hoặc bị huỷ.
     */
    private void requireEligible(Long teacherId, Long courseSectionId) {
        List<java.util.Map<String, Object>> teacher = jdbc.queryForList(
                "SELECT status, department_id, group_id FROM teachers WHERE id = ?", teacherId);
        if (teacher.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giảng viên không tồn tại");
        }
        List<java.util.Map<String, Object>> section = jdbc.queryForList("""
                SELECT cs.status, s.department_id, s.group_id, s.name AS subject_name
                FROM course_sections cs JOIN subjects s ON s.id = cs.subject_id
                WHERE cs.id = ?
                """, courseSectionId);
        if (section.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lớp học phần không tồn tại");
        }
        if (!"ACTIVE".equals(teacher.get(0).get("status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Chỉ phân công được giảng viên đang công tác");
        }
        Object sectionStatus = section.get(0).get("status");
        if ("COMPLETED".equals(sectionStatus) || "CANCELLED".equals(sectionStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Không thể phân công cho lớp học phần đã kết thúc hoặc bị huỷ");
        }
        Object teacherDept = teacher.get(0).get("department_id");
        Object subjectDept = section.get(0).get("department_id");
        if (teacherDept == null || subjectDept == null
                || ((Number) teacherDept).longValue() != ((Number) subjectDept).longValue()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Giảng viên không thuộc khoa phụ trách môn " + section.get(0).get("subject_name"));
        }
        // Môn đã giao cho một tổ bộ môn thì chỉ giảng viên của tổ đó được dạy.
        Object subjectGroup = section.get(0).get("group_id");
        Object teacherGroup = teacher.get(0).get("group_id");
        if (subjectGroup != null
                && (teacherGroup == null
                    || ((Number) teacherGroup).longValue() != ((Number) subjectGroup).longValue())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Môn " + section.get(0).get("subject_name")
                    + " thuộc tổ bộ môn khác; giảng viên không thuộc tổ phụ trách môn này");
        }
    }

    private Assignment findAssignment(Long teacherId, Long courseSectionId) {
        return jdbc.queryForObject("""
                SELECT ta.id,
                       t.id AS teacher_id, t.full_name AS teacher_name,
                       cs.id AS course_section_id, cs.section_code, cs.section_name,
                       s.id AS subject_id, s.subject_code, s.name AS subject_name,
                       sem.id AS semester_id, sem.name AS semester_name
                FROM teaching_assignments ta
                JOIN teachers t ON t.id = ta.teacher_id
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN subjects s ON s.id = cs.subject_id
                JOIN semesters sem ON sem.id = cs.semester_id
                WHERE ta.teacher_id = ? AND ta.course_section_id = ?
                """,
                (rs, row) -> new Assignment(
                        rs.getLong("id"),
                        rs.getLong("teacher_id"),
                        rs.getString("teacher_name"),
                        rs.getLong("course_section_id"),
                        rs.getString("section_code"),
                        rs.getString("section_name"),
                        rs.getLong("subject_id"),
                        rs.getString("subject_code"),
                        rs.getString("subject_name"),
                        rs.getLong("semester_id"),
                        rs.getString("semester_name")),
                teacherId, courseSectionId);
    }
}