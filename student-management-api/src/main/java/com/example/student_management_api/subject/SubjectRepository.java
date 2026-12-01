package com.example.student_management_api.subject;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubjectRepository extends JpaRepository<Subject, Long> {
    @Query("select distinct s from Subject s left join fetch s.department left join fetch s.majors order by s.subjectCode")
    List<Subject> findAllWithDepartmentAndMajors();

    @Query("select distinct s from Subject s left join fetch s.department left join fetch s.majors where s.id = :id")
    Optional<Subject> findWithDepartmentAndMajorsById(@Param("id") Long id);

    Optional<Subject> findBySubjectCodeIgnoreCase(String subjectCode);
}
