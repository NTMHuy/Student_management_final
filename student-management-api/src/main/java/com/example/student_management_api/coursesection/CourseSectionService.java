package com.example.student_management_api.coursesection;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.semester.Semester;
import com.example.student_management_api.semester.SemesterRepository;
import com.example.student_management_api.subject.Subject;
import com.example.student_management_api.subject.SubjectRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class CourseSectionService {
    private final CourseSectionRepository sections;
    private final SubjectRepository subjects;
    private final SemesterRepository semesters;
    private final JdbcTemplate jdbc;

    public CourseSectionService(CourseSectionRepository sections, SubjectRepository subjects,
                                SemesterRepository semesters, JdbcTemplate jdbc) {
        this.sections=sections; this.subjects=subjects; this.semesters=semesters; this.jdbc=jdbc;
    }

    public List<CourseSectionResponse> list(Actor actor, Long semesterId, Long subjectId, String search) {
        String q=Text.normalizeQuery(search);
        List<CourseSection> result;
        if(actor.isAdmin()) {
            result=sections.searchForAdmin(semesterId,subjectId,q);
        } else {
            if(actor.teacherId()==null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
            result=sections.searchForTeacher(actor.teacherId(),semesterId,subjectId,q);
        }
        return result.stream().map(CourseSectionResponse::from).toList();
    }

    public CourseSectionResponse get(Actor actor,Long id) {
        CourseSection section=find(id);
        requireSectionAccess(actor,id);
        return CourseSectionResponse.from(section);
    }

    @Transactional
    public CourseSectionResponse create(Actor actor,CourseSectionRequest request) {
        actor.requireAdmin();
        CourseSection section=new CourseSection();
        apply(section,request,null);
        return CourseSectionResponse.from(sections.saveAndFlush(section));
    }

    @Transactional
    public CourseSectionResponse update(Actor actor,Long id,CourseSectionRequest request) {
        actor.requireAdmin();
        CourseSection section=sections.findByIdForUpdate(id)
            .orElseThrow(()->Text.notFound("Không tìm thấy lớp học phần"));
        apply(section,request,id);
        return CourseSectionResponse.from(section);
    }

    @Transactional
    public void delete(Actor actor,Long id) {
        actor.requireAdmin();
        CourseSection section=sections.findByIdForUpdate(id)
            .orElseThrow(()->Text.notFound("Không tìm thấy lớp học phần"));
        long sessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id=?",id);
        long enrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id=?",id);
        long assignments=count("SELECT count(*) FROM teaching_assignments WHERE course_section_id=?",id);
        if(sessions+enrollments+assignments>0) {
            throw Text.conflict("Không thể xoá lớp học phần đã có buổi học, đăng ký hoặc phân công. Hãy chuyển sang trạng thái Huỷ nếu cần ngừng lớp.");
        }
        sections.delete(section);
        sections.flush();
    }

    private void apply(CourseSection section,CourseSectionRequest request,Long selfId) {
        String code=request.sectionCode().trim().toUpperCase();
        sections.findBySemesterIdAndSectionCode(request.semesterId(),code).ifPresent(existing->{
            if(!existing.getId().equals(selfId)) throw Text.conflict("Mã lớp học phần đã tồn tại trong học kỳ");
        });

        BigDecimal attendance=request.attendanceWeight()!=null?request.attendanceWeight()
            :(selfId==null?new BigDecimal("10.00"):section.getAttendanceWeight());
        BigDecimal total=request.processWeight().add(request.midtermWeight())
            .add(request.finalWeight()).add(attendance);
        if(total.compareTo(new BigDecimal("100.00"))!=0) {
            throw Text.badRequest("Tổng trọng số (chuyên cần + quá trình + giữa kỳ + cuối kỳ) phải bằng 100%. Gợi ý: 10/20/30/40");
        }

        Subject subject=subjects.findById(request.subjectId())
            .orElseThrow(()->Text.badRequest("Môn học không tồn tại"));
        Semester semester=semesters.findById(request.semesterId())
            .orElseThrow(()->Text.badRequest("Học kỳ không tồn tại"));
        CourseSection.Status requested=Text.parseEnum(CourseSection.Status.class,request.status(),
            "Trạng thái lớp học phần không hợp lệ");

        if(selfId!=null) {
            validateEditableMetadata(section,request,subject,semester,attendance);
            if(requested!=null && requested!=section.getStatus()) validateStatusTransition(section,requested);
        }

        section.setSubject(subject);
        section.setSemester(semester);
        section.setSectionCode(code);
        section.setSectionName(Text.blankToNull(request.sectionName()));
        section.setCapacity(request.capacity());
        section.setAttendanceWeight(attendance);
        section.setProcessWeight(request.processWeight());
        section.setMidtermWeight(request.midtermWeight());
        section.setFinalWeight(request.finalWeight());
        if(requested!=null) section.setStatus(requested);
    }

    private void validateEditableMetadata(CourseSection section,CourseSectionRequest request,
            Subject subject,Semester semester,BigDecimal attendance) {
        boolean hasEnrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id=?",section.getId())>0;
        boolean hasSessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id=?",section.getId())>0;
        boolean hasAssignments=count("SELECT count(*) FROM teaching_assignments WHERE course_section_id=?",section.getId())>0;
        boolean academicIdentityChanged=!section.getSubject().getId().equals(subject.getId())
            || !section.getSemester().getId().equals(semester.getId());
        if(academicIdentityChanged && (hasEnrollments || hasSessions || hasAssignments)) {
            throw Text.conflict("Không thể đổi môn học hoặc học kỳ khi lớp đã có đăng ký, buổi học hoặc phân công giảng dạy");
        }

        boolean gradingWeightsChanged=section.getAttendanceWeight().compareTo(attendance)!=0
            || section.getProcessWeight().compareTo(request.processWeight())!=0
            || section.getMidtermWeight().compareTo(request.midtermWeight())!=0
            || section.getFinalWeight().compareTo(request.finalWeight())!=0;
        if(gradingWeightsChanged) {
            long gradeRecords=count("SELECT count(*) FROM university_grade_records gr JOIN enrollments e ON e.id=gr.enrollment_id WHERE e.course_section_id=?",
                section.getId());
            long gradeResults=count("""
                SELECT count(*) FROM university_grade_results gr
                JOIN enrollments e ON e.id=gr.enrollment_id
                WHERE e.course_section_id=?
                """,section.getId());
            if(gradeRecords+gradeResults>0) {
                throw Text.conflict("Không thể thay đổi trọng số khi lớp học phần đã phát sinh điểm. Hãy giữ nguyên cấu hình điểm để bảo toàn kết quả học tập");
            }
        }

        long occupied=count("SELECT count(*) FROM enrollments WHERE course_section_id=? AND status IN ('REGISTERED','ACTIVE')",
            section.getId());
        if(request.capacity()<occupied) {
            throw Text.conflict("Sĩ số tối đa không được thấp hơn số sinh viên đang đăng ký ("+occupied+")");
        }

        if(section.getStatus()==CourseSection.Status.COMPLETED || section.getStatus()==CourseSection.Status.CANCELLED) {
            boolean changed=!section.getSectionCode().equalsIgnoreCase(request.sectionCode().trim())
                || !Objects.equals(section.getSectionName(),Text.blankToNull(request.sectionName()))
                || !section.getCapacity().equals(request.capacity())
                || academicIdentityChanged
                || section.getAttendanceWeight().compareTo(attendance)!=0
                || section.getProcessWeight().compareTo(request.processWeight())!=0
                || section.getMidtermWeight().compareTo(request.midtermWeight())!=0
                || section.getFinalWeight().compareTo(request.finalWeight())!=0;
            if(changed) throw Text.conflict("Không thể chỉnh sửa thông tin lớp đã hoàn thành hoặc bị huỷ");
        }
    }

    private void validateStatusTransition(CourseSection section,CourseSection.Status next) {
        CourseSection.Status current=section.getStatus();
        boolean allowed=switch(current) {
            case DRAFT -> next==CourseSection.Status.OPEN || next==CourseSection.Status.CANCELLED;
            case OPEN -> next==CourseSection.Status.IN_PROGRESS || next==CourseSection.Status.CANCELLED;
            case IN_PROGRESS -> next==CourseSection.Status.COMPLETED || next==CourseSection.Status.CANCELLED;
            case COMPLETED,CANCELLED -> false;
        };
        if(!allowed) throw Text.conflict("Không thể chuyển trạng thái lớp học phần từ "+current+" sang "+next);

        if(next==CourseSection.Status.IN_PROGRESS) {
            long usableSessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id=? AND status<>'CANCELLED'",
                section.getId());
            if(usableSessions==0) throw Text.conflict("Không thể bắt đầu lớp học phần khi chưa có buổi học hợp lệ");
        }

        if(next==CourseSection.Status.COMPLETED) {
            long completed=count("SELECT count(*) FROM course_sessions WHERE course_section_id=? AND status='COMPLETED'",
                section.getId());
            long scheduled=count("SELECT count(*) FROM course_sessions WHERE course_section_id=? AND status='SCHEDULED'",
                section.getId());
            long unfinished=count("SELECT count(*) FROM enrollments WHERE course_section_id=? AND status IN ('REGISTERED','ACTIVE')",
                section.getId());
            if(completed==0) throw Text.conflict("Không thể hoàn thành lớp học phần khi chưa có buổi học nào hoàn thành");
            if(scheduled>0) throw Text.conflict("Chưa thể hoàn thành lớp học phần vì vẫn còn "+scheduled+" buổi học chưa kết thúc");
            if(unfinished>0) throw Text.conflict("Chưa thể hoàn thành lớp học phần vì còn "+unfinished+" đăng ký chưa có kết quả cuối kỳ");
        }

        if(next==CourseSection.Status.CANCELLED) {
            long completedSessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id=? AND status='COMPLETED'",
                section.getId());
            long grades=count("SELECT count(*) FROM university_grade_records gr JOIN enrollments e ON e.id=gr.enrollment_id WHERE e.course_section_id=?",
                section.getId());
            long activeEnrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id=? AND status IN ('REGISTERED','ACTIVE')",
                section.getId());
            if(completedSessions>0 || grades>0 || activeEnrollments>0) {
                throw Text.conflict("Không thể huỷ lớp đã có buổi học hoàn thành, điểm số hoặc sinh viên đang đăng ký/học. Hãy xử lý các dữ liệu này trước");
            }
            jdbc.update("UPDATE course_sessions SET status='CANCELLED', updated_at=CURRENT_TIMESTAMP WHERE course_section_id=? AND status='SCHEDULED'",
                section.getId());
        }
    }

    private void requireSectionAccess(Actor actor,Long sectionId) {
        if(actor.isAdmin()) return;
        if(actor.teacherId()==null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
        long allowed=count("SELECT count(*) FROM teaching_assignments WHERE teacher_id=? AND course_section_id=?",
            actor.teacherId(),sectionId);
        if(allowed==0) throw Text.forbidden("Bạn không được phân công lớp học phần này");
    }

    private long count(String sql,Object... args) {
        Long value=jdbc.queryForObject(sql,Long.class,args);
        return value==null?0:value;
    }

    private CourseSection find(Long id) {
        return sections.findById(id).orElseThrow(()->Text.notFound("Không tìm thấy lớp học phần"));
    }
}
