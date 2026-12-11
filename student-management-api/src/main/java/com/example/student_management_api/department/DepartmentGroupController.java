package com.example.student_management_api.department;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.auth.ActorResolver;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Tổ bộ môn: đơn vị con của khoa. Giảng viên thuộc tối đa một tổ, môn học thuộc tối đa một tổ;
 * giảng viên và môn học của một tổ phải cùng khoa với tổ đó. Môn đã có tổ chỉ được phân công cho
 * giảng viên của chính tổ đó (xem TeachingAssignmentController).
 */
@RestController
@RequestMapping("/api/department-groups")
public class DepartmentGroupController {
    private final JdbcTemplate jdbc;
    private final ActorResolver actors;

    public DepartmentGroupController(JdbcTemplate jdbc, ActorResolver actors) {
        this.jdbc = jdbc;
        this.actors = actors;
    }

    public record Group(Long id, Long departmentId, String departmentName, String groupCode,
            String name, String description, Long headTeacherId, String headTeacherName,
            String status, int teacherCount, int subjectCount) {}

    public record GroupRequest(Long departmentId, String groupCode, String name,
            String description, String status, Long headTeacherId) {}

    private static final String SELECT = """
            SELECT g.id, g.department_id, d.name AS department_name, g.group_code, g.name,
                   g.description, g.head_teacher_id, t.full_name AS head_name, g.status,
                   (SELECT count(*) FROM teachers x WHERE x.group_id = g.id) AS teacher_count,
                   (SELECT count(*) FROM subjects x WHERE x.group_id = g.id) AS subject_count
            FROM department_groups g
            JOIN departments d ON d.id = g.department_id
            LEFT JOIN teachers t ON t.id = g.head_teacher_id
            """;

    private static Group map(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
        long head = rs.getLong("head_teacher_id");
        Long headId = rs.wasNull() ? null : head;
        return new Group(rs.getLong("id"), rs.getLong("department_id"), rs.getString("department_name"),
                rs.getString("group_code"), rs.getString("name"), rs.getString("description"),
                headId, rs.getString("head_name"), rs.getString("status"),
                rs.getInt("teacher_count"), rs.getInt("subject_count"));
    }

    @GetMapping
    public List<Group> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long departmentId) {
        actors.from(jwt);
        return jdbc.query(SELECT + """
                WHERE (CAST(? AS BIGINT) IS NULL OR g.department_id = ?)
                ORDER BY d.name, g.group_code
                """, DepartmentGroupController::map, departmentId, departmentId);
    }

    @GetMapping("/{id}")
    public Group get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        actors.from(jwt);
        return find(id);
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public Group create(@AuthenticationPrincipal Jwt jwt, @RequestBody GroupRequest r) {
        actors.from(jwt).requireAdmin();
        if (r == null || r.departmentId() == null || blank(r.groupCode()) || blank(r.name())) {
            throw bad("Cần nhập khoa, mã tổ và tên tổ bộ môn");
        }
        Integer ok = jdbc.queryForObject(
                "SELECT count(*) FROM departments WHERE id = ? AND status = 'ACTIVE'",
                Integer.class, r.departmentId());
        if (ok == null || ok == 0) throw bad("Khoa không tồn tại hoặc đã ngừng hoạt động");
        try {
            Long id = jdbc.queryForObject("""
                    INSERT INTO department_groups (department_id, group_code, name, description)
                    VALUES (?, ?, ?, ?) RETURNING id
                    """, Long.class, r.departmentId(), r.groupCode().trim().toUpperCase(),
                    r.name().trim(), blank(r.description()) ? null : r.description().trim());
            return find(id);
        } catch (DuplicateKeyException ex) {
            throw conflict("Mã tổ hoặc tên tổ đã tồn tại trong khoa");
        }
    }

    /** Khoa của tổ không đổi được. headTeacherId = null nghĩa là bỏ chỉ định tổ trưởng. */
    @PutMapping("/{id}")
    @Transactional
    public Group update(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @RequestBody GroupRequest r) {
        actors.from(jwt).requireAdmin();
        find(id);
        if (r == null || blank(r.groupCode()) || blank(r.name())) throw bad("Cần nhập mã tổ và tên tổ bộ môn");
        String status = r.status() == null ? "ACTIVE" : r.status().trim().toUpperCase();
        if (!List.of("ACTIVE", "INACTIVE").contains(status)) throw bad("Trạng thái tổ bộ môn không hợp lệ");
        Object currentHead = jdbc.queryForList(
                "SELECT head_teacher_id FROM department_groups WHERE id = ?", id).get(0).get("head_teacher_id");
        boolean keepsHead = currentHead != null && r.headTeacherId() != null
                && ((Number) currentHead).longValue() == r.headTeacherId().longValue();
        if (r.headTeacherId() != null && !keepsHead) {
            Integer ok = jdbc.queryForObject("""
                    SELECT count(*) FROM teachers WHERE id = ? AND status = 'ACTIVE' AND group_id = ?
                    """, Integer.class, r.headTeacherId(), id);
            if (ok == null || ok == 0) {
                throw bad("Tổ trưởng phải là giảng viên đang công tác và thuộc chính tổ này");
            }
        }
        try {
            jdbc.update("""
                    UPDATE department_groups
                    SET group_code = ?, name = ?, description = ?, status = ?, head_teacher_id = ?,
                        updated_at = now()
                    WHERE id = ?
                    """, r.groupCode().trim().toUpperCase(), r.name().trim(),
                    blank(r.description()) ? null : r.description().trim(), status, r.headTeacherId(), id);
        } catch (DuplicateKeyException ex) {
            throw conflict("Mã tổ, tên tổ hoặc tổ trưởng bị trùng với tổ khác");
        }
        return find(id);
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        actors.from(jwt).requireAdmin();
        Group g = find(id);
        if (g.teacherCount() > 0 || g.subjectCount() > 0) {
            throw conflict("Tổ bộ môn còn giảng viên hoặc môn học. Hãy gỡ họ ra khỏi tổ trước khi xoá");
        }
        jdbc.update("DELETE FROM department_groups WHERE id = ?", id);
    }

    @PutMapping("/{id}/teachers/{teacherId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addTeacher(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @PathVariable Long teacherId) {
        actors.from(jwt).requireAdmin();
        requireActiveGroup(id);
        Integer ok = jdbc.queryForObject("""
                SELECT count(*) FROM teachers t JOIN department_groups g ON g.id = ?
                WHERE t.id = ? AND t.status = 'ACTIVE' AND t.department_id = g.department_id
                """, Integer.class, id, teacherId);
        if (ok == null || ok == 0) {
            throw bad("Chỉ thêm được giảng viên đang công tác và thuộc cùng khoa với tổ bộ môn");
        }
        Integer stuck = jdbc.queryForObject("""
                SELECT count(*) FROM teaching_assignments ta
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN subjects s ON s.id = cs.subject_id
                WHERE ta.teacher_id = ? AND cs.status NOT IN ('COMPLETED', 'CANCELLED')
                  AND s.group_id IS NOT NULL AND s.group_id <> ?
                """, Integer.class, teacherId, id);
        if (stuck != null && stuck > 0) {
            throw conflict("Giảng viên còn được phân công học phần thuộc môn của tổ bộ môn khác");
        }
        jdbc.update("UPDATE department_groups SET head_teacher_id = NULL WHERE head_teacher_id = ? AND id <> ?",
                teacherId, id);
        jdbc.update("UPDATE teachers SET group_id = ? WHERE id = ?", id, teacherId);
    }

    @DeleteMapping("/{id}/teachers/{teacherId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeTeacher(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @PathVariable Long teacherId) {
        actors.from(jwt).requireAdmin();
        find(id);
        Integer stuck = jdbc.queryForObject("""
                SELECT count(*) FROM teaching_assignments ta
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN subjects s ON s.id = cs.subject_id
                WHERE ta.teacher_id = ? AND cs.status NOT IN ('COMPLETED', 'CANCELLED')
                  AND s.group_id = ?
                """, Integer.class, teacherId, id);
        if (stuck != null && stuck > 0) {
            throw conflict("Giảng viên còn được phân công học phần thuộc môn của tổ này. "
                    + "Hãy huỷ phân công trước khi gỡ khỏi tổ");
        }
        int updated = jdbc.update("UPDATE teachers SET group_id = NULL WHERE id = ? AND group_id = ?",
                teacherId, id);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Giảng viên không thuộc tổ này");
        jdbc.update("UPDATE department_groups SET head_teacher_id = NULL WHERE id = ? AND head_teacher_id = ?",
                id, teacherId);
    }

    @PutMapping("/{id}/subjects/{subjectId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addSubject(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @PathVariable Long subjectId) {
        actors.from(jwt).requireAdmin();
        requireActiveGroup(id);
        Integer ok = jdbc.queryForObject("""
                SELECT count(*) FROM subjects s JOIN department_groups g ON g.id = ?
                WHERE s.id = ? AND s.department_id = g.department_id
                """, Integer.class, id, subjectId);
        if (ok == null || ok == 0) throw bad("Môn học phải thuộc cùng khoa với tổ bộ môn");
        Integer stuck = jdbc.queryForObject("""
                SELECT count(*) FROM teaching_assignments ta
                JOIN course_sections cs ON cs.id = ta.course_section_id
                JOIN teachers t ON t.id = ta.teacher_id
                WHERE cs.subject_id = ? AND cs.status NOT IN ('COMPLETED', 'CANCELLED')
                  AND t.group_id IS DISTINCT FROM ?
                """, Integer.class, subjectId, id);
        if (stuck != null && stuck > 0) {
            throw conflict("Môn học đang có giảng viên được phân công không thuộc tổ này. "
                    + "Hãy huỷ các phân công đó trước");
        }
        jdbc.update("UPDATE subjects SET group_id = ? WHERE id = ?", id, subjectId);
    }

    @DeleteMapping("/{id}/subjects/{subjectId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeSubject(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @PathVariable Long subjectId) {
        actors.from(jwt).requireAdmin();
        int updated = jdbc.update("UPDATE subjects SET group_id = NULL WHERE id = ? AND group_id = ?",
                subjectId, id);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Môn học không thuộc tổ này");
    }

    private Group find(Long id) {
        List<Group> rows = jdbc.query(SELECT + " WHERE g.id = ?", DepartmentGroupController::map, id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tổ bộ môn");
        return rows.get(0);
    }

    private void requireActiveGroup(Long id) {
        if (!"ACTIVE".equals(find(id).status())) throw bad("Tổ bộ môn đã ngừng hoạt động");
    }

    private static boolean blank(String v) { return v == null || v.isBlank(); }
    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
    private static ResponseStatusException conflict(String m) { return new ResponseStatusException(HttpStatus.CONFLICT, m); }
}
