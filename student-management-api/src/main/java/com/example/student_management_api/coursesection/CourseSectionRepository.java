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

    @Query(value = """
        SELECT cs.* FROM course_sections cs
        JOIN subjects s ON s.id=cs.subject_id
        WHERE (CAST(:semesterId AS BIGINT) IS NULL OR cs.semester_id=:semesterId)
          AND (CAST(:subjectId AS BIGINT) IS NULL OR cs.subject_id=:subjectId)
          AND (CAST(:search AS VARCHAR)='' OR lower(cs.section_code) LIKE concat('%',lower(:search),'%')
               OR lower(coalesce(cs.section_name,'')) LIKE concat('%',lower(:search),'%')
               OR lower(s.name) LIKE concat('%',lower(:search),'%'))
        ORDER BY cs.id DESC
        """, nativeQuery=true)
    List<CourseSection> searchForAdmin(@Param("semesterId") Long semesterId,
        @Param("subjectId") Long subjectId,@Param("search") String search);

    @Query(value = """
        SELECT cs.* FROM course_sections cs
        JOIN subjects s ON s.id=cs.subject_id
        WHERE EXISTS (SELECT 1 FROM teaching_assignments ta
                      WHERE ta.course_section_id=cs.id AND ta.teacher_id=:teacherId)
          AND (CAST(:semesterId AS BIGINT) IS NULL OR cs.semester_id=:semesterId)
          AND (CAST(:subjectId AS BIGINT) IS NULL OR cs.subject_id=:subjectId)
          AND (CAST(:search AS VARCHAR)='' OR lower(cs.section_code) LIKE concat('%',lower(:search),'%')
               OR lower(coalesce(cs.section_name,'')) LIKE concat('%',lower(:search),'%')
               OR lower(s.name) LIKE concat('%',lower(:search),'%'))
        ORDER BY cs.id DESC
        """, nativeQuery=true)
    List<CourseSection> searchForTeacher(@Param("teacherId") Long teacherId,
        @Param("semesterId") Long semesterId,@Param("subjectId") Long subjectId,@Param("search") String search);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select section from CourseSection section where section.id = :id")
    Optional<CourseSection> findByIdForUpdate(@Param("id") Long id);
}
