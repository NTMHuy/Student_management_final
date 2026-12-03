package com.example.student_management_api.subject;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.department.Department;
import com.example.student_management_api.department.DepartmentRepository;
import com.example.student_management_api.major.Major;
import com.example.student_management_api.major.MajorRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class SubjectService {
    private final SubjectRepository subjects;
    private final DepartmentRepository departments;
    private final MajorRepository majors;

    public SubjectService(SubjectRepository subjects, DepartmentRepository departments, MajorRepository majors) {
        this.subjects = subjects;
        this.departments = departments;
        this.majors = majors;
    }

    public List<SubjectResponse> list(String search, Long departmentId, String status) {
        String q = Text.normalizeQuery(search);
        Subject.Status subjectStatus = Text.parseEnum(Subject.Status.class, status, "Trạng thái môn học không hợp lệ");
        return subjects.findAllWithDepartmentAndMajors().stream()
            .filter(s -> q.isEmpty() || Text.containsIgnoreCase(s.getSubjectCode(), q)
                || Text.containsIgnoreCase(s.getName(), q)
                || (s.getDepartment() != null && Text.containsIgnoreCase(s.getDepartment().getName(), q))
                || s.getMajors().stream().anyMatch(m -> Text.containsIgnoreCase(m.getName(), q)))
            .filter(s -> departmentId == null || (s.getDepartment() != null && departmentId.equals(s.getDepartment().getId())))
            .filter(s -> subjectStatus == null || s.getStatus() == subjectStatus)
            .map(SubjectResponse::from).toList();
    }

    public SubjectResponse get(Long id) { return SubjectResponse.from(find(id)); }

    @Transactional
    public SubjectResponse create(Actor actor, SubjectRequest request) {
        actor.requireAdmin();
        Subject subject = new Subject();
        apply(subject, request, null);
        return SubjectResponse.from(subjects.saveAndFlush(subject));
    }

    @Transactional
    public SubjectResponse update(Actor actor, Long id, SubjectRequest request) {
        actor.requireAdmin();
        Subject subject = find(id);
        apply(subject, request, id);
        return SubjectResponse.from(subject);
    }

    @Transactional
    public void delete(Actor actor, Long id) {
        actor.requireAdmin();
        subjects.delete(find(id));
        subjects.flush();
    }

    private Subject find(Long id) {
        return subjects.findWithDepartmentAndMajorsById(id)
            .orElseThrow(() -> Text.notFound("Không tìm thấy môn học"));
    }

    private void apply(Subject subject, SubjectRequest request, Long selfId) {
        String code = request.subjectCode().trim().toUpperCase();
        subjects.findBySubjectCodeIgnoreCase(code).ifPresent(existing -> {
            if (!existing.getId().equals(selfId)) throw Text.conflict("Mã môn học " + code + " đã tồn tại");
        });

        Department department = departments.findById(request.departmentId())
            .orElseThrow(() -> Text.badRequest("Khoa không tồn tại"));
        if (department.getStatus() != Department.Status.ACTIVE) {
            throw Text.badRequest("Không thể gán môn học vào khoa đã ngừng hoạt động");
        }

        List<Long> ids = request.majorIds().stream().distinct().toList();
        if (ids.size() != request.majorIds().size()) throw Text.badRequest("Danh sách ngành bị trùng");
        List<Major> selected = majors.findAllById(ids);
        if (selected.size() != ids.size()) throw Text.badRequest("Một hoặc nhiều ngành không tồn tại");
        for (Major major : selected) {
            if (!major.getDepartment().getId().equals(department.getId())) {
                throw Text.badRequest("Ngành " + major.getName() + " không thuộc khoa đã chọn");
            }
            if (major.getStatus() != Major.Status.ACTIVE) {
                throw Text.badRequest("Không thể gán môn học vào ngành đã ngừng hoạt động");
            }
        }

        Subject.Status status = Text.parseEnum(Subject.Status.class, request.status(), "Trạng thái môn học không hợp lệ");
        subject.setSubjectCode(code);
        subject.setName(request.name().trim());
        // Đổi khoa thì môn học rời tổ bộ môn cũ (tổ phải cùng khoa với môn).
        if (subject.getDepartment() != null
                && !subject.getDepartment().getId().equals(department.getId())) {
            subject.setGroupId(null);
        }
        subject.setDepartment(department);
        subject.setMajors(new HashSet<>(selected));
        subject.setCredits(request.credits());
        subject.setDescription(Text.blankToNull(request.description()));
        if (status != null) subject.setStatus(status);
    }
}
