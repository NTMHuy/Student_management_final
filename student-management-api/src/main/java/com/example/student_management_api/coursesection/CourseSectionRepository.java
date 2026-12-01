package com.example.student_management_api.coursesection;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseSectionRepository extends JpaRepository<CourseSection, Long> {
    List<CourseSection> findAllBySemesterId(Long semesterId);
    Optional<CourseSection> findBySemesterIdAndSectionCode(Long semesterId, String sectionCode);
    boolean existsBySemesterIdAndSectionCode(Long semesterId, String sectionCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select section from CourseSection section where section.id = :id")
    Optional<CourseSection> findByIdForUpdate(@Param("id") Long id);
}
