package com.example.student_management_api.enrollment;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Enrollment e join fetch e.student s join fetch e.courseSection cs where e.id = :id")
    Optional<Enrollment> findByIdForUpdate(@Param("id") Long id);

    long countByCourseSectionIdAndStatusIn(Long courseSectionId, List<Enrollment.Status> statuses);
    boolean existsByStudentIdAndCourseSectionId(Long studentId, Long courseSectionId);
    Optional<Enrollment> findByStudentIdAndCourseSectionId(Long studentId, Long courseSectionId);
    List<Enrollment> findAllByCourseSectionId(Long courseSectionId);

    @Query("""
        SELECT e FROM Enrollment e
        JOIN FETCH e.student s
        JOIN FETCH e.courseSection cs
        JOIN FETCH cs.subject
        JOIN FETCH cs.semester
        WHERE (:admin = true OR cs.id IN :assignedSectionIds)
          AND (:courseSectionId IS NULL OR cs.id = :courseSectionId)
          AND (:studentId IS NULL OR s.id = :studentId)
          AND (:status IS NULL OR e.status = :status)
        ORDER BY cs.id, s.studentCode
        """)
    List<Enrollment> searchForActor(
        @Param("admin") boolean admin,
        @Param("assignedSectionIds") List<Long> assignedSectionIds,
        @Param("courseSectionId") Long courseSectionId,
        @Param("studentId") Long studentId,
        @Param("status") Enrollment.Status status);

}
