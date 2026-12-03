package com.example.student_management_api.subject;

import com.example.student_management_api.department.Department;
import com.example.student_management_api.major.Major;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "subjects")
public class Subject {
    public enum Status { ACTIVE, INACTIVE }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "subject_code", nullable = false, unique = true, length = 20)
    private String subjectCode;
    @Column(nullable = false, length = 100)
    private String name;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "subject_majors",
        joinColumns = @JoinColumn(name = "subject_id"),
        inverseJoinColumns = @JoinColumn(name = "major_id"))
    private Set<Major> majors = new LinkedHashSet<>();
    /** Tổ bộ môn phụ trách (department_groups.id); phải cùng khoa với môn học. */
    @Column(name = "group_id")
    private Long groupId;
    @Column(name = "credits")
    private Short credits;
    @Column(columnDefinition = "TEXT")
    private String description;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Status status = Status.ACTIVE;
    @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @UpdateTimestamp @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    public Long getId() { return id; }
    public String getSubjectCode() { return subjectCode; }
    public void setSubjectCode(String v) { subjectCode = v; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department v) { department = v; }
    public Set<Major> getMajors() { return majors; }
    public void setMajors(Set<Major> v) { majors = v == null ? new LinkedHashSet<>() : new LinkedHashSet<>(v); }
    public Long getGroupId() { return groupId; }
    public void setGroupId(Long v) { groupId = v; }
    public Short getCredits() { return credits; }
    public void setCredits(Short v) { credits = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }
    public Status getStatus() { return status; }
    public void setStatus(Status v) { status = v; }
}
