package com.example.student_management_api.coursesection;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.semester.Semester;
import com.example.student_management_api.semester.SemesterRepository;
import com.example.student_management_api.subject.Subject;
import com.example.student_management_api.subject.SubjectRepository;
import java.math.BigDecimal;
import java.util.List;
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
        if (actor.isAdmin()) {
            result=sections.searchForAdmin(semesterId, subjectId, q);
        } else {
            if (actor.teacherId()==null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
            result=sections.searchForTeacher(actor.teacherId(), semesterId, subjectId, q);
        }
        return result.stream().map(CourseSectionResponse::from).toList();
    }

    public CourseSectionResponse get(Actor actor, Long id) {
        CourseSection section=find(id);
        requireSectionAccess(actor,id);
        return CourseSectionResponse.from(section);
    }

    @Transactional
    public CourseSectionResponse create(Actor actor,CourseSectionRequest request) {
        actor.requireAdmin(); CourseSection c=new CourseSection(); apply(c,request,null);
        return CourseSectionResponse.from(sections.saveAndFlush(c));
    }

    @Transactional
    public CourseSectionResponse update(Actor actor,Long id,CourseSectionRequest request) {
        actor.requireAdmin();
        CourseSection c=sections.findByIdForUpdate(id).orElseThrow(()->Text.notFound("Không tìm thấy lớp học phần"));
        apply(c,request,id);
        return CourseSectionResponse.from(c);
    }

    @Transactional
    public void delete(Actor actor,Long id) {
        actor.requireAdmin();
        CourseSection c=sections.findByIdForUpdate(id).orElseThrow(()->Text.notFound("Không tìm thấy lớp học phần"));
        long sessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ?",id);
        long enrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id = ?",id);
        long assignments=count("SELECT count(*) FROM teaching_assignments WHERE course_section_id = ?",id);
        if(sessions+enrollments+assignments>0) {
            throw Text.conflict("Không thể xoá lớp học phần đã có buổi học, đăng ký hoặc phân công. Hãy chuyển sang trạng thái Huỷ nếu cần ngừng lớp.");
        }
        sections.delete(c); sections.flush();
    }

    private void apply(CourseSection c,CourseSectionRequest r,Long selfId) {
        String code=r.sectionCode().trim().toUpperCase();
        sections.findBySemesterIdAndSectionCode(r.semesterId(),code).ifPresent(existing->{
            if(!existing.getId().equals(selfId)) throw Text.conflict("Mã lớp học phần đã tồn tại trong học kỳ");
        });

        BigDecimal attendance=r.attendanceWeight()!=null?r.attendanceWeight()
            :(selfId==null?new BigDecimal("10.00"):c.getAttendanceWeight());
        BigDecimal sum=r.processWeight().add(r.midtermWeight()).add(r.finalWeight()).add(attendance);
        if(sum.compareTo(new BigDecimal("100.00"))!=0) throw Text.badRequest(
            "Tổng trọng số (chuyên cần + quá trình + giữa kỳ + cuối kỳ) phải bằng 100%. "
            +"Gợi ý: chuyên cần 10, quá trình 20, giữa kỳ 30, cuối kỳ 40");

        Subject subject=subjects.findById(r.subjectId()).orElseThrow(()->Text.badRequest("Môn học không tồn tại"));
        Semester semester=semesters.findById(r.semesterId()).orElseThrow(()->Text.badRequest("Học kỳ không tồn tại"));
        CourseSection.Status requested=Text.parseEnum(CourseSection.Status.class,r.status(),"Trạng thái lớp học phần không hợp lệ");

        if(selfId!=null) {
            validateEditableMetadata(c,subject,semester,r.capacity());
            if(requested!=null && requested!=c.getStatus()) validateStatusTransition(c,requested);
        }
        c.setSubject(subject); c.setSemester(semester); c.setSectionCode(code);
        c.setSectionName(Text.blankToNull(r.sectionName())); c.setCapacity(r.capacity());
        c.setAttendanceWeight(attendance); c.setProcessWeight(r.processWeight());
        c.setMidtermWeight(r.midtermWeight()); c.setFinalWeight(r.finalWeight());
        if(requested!=null) c.setStatus(requested);
    }

    private void validateEditableMetadata(CourseSection c,Subject subject,Semester semester,Integer newCapacity) {
        boolean hasEnrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id = ?",c.getId())>0;
        boolean hasSessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ?",c.getId())>0;
        if(c.getStatus()==CourseSection.Status.COMPLETED || c.getStatus()==CourseSection.Status.CANCELLED) {
            boolean changed=!c.getSectionCode().equalsIgnoreCase(c.getSectionCode()==null?"":c.getSectionCode())
                || !c.getSubject().getId().equals(subject.getId())
                || !c.getSemester().getId().equals(semester.getId())
                || !c.getCapacity().equals(newCapacity);
            if(changed) throw Text.conflict("Không thể chỉnh sửa thông tin lớp đã hoàn thành hoặc bị huỷ");
        }
        if((!c.getSubject().getId().equals(subject.getId()) || !c.getSemester().getId().equals(semester.getId()))
                && (hasEnrollments || hasSessions)) {
            throw Text.conflict("Không thể đổi môn học hoặc học kỳ khi lớp đã có đăng ký hoặc buổi học");
        }
        long occupied=count("SELECT count(*) FROM enrollments WHERE course_section_id = ? AND status IN ('REGISTERED','ACTIVE')",c.getId());
        if(newCapacity<occupied) throw Text.conflict("Sĩ số tối đa không được thấp hơn số sinh viên đang đăng ký ("+occupied+")");
        if(c.getStatus()==CourseSection.Status.COMPLETED || c.getStatus()==CourseSection.Status.CANCELLED) {
            if(!c.getCapacity().equals(newCapacity)
                    || !c.getSubject().getId().equals(subject.getId())
                    || !c.getSemester().getId().equals(semester.getId())) {
                throw Text.conflict("Không thể thay đổi thông tin học thuật của lớp đã hoàn thành hoặc bị huỷ");
            }
        }
    }

    private void validateStatusTransition(CourseSection c,CourseSection.Status next) {
        CourseSection.Status current=c.getStatus();
        boolean allowed=switch(current) {
            case DRAFT -> next==CourseSection.Status.OPEN || next==CourseSection.Status.CANCELLED;
            case OPEN -> next==CourseSection.Status.IN_PROGRESS || next==CourseSection.Status.CANCELLED;
            case IN_PROGRESS -> next==CourseSection.Status.COMPLETED || next==CourseSection.Status.CANCELLED;
            case COMPLETED, CANCELLED -> false;
        };
        if(!allowed) throw Text.conflict("Không thể chuyển trạng thái lớp học phần từ "+current+" sang "+next);

        if(next==CourseSection.Status.IN_PROGRESS) {
            long sessionCount=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ?",c.getId());
            if(sessionCount==0) throw Text.conflict("Không thể bắt đầu lớp học phần khi chưa tạo buổi học");
        }
        if(next==CourseSection.Status.COMPLETED) {
            long completed=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ? AND status = 'COMPLETED'",c.getId());
            if(completed==0) throw Text.conflict("Không thể hoàn thành lớp học phần khi chưa có buổi học nào hoàn thành");
            long scheduled=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ? AND status = 'SCHEDULED'",c.getId());
            if(scheduled>0) throw Text.conflict("Chưa thể hoàn thành lớp học phần vì vẫn còn "+scheduled+" buổi học chưa kết thúc");
            long unfinished=count("SELECT count(*) FROM enrollments WHERE course_section_id = ? AND status IN ('REGISTERED','ACTIVE')",c.getId());
            if(unfinished>0) throw Text.conflict("Chưa thể hoàn thành lớp học phần vì còn "+unfinished+" đăng ký chưa có kết quả cuối kỳ");
        }
        if(next==CourseSection.Status.CANCELLED) {
            long completedSessions=count("SELECT count(*) FROM course_sessions WHERE course_section_id = ? AND status = 'COMPLETED'",c.getId());
            long grades=count("SELECT count(*) FROM university_grade_records gr JOIN enrollments e ON e.id=gr.enrollment_id WHERE e.course_section_id = ?",c.getId());
            long activeEnrollments=count("SELECT count(*) FROM enrollments WHERE course_section_id = ? AND status IN ('REGISTERED','ACTIVE')",c.getId());
            if(completedSessions>0 || grades>0 || activeEnrollments>0)
                throw Text.conflict("Không thể huỷ lớp đã có buổi học hoàn thành, điểm số hoặc sinh viên đang đăng ký/học. Hãy xử lý các dữ liệu này trước");
        }
    }

    private void requireSectionAccess(Actor actor,Long sectionId) {
        if(actor.isAdmin()) return;
        if(actor.teacherId()==null) throw Text.forbidden("Tài khoản chưa gắn hồ sơ giảng viên");
        long allowed=count("SELECT count(*) FROM teaching_assignments WHERE teacher_id=? AND course_section_id=?",actor.teacherId(),sectionId);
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
