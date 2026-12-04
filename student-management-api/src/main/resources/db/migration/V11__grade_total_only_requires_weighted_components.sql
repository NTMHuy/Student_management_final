-- V11: the total score only needs the components that carry weight (> 0).
ALTER TABLE university_grade_results DROP CONSTRAINT ck_university_grade_result_completion;
ALTER TABLE university_grade_results ADD CONSTRAINT ck_university_grade_result_completion CHECK (
    total_score IS NULL OR (
        (process_average IS NOT NULL OR process_weight_snapshot = 0)
        AND (midterm_score IS NOT NULL OR midterm_weight_snapshot = 0)
        AND (final_score IS NOT NULL OR final_weight_snapshot = 0)
    )
);
