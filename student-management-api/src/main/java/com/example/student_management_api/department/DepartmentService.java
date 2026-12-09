package com.example.student_management_api.department;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.teacher.Teacher;
import com.example.student_management_api.teacher.TeacherRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DepartmentService {
    private final DepartmentRepository departments;
    private final TeacherRepository teachers;

    public DepartmentService(DepartmentRepository departments, TeacherRepository teachers) {
        this.departments = departments;
        this.teachers = teachers;
    }

    public List<DepartmentResponse> list(String search) {
        String q = Text.normalizeQuery(search);
        return departments.findAll().stream()
            .filter(d -> q.isEmpty() || Text.containsIgnoreCase(d.getDepartmentCode(), q)
                || Text.containsIgnoreCase(d.getName(), q))
            .map(this::toResponse).toList();
    }
    public DepartmentResponse get(Long id) { return toResponse(find(id)); }

    @Transactional
    public DepartmentResponse create(Actor actor, DepartmentRequest request) {
        actor.requireAdmin();
        Department d = new Department();
        apply(d, request, null);
        return toResponse(departments.saveAndFlush(d));
    }
    @Transactional
    public DepartmentResponse update(Actor actor, Long id, DepartmentRequest request) {
        actor.requireAdmin();
        Department d = find(id);
        apply(d, request, id);
        return toResponse(d);
    }
    @Transactional
    public void delete(Actor actor, Long id) {
        actor.requireAdmin();
        departments.delete(find(id));
        departments.flush();
    }
    private Department find(Long id) {
        return departments.findById(id).orElseThrow(() -> Text.notFound("Không tìm thấy khoa"));
    }
    private void apply(Department d, DepartmentRequest r, Long selfId) {
        String code = r.departmentCode().trim().toUpperCase();
        departments.findByDepartmentCode(code).ifPresent(existing -> {
            if (!existing.getId().equals(selfId)) throw Text.conflict("Mã khoa đã tồn tại");
        });
        Department.Status status = Text.parseEnum(Department.Status.class, r.status(), "Trạng thái khoa không hợp lệ");
        d.setDepartmentCode(code);
        d.setName(r.name().trim());
        d.setDescription(Text.blankToNull(r.description()));
        if (status != null) d.setStatus(status);
        // headTeacherId vắng mặt = giữ nguyên trưởng khoa hiện tại (giao diện cũ chưa gửi trường này).
        if (Boolean.TRUE.equals(r.clearHeadTeacher())) d.setHeadTeacherId(null);
        else if (r.headTeacherId() != null && !r.headTeacherId().equals(d.getHeadTeacherId())) d.setHeadTeacherId(resolveHead(r.headTeacherId(), selfId));
    }

    /**
     * Trưởng khoa phải là giảng viên đang công tác (ACTIVE) và thuộc chính khoa này.
     * Khi tạo khoa mới chưa có giảng viên nào thuộc khoa, nên chỉ chỉ định được khi cập nhật.
     */
    private Long resolveHead(Long headTeacherId, Long selfId) {
        if (selfId == null) {
            throw Text.badRequest("Hãy tạo khoa và gán giảng viên vào khoa trước, rồi mới chọn trưởng khoa");
        }
        Teacher head = teachers.findById(headTeacherId)
            .orElseThrow(() -> Text.badRequest("Giảng viên được chọn làm trưởng khoa không tồn tại"));
        if (head.getStatus() != Teacher.Status.ACTIVE) {
            throw Text.badRequest("Trưởng khoa phải là giảng viên đang công tác");
        }
        if (!selfId.equals(head.getDepartmentId())) {
            throw Text.badRequest("Trưởng khoa phải là giảng viên thuộc chính khoa này");
        }
        departments.findByHeadTeacherId(headTeacherId).ifPresent(other -> {
            if (!other.getId().equals(selfId)) {
                throw Text.conflict("Giảng viên đang là trưởng khoa " + other.getName());
            }
        });
        return headTeacherId;
    }

    private DepartmentResponse toResponse(Department d) {
        String headName = d.getHeadTeacherId() == null ? null
            : teachers.findById(d.getHeadTeacherId()).map(Teacher::getFullName).orElse(null);
        return DepartmentResponse.from(d, headName);
    }
}