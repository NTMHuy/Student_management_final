package com.example.student_management_api.student;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface StudentRepository extends JpaRepository<Student, Long> {

    interface DeletionStats {
        Long getEnrollments();
        Long getUniversityAttendance();
        Long getUniversityGrades();
        Long getLegacyAttendance();
        Long getLegacyGrades();
        Long getClassLeaderships();
    }

    @EntityGraph(attributePaths = {"studentClass", "studentClass.major"})
    List<Student> findAllByOrderByStudentCode();

    @EntityGraph(attributePaths = {"studentClass", "studentClass.major"})
    Optional<Student> findWithStudentClassById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Student s left join fetch s.studentClass sc left join fetch sc.major where s.id = :id")
    Optional<Student> findWithStudentClassByIdForUpdate(Long id);

    @Query(value = """
        SELECT
          (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = :studentId) AS enrollments,
          (SELECT COUNT(*) FROM university_attendance_records ar
             JOIN enrollments e ON e.id = ar.enrollment_id WHERE e.student_id = :studentId) AS university_attendance,
          (SELECT COUNT(*) FROM university_grade_records gr
             JOIN enrollments e ON e.id = gr.enrollment_id WHERE e.student_id = :studentId)
          + (SELECT COUNT(*) FROM university_grade_results gr
             JOIN enrollments e ON e.id = gr.enrollment_id WHERE e.student_id = :studentId) AS university_grades,
          (SELECT COUNT(*) FROM attendance_records ar WHERE ar.student_id = :studentId) AS legacy_attendance,
          (SELECT COUNT(*) FROM grade_records gr WHERE gr.student_id = :studentId) AS legacy_grades,
          (SELECT COUNT(*) FROM class_leaders cl WHERE cl.student_id = :studentId) AS class_leaderships
        """, nativeQuery = true)
    DeletionStats getDeletionStats(@Param("studentId") Long studentId);

    boolean existsByEmailIgnoreCase(String email);

    // Compatibility queries for the legacy K-12 class-management module.
    @Query("select s.schoolClass.id, count(s) from Student s "
        + "where s.schoolClass is not null group by s.schoolClass.id")
    List<Object[]> countGroupedByClass();

    long countBySchoolClassId(Long schoolClassId);

    @EntityGraph(attributePaths = {"schoolClass"})
    Optional<Student> findByStudentCodeIgnoreCase(String studentCode);

    @EntityGraph(attributePaths = {"schoolClass"})
    List<Student> findBySchoolClassIdOrderByFullName(Long schoolClassId);
}
