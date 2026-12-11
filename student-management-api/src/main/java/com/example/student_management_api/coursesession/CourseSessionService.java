package com.example.student_management_api.coursesession;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.coursesection.CourseSection;
import com.example.student_management_api.coursesection.CourseSectionRepository;
import com.example.student_management_api.grade.GradeCalculator;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CourseSessionService {
    private final CourseSessionRepository sessions;
    private final CourseSectionRepository sections;
    private final JdbcTemplate jdbc;
    private final GradeCalculator calculator;

    public CourseSessionService(CourseSessionRepository sessions, CourseSectionRepository sections,
                                JdbcTemplate jdbc, GradeCalculator calculator) {
        this.sessions = sessions;
        this.sections = sections;
        this.jdbc = jdbc;
        this.calculator = calculator;
    }

    public List<CourseSessionResponse> list(Actor actor, Long courseSectionId) {
        if (actor.isAdmin()) {
            List<CourseSession> rows = courseSectionId == null
                ? sessions.findAllByOrderBySessionDateAscStartTimeAsc()
                : sessions.findAllByCourseSectionIdOrderBySessionDateAscStartTimeAsc(courseSectionId);
            return rows.stream().map(CourseSessionResponse::from).toList();
        }
        if (actor.teacherId() == null) return List.of();
        List<Long> allowedSectionIds = jdbc.queryForList(
            "SELECT course_section_id FROM teaching_assignments WHERE teacher_id = ?",
            Long.class, actor.teacherId());
        if (courseSectionId != null && !allowedSectionIds.contains(courseSectionId)) {
            throw Text.forbidden("Bạn không được phân công lớp học phần này");
        }
        List<CourseSession> rows;
        if (courseSectionId != null) {
            rows = sessions.findAllByCourseSectionIdOrderBySessionDateAscStartTimeAsc(courseSectionId);
        } else if (allowedSectionIds.isEmpty()) {
            rows = List.of();
        } else {
            rows = sessions.findAllByCourseSectionIdInOrderBySessionDateAscStartTimeAsc(allowedSectionIds);
        }
        return rows.stream().map(CourseSessionResponse::from).toList();
    }

    public CourseSessionResponse get(Actor actor, Long id) {
        CourseSession session = find(id);
        if (!actor.isAdmin()) {
            if (actor.teacherId() == null) {
                throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
            }
            Integer allowed = jdbc.queryForObject("""
                SELECT count(*) FROM teaching_assignments
                WHERE teacher_id = ? AND course_section_id = ?
                """, Integer.class, actor.teacherId(), session.getCourseSection().getId());
            if (allowed == null || allowed == 0) {
                throw Text.forbidden("Bạn không được phân công lớp học phần này");
            }
        }
        return CourseSessionResponse.from(session);
    }

    @Transactional
    public CourseSessionResponse create(Actor actor, CourseSessionRequest request) {
        actor.requireAdmin();
        CourseSession session = new CourseSession();
        apply(session, request);
        CourseSession saved = sessions.saveAndFlush(session);
        calculator.recalculateSection(saved.getCourseSection().getId());
        return CourseSessionResponse.from(saved);
    }

    /**
     * Tạo lịch học theo lô theo nguyên tắc all-or-nothing.
     * Flush từng buổi để các buổi trước trong cùng giao dịch cũng được dùng
     * khi kiểm tra trùng lịch; nếu một buổi lỗi, toàn bộ giao dịch rollback.
     */
    @Transactional
    public List<CourseSessionResponse> createBulk(Actor actor, List<CourseSessionRequest> requests) {
        actor.requireAdmin();
        if (requests == null || requests.isEmpty() || requests.size() > 60) {
            throw Text.badRequest("Danh sách buổi học phải có từ 1 đến 60 buổi");
        }
        CourseSessionRequest first = requests.get(0);
        if (first == null || first.courseSectionId() == null) {
            throw Text.badRequest("Vui lòng chọn lớp học phần");
        }
        Long sectionId = first.courseSectionId();
        if (requests.stream().anyMatch(r -> r == null || r.courseSectionId() == null
                || !sectionId.equals(r.courseSectionId()))) {
            throw Text.badRequest("Một đợt tạo nhanh chỉ được áp dụng cho một lớp học phần");
        }

        List<CourseSessionResponse> created = new java.util.ArrayList<>(requests.size());
        for (CourseSessionRequest request : requests) {
            CourseSession session = new CourseSession();
            apply(session, request);
            CourseSession saved = sessions.saveAndFlush(session);
            created.add(CourseSessionResponse.from(saved));
        }
        calculator.recalculateSection(sectionId);
        return List.copyOf(created);
    }

    @Transactional
    public CourseSessionResponse update(Actor actor, Long id, CourseSessionRequest request) {
        actor.requireAdmin();
        CourseSession session = find(id);
        Long oldSectionId = session.getCourseSection().getId();
        apply(session, request);
        sessions.flush();
        calculator.recalculateSection(session.getCourseSection().getId());
        if (!oldSectionId.equals(session.getCourseSection().getId())) {
            calculator.recalculateSection(oldSectionId);
        }
        return CourseSessionResponse.from(session);
    }

    @Transactional
    public void delete(Actor actor, Long id) {
        actor.requireAdmin();
        CourseSession session = find(id);
        Long sectionId = session.getCourseSection().getId();
        sessions.delete(session);
        sessions.flush();
        calculator.recalculateSection(sectionId);
    }

    private CourseSession find(Long id) {
        return sessions.findById(id)
            .orElseThrow(() -> Text.notFound("Không tìm thấy buổi học"));
    }

    private void validateNoScheduleConflict(
            CourseSession current, Long sectionId, CourseSessionRequest request) {
        String excludeCurrent = current.getId() == null ? "" : " AND id <> ?";
        String sectionSql = """
            SELECT count(*) FROM course_sessions
            WHERE course_section_id = ?
              AND session_date = ?
              AND status <> 'CANCELLED'
              AND start_time < ?
              AND end_time > ?
            """ + excludeCurrent;
        List<Object> sectionParams = new java.util.ArrayList<>(List.of(
            sectionId, request.sessionDate(), request.endTime(), request.startTime()));
        if (current.getId() != null) sectionParams.add(current.getId());
        Integer sectionConflicts = jdbc.queryForObject(
            sectionSql, Integer.class, sectionParams.toArray());
        if (sectionConflicts != null && sectionConflicts > 0) {
            throw Text.conflict("Bu lớp học phần đã có buổi học trùng khung giờ");
        }

        String room = Text.blankToNull(request.room());
        if (room == null) return;
        String roomSql = """
            SELECT count(*) FROM course_sessions
            WHERE lower(trim(room)) = lower(trim(?))
              AND session_date = ?
              AND status <> 'CANCELLED'
              AND start_time < ?
              AND end_time > ?
            """ + excludeCurrent;
        List<Object> roomParams = new java.util.ArrayList<>(List.of(
            room, request.sessionDate(), request.endTime(), request.startTime()));
        if (current.getId() != null) roomParams.add(current.getId());
        Integer roomConflicts = jdbc.queryForObject(roomSql, Integer.class, roomParams.toArray());
        if (roomConflicts != null && roomConflicts > 0) {
            throw Text.conflict("Phòng học đã được sử dụng trong khung giờ này");
        }
    }

    private void apply(CourseSession session, CourseSessionRequest request) {
        if (!request.endTime().isAfter(request.startTime())) {
            throw Text.badRequest("Giờ kết thúc phải sau giờ bắt đầu");
        }
        CourseSection section = sections.findById(request.courseSectionId())
            .orElseThrow(() -> Text.badRequest("Lớp học phần không tồn tại"));
        if (section.getStatus() == CourseSection.Status.CANCELLED
                || section.getStatus() == CourseSection.Status.COMPLETED) {
            throw Text.conflict("Không thể xếp lịch cho lớp học phần đã kết thúc hoặc bị huỷ");
        }
        CourseSession.Status status = Text.parseEnum(
            CourseSession.Status.class, request.status(), "Trạng thái buổi học không hợp lệ");

        // Cancelled sessions do not reserve a timetable slot. For active sessions,
        // reject overlaps within the same section and room conflicts across sections.
        if (status != CourseSession.Status.CANCELLED) {
            validateNoScheduleConflict(session, section.getId(), request);
        }

        session.setCourseSection(section);
        session.setSessionDate(request.sessionDate());
        session.setStartTime(request.startTime());
        session.setEndTime(request.endTime());
        session.setRoom(Text.blankToNull(request.room()));
        if (status != null) session.setStatus(status);
    }
}
