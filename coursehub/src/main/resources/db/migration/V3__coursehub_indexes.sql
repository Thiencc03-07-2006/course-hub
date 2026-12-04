-- ============================================================
-- CourseHub - Flyway Migration V3: Indexes (Standardized v2.1)
-- Target: MySQL 8.x
-- Run order: 3rd (after V2 constraints)
-- Note: UNIQUE columns and composite PK/UNIQUE leftmost prefixes
--       already own B-Tree indexes in MySQL and are not duplicated.
-- ============================================================

-- users (users.email already UNIQUE in V1)
CREATE INDEX idx_users_status ON users(status);

-- refresh_tokens (refresh_tokens.token already UNIQUE in V1)
CREATE INDEX idx_refresh_tokens_user_id        ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expiry_revoked ON refresh_tokens(expiry_date, revoked);

-- password_reset_tokens (password_reset_tokens.token already UNIQUE in V1)
CREATE INDEX idx_prt_user_id     ON password_reset_tokens(user_id);
CREATE INDEX idx_prt_expiry_used ON password_reset_tokens(expiry_date, used);

-- categories (categories.slug already UNIQUE in V1)
CREATE INDEX idx_categories_parent_id ON categories(parent_id);

-- courses (courses.slug already UNIQUE in V1)
CREATE INDEX idx_courses_instructor_id  ON courses(instructor_id);
CREATE INDEX idx_courses_category_id    ON courses(category_id);
CREATE INDEX idx_courses_status         ON courses(status);
CREATE INDEX idx_courses_status_deleted ON courses(status, deleted_at);
CREATE INDEX idx_courses_avg_rating     ON courses(average_rating DESC);
CREATE FULLTEXT INDEX idx_courses_fts   ON courses(title, short_description);

-- chapters
CREATE INDEX idx_chapters_course_order ON chapters(course_id, order_index);

-- lessons
CREATE INDEX idx_lessons_chapter_order ON lessons(chapter_id, order_index);

-- questions
CREATE INDEX idx_questions_quiz_order ON questions(quiz_id, order_index);

-- answers
CREATE INDEX idx_answers_question_id ON answers(question_id);

-- enrollments (uq_enrollment_user_course covers leftmost user_id)
CREATE INDEX idx_enrollments_course_id ON enrollments(course_id);

-- progress (uq_progress_enrollment_lesson covers leftmost enrollment_id)
CREATE INDEX idx_progress_lesson_id ON progress(lesson_id);

-- quiz_attempts
CREATE INDEX idx_quiz_attempts_enrollment_id ON quiz_attempts(enrollment_id);
CREATE INDEX idx_quiz_attempts_lesson_id     ON quiz_attempts(lesson_id);

-- comments
CREATE INDEX idx_comments_lesson_id ON comments(lesson_id);
CREATE INDEX idx_comments_user_id   ON comments(user_id);
CREATE INDEX idx_comments_parent_id ON comments(parent_id);

-- notifications
CREATE INDEX idx_notifications_is_read ON notifications(recipient_id, is_read);

-- reports
CREATE INDEX idx_reports_reporter_id ON reports(reporter_id);
CREATE INDEX idx_reports_reportable  ON reports(reportable_type, reportable_id);
CREATE INDEX idx_reports_status      ON reports(status);

-- notes
CREATE INDEX idx_notes_user_lesson ON notes(user_id, lesson_id);

-- course_approval_history
CREATE INDEX idx_cah_course_id ON course_approval_history(course_id);
CREATE INDEX idx_cah_actor_id  ON course_approval_history(actor_id);

-- orders
CREATE INDEX idx_orders_user_id        ON orders(user_id);
CREATE INDEX idx_orders_status_created ON orders(payment_status, created_at);

-- order_items
CREATE INDEX idx_order_items_order_id  ON order_items(order_id);
CREATE INDEX idx_order_items_course_id ON order_items(course_id);
