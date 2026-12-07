package com.example.student_management_api.teacher;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.auth.ActorResolver;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Cố vấn học tập được phân công theo lớp sinh viên, độc lập với teaching_assignments. */
@RestController
@RequestMapping("/api/homeroom-assignments")
public class HomeroomAssignmentController {
    private final JdbcTemplate jdbc;
    private final ActorResolver actors;

    public HomeroomAssignmentController(JdbcTemplate jdbc, ActorResolver actors) {
        this.jdbc = jdbc;
        this.actors = actors;
    }

    public record Assignment(Long id, Long teacherId, String teacherCode, String teacherName,
            Long studentClassId, String classCode, String className, String majorName,
            String status, String assignedAt, String endedAt, String note) {}
    /** replace = true: kết thúc cố vấn đang hiệu lực của lớp (nếu có) rồi gán cố vấn mới trong một giao dịch. */
    public record Request(Long teacherId, Long studentClassId, String note, Boolean replace) {}
    public record AdvisoryClass(Long studentClassId, String classCode, String className,
            String majorName, Short intakeYear, String status, Integer studentCount) {}
    public record AdvisoryStudent(Long id, String studentCode, String fullName,
            String email, String phone, String status) {}

    @GetMapping
    public List<Assignment> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long teacherId,
            @RequestParam(required = false) Long studentClassId) {
        Actor actor = actors.from(jwt);
        if (!actor.isAdmin()) {
            if (actor.teacherId() == null || (teacherId != null && !teacherId.equals(actor.teacherId()))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem phân công này");
            }
            teacherId = actor.teacherId();
        }
        return jdbc.query("""
            SELECT ha.id, t.id teacher_id, t.teacher_code, t.full_name teacher_name,
                   sc.id student_class_id, sc.class_code, sc.class_name, m.name major_name,
                   ha.status, ha.assigned_at, ha.ended_at, ha.note
            FROM homeroom_assignments ha
            JOIN teachers t ON t.id = ha.teacher_id
            JOIN student_classes sc ON sc.id = ha.student_class_id
            JOIN majors m ON m.id = sc.major_id
            WHERE (?::BIGINT IS NULL OR ha.teacher_id = ?)
              AND (?::BIGINT IS NULL OR ha.student_class_id = ?)
            ORDER BY ha.status, sc.class_code, ha.assigned_at DESC
            """, (rs, n) -> new Assignment(rs.getLong("id"), rs.getLong("teacher_id"),
                rs.getString("teacher_code"), rs.getString("teacher_name"),
                rs.getLong("student_class_id"), rs.getString("class_code"), rs.getString("class_name"),
                rs.getString("major_name"), rs.getString("status"),
                rs.getTimestamp("assigned_at").toInstant().toString(),
                rs.getTimestamp("ended_at") == null ? null : rs.getTimestamp("ended_at").toInstant().toString(),
                rs.getString("note")), teacherId, teacherId, studentClassId, studentClassId);
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public Assignment create(@AuthenticationPrincipal Jwt jwt, @RequestBody Request request) {
        Actor actor = actors.from(jwt);
        actor.requireAdmin();
        if (request == null || request.teacherId() == null || request.studentClassId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần chọn giảng viên và lớp sinh viên");
        }
        Integer validTeacher = jdbc.queryForObject(
            "SELECT count(*) FROM teachers WHERE id = ? AND status = 'ACTIVE'",
            Integer.class, request.teacherId());
        Integer validClass = jdbc.queryForObject(
            "SELECT count(*) FROM student_classes WHERE id = ? AND status = 'ACTIVE'",
            Integer.class, request.studentClassId());
        if (validTeacher == null || validTeacher == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giảng viên không tồn tại hoặc không hoạt động");
        }
        if (validClass == null || validClass == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lớp sinh viên không tồn tại hoặc đã lưu trữ");
        }
        if (Boolean.TRUE.equals(request.replace())) {
            Integer sameTeacher = jdbc.queryForObject("""
                SELECT count(*) FROM homeroom_assignments
                WHERE student_class_id = ? AND teacher_id = ? AND status = 'ACTIVE'
                """, Integer.class, request.studentClassId(), request.teacherId());
            if (sameTeacher != null && sameTeacher > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Giảng viên này đang là cố vấn học tập của lớp");
            }
            jdbc.update("""
                UPDATE homeroom_assignments SET status = 'ENDED', ended_at = now()
                WHERE student_class_id = ? AND status = 'ACTIVE'
                """, request.studentClassId());
        }
        try {
            Long id = jdbc.queryForObject("""
                INSERT INTO homeroom_assignments (teacher_id, student_class_id, assigned_by, note)
                VALUES (?, ?, ?, ?) RETURNING id
                """, Long.class, request.teacherId(), request.studentClassId(), actor.userId(),
                request.note() == null || request.note().isBlank() ? null : request.note().trim());
            return find(id);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Lớp sinh viên đã có cố vấn học tập đang phụ trách");
        }
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void end(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        actors.from(jwt).requireAdmin();
        int updated = jdbc.update("""
            UPDATE homeroom_assignments SET status = 'ENDED', ended_at = now()
            WHERE id = ? AND status = 'ACTIVE'
            """, id);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Không tìm thấy phân công cố vấn đang hoạt động");
        }
    }

    @GetMapping("/my-classes")
    public List<AdvisoryClass> myClasses(@AuthenticationPrincipal Jwt jwt) {
        Actor actor = actors.from(jwt);
        if (actor.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Quản trị viên không sử dụng danh sách cố vấn cá nhân");
        }
        requireTeacher(actor);
        return jdbc.query("""
            SELECT sc.id student_class_id, sc.class_code, sc.class_name, m.name major_name,
                   sc.intake_year, sc.status,
                   (SELECT count(*) FROM students s
                    WHERE s.student_class_id = sc.id) student_count
            FROM homeroom_assignments ha
            JOIN student_classes sc ON sc.id = ha.student_class_id
            JOIN majors m ON m.id = sc.major_id
            WHERE ha.teacher_id = ? AND ha.status = 'ACTIVE'
            ORDER BY sc.class_code
            """, (rs, n) -> new AdvisoryClass(rs.getLong("student_class_id"),
                rs.getString("class_code"), rs.getString("class_name"), rs.getString("major_name"),
                rs.getShort("intake_year"), rs.getString("status"), rs.getInt("student_count")),
            actor.teacherId());
    }

    @GetMapping("/my-classes/{studentClassId}/students")
    public List<AdvisoryStudent> myClassStudents(@AuthenticationPrincipal Jwt jwt,
            @PathVariable Long studentClassId) {
        Actor actor = actors.from(jwt);
        requireTeacher(actor);
        requireAdvisoryClass(actor.teacherId(), studentClassId);
        return jdbc.query("""
            SELECT id, student_code, full_name, email, phone, status
            FROM students
            WHERE student_class_id = ?
            ORDER BY student_code
            """, (rs, n) -> new AdvisoryStudent(rs.getLong("id"), rs.getString("student_code"),
                rs.getString("full_name"), rs.getString("email"), rs.getString("phone"),
                rs.getString("status")), studentClassId);
    }

    private void requireTeacher(Actor actor) {
        if (actor.teacherId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chưa gắn hồ sơ giảng viên");
        }
    }

    private void requireAdvisoryClass(Long teacherId, Long studentClassId) {
        Integer allowed = jdbc.queryForObject("""
            SELECT count(*) FROM homeroom_assignments
            WHERE teacher_id = ? AND student_class_id = ? AND status = 'ACTIVE'
            """, Integer.class, teacherId, studentClassId);
        if (allowed == null || allowed == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Bạn không được phân công cố vấn lớp sinh viên này");
        }
    }

    private Assignment find(Long id) {
        return jdbc.queryForObject("""
            SELECT ha.id, t.id teacher_id, t.teacher_code, t.full_name teacher_name,
                   sc.id student_class_id, sc.class_code, sc.class_name, m.name major_name,
                   ha.status, ha.assigned_at, ha.ended_at, ha.note
            FROM homeroom_assignments ha
            JOIN teachers t ON t.id = ha.teacher_id
            JOIN student_classes sc ON sc.id = ha.student_class_id
            JOIN majors m ON m.id = sc.major_id
            WHERE ha.id = ?
            """, (rs, n) -> new Assignment(rs.getLong("id"), rs.getLong("teacher_id"),
                rs.getString("teacher_code"), rs.getString("teacher_name"),
                rs.getLong("student_class_id"), rs.getString("class_code"), rs.getString("class_name"),
                rs.getString("major_name"), rs.getString("status"),
                rs.getTimestamp("assigned_at").toInstant().toString(),
                rs.getTimestamp("ended_at") == null ? null : rs.getTimestamp("ended_at").toInstant().toString(),
                rs.getString("note")), id);
    }
}
