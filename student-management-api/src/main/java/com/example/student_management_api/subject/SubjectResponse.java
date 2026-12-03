package com.example.student_management_api.subject;

import com.example.student_management_api.common.Text;
import java.util.List;

public record SubjectResponse(
    String id, String subjectCode, String name, Long departmentId, String departmentCode,
    String departmentName, List<MajorItem> majors, Short credits, String status, String description, Long groupId
) {
    public record MajorItem(Long id, String majorCode, String name) {}
    public static SubjectResponse from(Subject subject) {
        return new SubjectResponse(
            String.valueOf(subject.getId()), subject.getSubjectCode(), subject.getName(),
            subject.getDepartment() == null ? null : subject.getDepartment().getId(),
            subject.getDepartment() == null ? null : subject.getDepartment().getDepartmentCode(),
            subject.getDepartment() == null ? null : subject.getDepartment().getName(),
            subject.getMajors().stream().map(m -> new MajorItem(m.getId(), m.getMajorCode(), m.getName())).toList(),
            subject.getCredits(), Text.lower(subject.getStatus()), Text.nullToEmpty(subject.getDescription()), subject.getGroupId()
        );
    }
}
