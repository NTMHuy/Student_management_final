package com.example.student_management_api.grade;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Tính lại điểm quá trình / giữa kỳ / cuối kỳ, điểm chuyên cần, trạng thái cấm thi và tổng kết
 * của một đăng ký học phần. Dùng chung cho nhập điểm, điểm danh và thay đổi lịch học.
 *
 * <p>Quy tắc chuyên cần (ATTENDANCE_*):
 * <ul>
 *   <li>Số buổi đã diễn ra = buổi học không bị huỷ có ngày &lt;= hôm nay (giờ Việt Nam).</li>
 *   <li>Điểm chuyên cần = 10 − 0,5 × vắng có phép − 1 × vắng không phép − 0,25 × đi trễ
 *       (tối thiểu 0); chỉ tính các buổi đã diễn ra, không có vắng/trễ thì 10.</li>
 *   <li>Cấm thi tự động khi điểm chuyên cần &lt; 5. Giảng viên/admin có thể ghi đè (exam_ban_override).</li>
 *   <li>Sinh viên bị cấm thi không có điểm tổng kết (total_score = NULL).</li>
 *   <li>Điểm tổng kết chỉ yêu cầu các thành phần có trọng số &gt; 0.</li>
 * </ul>
 */
@Component
public class GradeCalculator {
    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public GradeCalculator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
    }

    public void recalculate(Long enrollmentId) {
        Map<String, Object> p = Map.of("eid", enrollmentId);
        named.update("""
            INSERT INTO university_grade_results
              (enrollment_id, process_weight_snapshot, midterm_weight_snapshot,
               final_weight_snapshot, attendance_weight_snapshot)
            SELECT e.id, cs.process_weight, cs.midterm_weight, cs.final_weight, cs.attendance_weight
            FROM enrollments e JOIN course_sections cs ON cs.id = e.course_section_id
            WHERE e.id = :eid
            ON CONFLICT (enrollment_id) DO NOTHING
            """, p);
        named.update("""
            WITH s AS (
              SELECT cs.id FROM course_sessions cs
              JOIN enrollments e ON e.course_section_id = cs.course_section_id
              WHERE e.id = :eid AND cs.status <> 'CANCELLED'
                AND cs.session_date <= CAST((now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS date)),
            a AS (
              SELECT (SELECT count(*) FROM s) AS held,
                     count(*) FILTER (WHERE ar.status = 'UNEXCUSED') AS unexcused,
                     count(*) FILTER (WHERE ar.status = 'EXCUSED') AS excused,
                     count(*) FILTER (WHERE ar.status = 'LATE') AS late
              FROM university_attendance_records ar
              WHERE ar.enrollment_id = :eid AND ar.course_session_id IN (SELECT id FROM s))
            UPDATE university_grade_results r SET
              process_average = (SELECT round(avg(score), 2) FROM university_grade_records
                                 WHERE enrollment_id = :eid AND component_type = 'PROCESS'),
              midterm_score = (SELECT score FROM university_grade_records
                               WHERE enrollment_id = :eid AND component_type = 'MIDTERM' AND attempt_number = 1),
              final_score = (SELECT score FROM university_grade_records
                             WHERE enrollment_id = :eid AND component_type = 'FINAL' AND attempt_number = 1),
              attendance_score = greatest(0, round(
                  10 - 0.5 * a.excused - 1.0 * a.unexcused - 0.25 * a.late, 2)),
              exam_banned = COALESCE(r.exam_ban_override,
                  greatest(0, 10 - 0.5 * a.excused - 1.0 * a.unexcused - 0.25 * a.late) < 5),
              calculated_at = now(), updated_at = now()
            FROM a WHERE r.enrollment_id = :eid
            """, p);
        named.update("""
            UPDATE university_grade_results SET total_score = CASE
              WHEN exam_banned THEN NULL
              WHEN (process_weight_snapshot = 0 OR process_average IS NOT NULL)
               AND (midterm_weight_snapshot = 0 OR midterm_score IS NOT NULL)
               AND (final_weight_snapshot = 0 OR final_score IS NOT NULL)
              THEN round((COALESCE(process_average, 0) * process_weight_snapshot
                        + COALESCE(midterm_score, 0) * midterm_weight_snapshot
                        + COALESCE(final_score, 0) * final_weight_snapshot
                        + COALESCE(attendance_score, 10) * attendance_weight_snapshot) / 100, 2)
              ELSE NULL END,
              updated_at = now()
            WHERE enrollment_id = :eid
            """, p);
    }

    /** Tính lại cho mọi đăng ký đang học của lớp học phần (khi mở bảng điểm hoặc lịch học thay đổi). */
    public void recalculateSection(Long courseSectionId) {
        List<Long> ids = jdbc.queryForList("""
            SELECT e.id FROM enrollments e
            WHERE e.course_section_id = ?
              AND e.status IN ('REGISTERED','ACTIVE','COMPLETED','FAILED')
            """, Long.class, courseSectionId);
        for (Long id : ids) recalculate(id);
    }
}
