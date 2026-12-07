package com.example.student_management_api.grade;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.auth.ActorResolver;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import java.util.Map;
import java.util.HashMap;
import java.util.ArrayList;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/grades")
public class GradeController {
    private final JdbcTemplate jdbc;
    private final ActorResolver actors;
    private final GradeCalculator calculator;

    public GradeController(JdbcTemplate jdbc, ActorResolver actors, GradeCalculator calculator) {
        this.jdbc = jdbc;
        this.actors = actors;
        this.calculator = calculator;
    }

    public record ScoreValue(Long id, String componentType, Integer attemptNumber,
                             BigDecimal score, String note) {}
    public record GradeRow(Long enrollmentId, Long studentId, String studentCode,
            String fullName, String sectionCode, String subjectName, String enrollmentStatus,
            List<ScoreValue> scores, BigDecimal processWeight, BigDecimal midtermWeight,
            BigDecimal finalWeight, BigDecimal processAverage, BigDecimal midtermScore,
            BigDecimal finalScore, BigDecimal totalScore,
            BigDecimal attendanceWeight, BigDecimal attendanceScore, boolean examBanned,
            Boolean examBanOverride, String examBanOverrideNote,
            int heldSessions, int unexcusedCount, int lateCount, int excusedCount) {}
    public record ExamBanRequest(Long enrollmentId, Boolean banned, String note) {}
    public record BatchEntry(Long enrollmentId, String componentType, Integer attemptNumber,
                             BigDecimal score, String note) {}
    public record BatchRequest(Long courseSectionId, List<BatchEntry> entries) {}

    @GetMapping
    @Transactional
    public List<GradeRow> list(@AuthenticationPrincipal Jwt jwt,
                               @RequestParam Long courseSectionId) {
        Actor actor = actors.from(jwt);
        requireSectionAccess(actor, courseSectionId);
        // Số buổi đã diễn ra thay đổi theo ngày, nên tính lại để điểm chuyên cần luôn mới.
        calculator.recalculateSection(courseSectionId);
        List<GradeRow> baseRows = jdbc.query("""
            SELECT e.id enrollment_id, s.id student_id, s.student_code, s.full_name,
                   cs.section_code, sub.name subject_name, e.status enrollment_status,
                   cs.process_weight, cs.midterm_weight, cs.final_weight, cs.attendance_weight,
                   r.process_average, r.midterm_score, r.final_score, r.total_score,
                   r.attendance_score, COALESCE(r.exam_banned, FALSE) AS exam_banned,
                   r.exam_ban_override, r.exam_ban_override_note,
                   (SELECT count(*) FROM course_sessions x
                     WHERE x.course_section_id = cs.id AND x.status <> 'CANCELLED'
                       AND x.session_date <= CAST((now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS date)) AS held,
                   (SELECT count(*) FROM university_attendance_records ar
                     JOIN course_sessions x ON x.id = ar.course_session_id
                     WHERE ar.enrollment_id = e.id AND ar.status = 'UNEXCUSED' AND x.status <> 'CANCELLED'
                       AND x.session_date <= CAST((now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS date)) AS unexcused,
                   (SELECT count(*) FROM university_attendance_records ar
                     JOIN course_sessions x ON x.id = ar.course_session_id
                     WHERE ar.enrollment_id = e.id AND ar.status = 'LATE' AND x.status <> 'CANCELLED'
                       AND x.session_date <= CAST((now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS date)) AS late,
                   (SELECT count(*) FROM university_attendance_records ar
                     JOIN course_sessions x ON x.id = ar.course_session_id
                     WHERE ar.enrollment_id = e.id AND ar.status = 'EXCUSED' AND x.status <> 'CANCELLED'
                       AND x.session_date <= CAST((now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS date)) AS excused
            FROM enrollments e
            JOIN students s ON s.id=e.student_id
            JOIN course_sections cs ON cs.id=e.course_section_id
            JOIN subjects sub ON sub.id=cs.subject_id
            LEFT JOIN university_grade_results r ON r.enrollment_id=e.id
            WHERE e.course_section_id=? AND e.status IN ('REGISTERED','ACTIVE','COMPLETED','FAILED')
            ORDER BY s.student_code
            """, (rs,n) -> new GradeRow(
                rs.getLong("enrollment_id"), rs.getLong("student_id"),
                rs.getString("student_code"), rs.getString("full_name"),
                rs.getString("section_code"), rs.getString("subject_name"), rs.getString("enrollment_status"),
                List.of(), rs.getBigDecimal("process_weight"), rs.getBigDecimal("midterm_weight"),
                rs.getBigDecimal("final_weight"), rs.getBigDecimal("process_average"),
                rs.getBigDecimal("midterm_score"), rs.getBigDecimal("final_score"),
                rs.getBigDecimal("total_score"), rs.getBigDecimal("attendance_weight"),
                rs.getBigDecimal("attendance_score"), rs.getBoolean("exam_banned"),
                (Boolean) rs.getObject("exam_ban_override"), rs.getString("exam_ban_override_note"),
                rs.getInt("held"), rs.getInt("unexcused"), rs.getInt("late"), rs.getInt("excused")),
            courseSectionId);

        if (baseRows.isEmpty()) return baseRows;
        List<Long> enrollmentIds = baseRows.stream().map(GradeRow::enrollmentId).toList();
        String placeholders = String.join(",", java.util.Collections.nCopies(enrollmentIds.size(), "?"));
        Map<Long, List<ScoreValue>> scoresByEnrollment = new HashMap<>();
        jdbc.query("""
            SELECT enrollment_id,id,component_type,attempt_number,score,note
            FROM university_grade_records
            WHERE enrollment_id IN (%s)
            ORDER BY enrollment_id,
              CASE component_type WHEN 'PROCESS' THEN 1 WHEN 'MIDTERM' THEN 2 ELSE 3 END,
              attempt_number
            """.formatted(placeholders), rs -> {
                Long enrollmentId = rs.getLong("enrollment_id");
                scoresByEnrollment.computeIfAbsent(enrollmentId, ignored -> new ArrayList<>())
                    .add(new ScoreValue(rs.getLong("id"), rs.getString("component_type"),
                        rs.getInt("attempt_number"), rs.getBigDecimal("score"), rs.getString("note")));
            }, enrollmentIds.toArray());
        List<GradeRow> rows = baseRows.stream().map(row -> new GradeRow(
            row.enrollmentId(), row.studentId(), row.studentCode(), row.fullName(),
            row.sectionCode(), row.subjectName(), row.enrollmentStatus(),
            scoresByEnrollment.getOrDefault(row.enrollmentId(), List.of()),
            row.processWeight(), row.midtermWeight(), row.finalWeight(),
            row.processAverage(), row.midtermScore(), row.finalScore(), row.totalScore(),
            row.attendanceWeight(), row.attendanceScore(), row.examBanned(),
            row.examBanOverride(), row.examBanOverrideNote(),
            row.heldSessions(), row.unexcusedCount(), row.lateCount(), row.excusedCount()
        )).toList();
        return rows;
    }

    @PutMapping("/batch")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveBatch(@AuthenticationPrincipal Jwt jwt, @RequestBody BatchRequest body) {
        Actor actor = actors.from(jwt);
        if (body == null || body.courseSectionId() == null || body.entries() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu bảng điểm không hợp lệ");
        }
        requireSectionAccess(actor, body.courseSectionId());
        if (body.entries().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bảng điểm không có dữ liệu cần lưu");
        }

        // Validate the whole payload before executing any writes. A score cell is unique
        // by enrollment + component + attempt; duplicates must not silently overwrite.
        Set<String> entryKeys = new HashSet<>();
        for (BatchEntry entry : body.entries()) {
            if (entry == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bản ghi điểm không hợp lệ");
            }
            if (entry.enrollmentId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu thông tin đăng ký học phần");
            }
            validateComponent(entry.componentType(), entry.attemptNumber());
            String entryKey = entry.enrollmentId() + ":" + entry.componentType() + ":" + entry.attemptNumber();
            if (!entryKeys.add(entryKey)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Bảng điểm chứa thành phần/lần nhập bị trùng");
            }
            if (entry.score() != null &&
                    (entry.score().compareTo(BigDecimal.ZERO) < 0 ||
                     entry.score().compareTo(BigDecimal.TEN) > 0)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Điểm phải nằm trong khoảng 0 đến 10");
            }
            Integer belongs = jdbc.queryForObject("""
                SELECT count(*) FROM enrollments
                WHERE id=? AND course_section_id=? AND status IN ('REGISTERED','ACTIVE')
                """, Integer.class, entry.enrollmentId(), body.courseSectionId());
            if (belongs == null || belongs == 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Sinh viên không thuộc lớp học phần hoặc đăng ký không còn hiệu lực");
            }
            if (entry.score() != null && "FINAL".equals(entry.componentType())) {
                calculator.recalculate(entry.enrollmentId());
                Boolean banned = jdbc.queryForObject(
                    "SELECT exam_banned FROM university_grade_results WHERE enrollment_id=?",
                    Boolean.class, entry.enrollmentId());
                if (Boolean.TRUE.equals(banned)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Sinh viên bị cấm thi do vắng quá số buổi cho phép; không thể nhập điểm cuối kỳ");
                }
            }
            if (entry.score() == null) {
                jdbc.update("""
                    DELETE FROM university_grade_records
                    WHERE enrollment_id=? AND component_type=? AND attempt_number=?
                    """, entry.enrollmentId(), entry.componentType(), entry.attemptNumber());
            } else {
                BigDecimal score = entry.score().setScale(2, RoundingMode.HALF_UP);
                if (score.compareTo(BigDecimal.ZERO) < 0 || score.compareTo(BigDecimal.TEN) > 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Điểm phải nằm trong khoảng 0 đến 10");
                }
                jdbc.update("""
                    INSERT INTO university_grade_records
                      (enrollment_id,component_type,attempt_number,score,note,recorded_by)
                    VALUES (?,?,?,?,?,?)
                    ON CONFLICT (enrollment_id,component_type,attempt_number)
                    DO UPDATE SET score=EXCLUDED.score,note=EXCLUDED.note,
                      recorded_by=EXCLUDED.recorded_by,updated_at=now()
                    """, entry.enrollmentId(), entry.componentType(), entry.attemptNumber(),
                    score, entry.note()==null||entry.note().isBlank()?null:entry.note().trim(), actor.userId());
            }
            calculator.recalculate(entry.enrollmentId());
        }
    }

    /** Giảng viên được phân công (hoặc quản trị viên) ghi đè quyết định cấm thi; banned = null để trả về tự động. */
    @PutMapping("/exam-ban")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void overrideExamBan(@AuthenticationPrincipal Jwt jwt, @RequestBody ExamBanRequest body) {
        Actor actor = actors.from(jwt);
        if (body == null || body.enrollmentId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu thông tin đăng ký học phần");
        }
        List<Long> sections = jdbc.queryForList(
            "SELECT course_section_id FROM enrollments WHERE id=? AND status IN ('REGISTERED','ACTIVE')",
            Long.class, body.enrollmentId());
        if (sections.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Đăng ký học phần không tồn tại hoặc không còn hiệu lực");
        }
        requireSectionAccess(actor, sections.get(0));
        String note = body.note() == null ? "" : body.note().trim();
        if (body.banned() != null && note.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do khi ghi đè cấm thi");
        }
        calculator.recalculate(body.enrollmentId());
        jdbc.update("""
            UPDATE university_grade_results
            SET exam_ban_override=?, exam_ban_override_note=?, exam_ban_override_by=?, updated_at=now()
            WHERE enrollment_id=?
            """, body.banned(), body.banned() == null ? null : note,
            body.banned() == null ? null : actor.userId(), body.enrollmentId());
        calculator.recalculate(body.enrollmentId());
    }

    private void validateComponent(String type, Integer attempt) {
        if (type == null || !List.of("PROCESS","MIDTERM","FINAL").contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Thành phần điểm không hợp lệ");
        }
        if (attempt == null || attempt < 1 || (!"PROCESS".equals(type) && attempt != 1)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Lần nhập điểm không hợp lệ");
        }
    }

    private void requireSectionAccess(Actor actor, Long sectionId) {
        if (actor.isAdmin()) return;
        if (actor.teacherId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Tài khoản chưa gắn hồ sơ giảng viên");
        }
        Integer allowed = jdbc.queryForObject("""
            SELECT count(*) FROM teaching_assignments WHERE teacher_id=? AND course_section_id=?
            """, Integer.class, actor.teacherId(), sectionId);
        if (allowed == null || allowed == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Bạn không được phân công lớp học phần này");
        }
    }
}
