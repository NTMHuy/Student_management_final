package com.example.student_management_api.enrollment;

import com.example.student_management_api.coursesection.CourseSection;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    long countByCourseSectionIdAndStatusIn(Long courseSectionId, List<Enrollment.Status> statuses);
    boolean existsByStudentIdAndCourseSectionId(Long studentId, Long courseSectionId);
    Optional<Enrollment> findByStudentIdAndCourseSectionId(Long studentId, Long courseSectionId);
    List<Enrollment> findAllByCourseSectionId(Long courseSectionId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select section from CourseSection section where section.id = :id")
    Optional<CourseSection> findCourseSectionForCapacityUpdate(@Param("id") Long id);
}
