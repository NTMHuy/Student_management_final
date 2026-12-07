package com.example.student_management_api.student;

import com.example.student_management_api.auth.Actor;
import com.example.student_management_api.common.Gender;
import com.example.student_management_api.common.Text;
import com.example.student_management_api.studentclass.StudentClass;
import com.example.student_management_api.studentclass.StudentClassRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Quản lý hồ sơ sinh viên đại học.
 * Hồ sơ có lịch sử học tập được lưu trữ thay vì xóa vật lý.
 */
@Service
@Transactional(readOnly = true)
public class StudentService {

    public record DeletionCheck(
            boolean canDelete,
            long enrollmentCount,
            long universityAttendanceCount,
            long universityGradeCount,
            long legacyAttendanceCount,
            long legacyGradeCount,
            long classLeadershipCount,
            String message) {}

    public record DeleteResult(boolean deleted, boolean archived, String message) {}

    private final StudentRepository students;
    private final StudentClassRepository studentClasses;

    public StudentService(StudentRepository students, StudentClassRepository studentClasses) {
        this.students = students;
        this.studentClasses = studentClasses;
    }

    public List<StudentResponse> list(
            Actor actor, String search, Long studentClassId, Long majorId, String status) {
        actor.requireAdmin();

        String q = Text.normalizeQuery(search);
        Student.Status st = Text.parseEnum(Student.Status.class, status, "Trạng thái không hợp lệ");

        return students.findAllByOrderByStudentCode().stream()
                .filter(s -> s.getStudentClass() != null)
                .filter(s -> q.isEmpty()
                        || Text.containsIgnoreCase(s.getStudentCode(), q)
                        || Text.containsIgnoreCase(s.getFullName(), q)
                        || Text.containsIgnoreCase(s.getEmail(), q)
                        || Text.containsIgnoreCase(s.getPhone(), q))
                .filter(s -> studentClassId == null
                        || s.getStudentClass().getId().equals(studentClassId))
                .filter(s -> majorId == null
                        || s.getStudentClass().getMajor().getId().equals(majorId))
                .filter(s -> st == null || s.getStatus() == st)
                .map(StudentResponse::from)
                .toList();
    }

    public StudentResponse get(Actor actor, Long id) {
        actor.requireAdmin();
        Student student = students.findWithStudentClassById(id)
                .filter(s -> s.getStudentClass() != null)
                .orElseThrow(() -> Text.notFound("Không tìm thấy hồ sơ sinh viên đại học"));
        return StudentResponse.from(student);
    }

    @Transactional
    public StudentResponse create(Actor actor, StudentRequest request) {
        actor.requireAdmin();
        StudentClass target = resolveStudentClass(request.studentClassId());

        Student student = new Student();
        apply(student, request, target);
        student.setStudentCode("TMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
        students.saveAndFlush(student);
        student.setStudentCode(String.format("SV%06d", student.getId()));
        return StudentResponse.from(student);
    }

    @Transactional
    public StudentResponse update(Actor actor, Long id, StudentRequest request) {
        actor.requireAdmin();
        Student student = students.findWithStudentClassByIdForUpdate(id)
                .filter(s -> s.getStudentClass() != null)
                .orElseThrow(() -> Text.notFound("Không tìm thấy hồ sơ sinh viên đại học"));
        if (student.getStatus() == Student.Status.ARCHIVED) {
            throw Text.conflict("Hồ sơ đã lưu trữ, không thể chỉnh sửa");
        }
        StudentClass target = resolveStudentClass(request.studentClassId());
        apply(student, request, target);
        return StudentResponse.from(student);
    }

    public DeletionCheck deletionCheck(Actor actor, Long id) {
        actor.requireAdmin();
        Student student = students.findWithStudentClassById(id)
                .filter(s -> s.getStudentClass() != null)
                .orElseThrow(() -> Text.notFound("Không tìm thấy hồ sơ sinh viên đại học"));
        return toDeletionCheck(students.getDeletionStats(student.getId()));
    }

    @Transactional
    public DeleteResult delete(Actor actor, Long id) {
        actor.requireAdmin();
        Student student = students.findWithStudentClassByIdForUpdate(id)
                .filter(s -> s.getStudentClass() != null)
                .orElseThrow(() -> Text.notFound("Không tìm thấy hồ sơ sinh viên đại học"));

        DeletionCheck check = toDeletionCheck(students.getDeletionStats(id));
        if (check.canDelete()) {
            students.delete(student);
            return new DeleteResult(true, false, "Đã xóa hồ sơ sinh viên vì chưa phát sinh dữ liệu học tập hoặc liên kết lịch sử.");
        }

        if (student.getStatus() != Student.Status.ARCHIVED) {
            student.setStatus(Student.Status.ARCHIVED);
        }
        return new DeleteResult(false, true,
                "Sinh viên đã có dữ liệu học tập hoặc liên kết lịch sử. Hệ thống giữ nguyên hồ sơ và chuyển sang trạng thái lưu trữ.");
    }

    private DeletionCheck toDeletionCheck(StudentRepository.DeletionStats stats) {
        long enrollments = value(stats.getEnrollments());
        long attendance = value(stats.getUniversityAttendance());
        long grades = value(stats.getUniversityGrades());
        long legacyAttendance = value(stats.getLegacyAttendance());
        long legacyGrades = value(stats.getLegacyGrades());
        long leaderships = value(stats.getClassLeaderships());
        boolean canDelete = enrollments + attendance + grades + legacyAttendance + legacyGrades + leaderships == 0;
        String message = canDelete
                ? "Sinh viên chưa có dữ liệu học tập liên quan; có thể xóa vật lý."
                : "Sinh viên đã có dữ liệu liên quan; chỉ được lưu trữ để bảo toàn lịch sử.";
        return new DeletionCheck(canDelete, enrollments, attendance, grades,
                legacyAttendance, legacyGrades, leaderships, message);
    }

    private long value(Long value) {
        return value == null ? 0L : value;
    }

    private StudentClass resolveStudentClass(Long id) {
        StudentClass target = studentClasses.findById(id)
                .orElseThrow(() -> Text.badRequest("Lớp sinh viên không tồn tại"));
        if (target.getStatus() != StudentClass.Status.ACTIVE) {
            throw Text.conflict("Không thể thêm sinh viên vào lớp đã lưu trữ");
        }
        return target;
    }

    private void apply(Student student, StudentRequest request, StudentClass target) {
        Gender gender = Text.parseEnum(Gender.class, request.gender(), "Giới tính không hợp lệ");
        if (gender == null) {
            throw Text.badRequest("Giới tính không hợp lệ");
        }

        String email = Text.blankToNull(request.email());
        if (email != null && students.existsByEmailIgnoreCase(email)
                && !email.equalsIgnoreCase(student.getEmail() == null ? "" : student.getEmail())) {
            throw Text.conflict("Email sinh viên đã được sử dụng");
        }

        Student.Status status = Text.parseEnum(
                Student.Status.class, request.status(), "Trạng thái không hợp lệ");
        if (status == Student.Status.ARCHIVED) {
            throw Text.badRequest("Không thể tự đặt trạng thái lưu trữ từ biểu mẫu; hãy dùng chức năng lưu trữ hồ sơ");
        }

        student.setFullName(request.fullName().trim());
        student.setDateOfBirth(request.dateOfBirth());
        student.setGender(gender);
        student.setStudentClass(target);
        student.setEmail(email);
        student.setPhone(Text.blankToNull(request.phone()));
        student.setNotes(Text.blankToNull(request.notes()));
        if (status != null) {
            student.setStatus(status);
        }
    }
}
