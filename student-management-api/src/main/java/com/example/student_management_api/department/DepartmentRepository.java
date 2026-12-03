package com.example.student_management_api.department;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    Optional<Department> findByDepartmentCode(String departmentCode);
    boolean existsByDepartmentCode(String departmentCode);
    Optional<Department> findFirstByNameIgnoreCase(String name);
    Optional<Department> findByHeadTeacherId(Long headTeacherId);
}
