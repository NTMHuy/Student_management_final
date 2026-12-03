package com.example.student_management_api.department;

import com.example.student_management_api.common.Text;

public record DepartmentResponse(String id, String departmentCode, String name, String description,
        String status, String headTeacherId, String headTeacherName) {
    public static DepartmentResponse from(Department d) {
        return from(d, null);
    }

    public static DepartmentResponse from(Department d, String headTeacherName) {
        return new DepartmentResponse(String.valueOf(d.getId()), d.getDepartmentCode(), d.getName(),
            Text.nullToEmpty(d.getDescription()), Text.lower(d.getStatus()),
            d.getHeadTeacherId() == null ? null : String.valueOf(d.getHeadTeacherId()),
            headTeacherName);
    }
}
