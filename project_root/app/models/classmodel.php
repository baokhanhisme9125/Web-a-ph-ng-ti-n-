<?php
namespace App\Models;

use Core\Database;
use PDO;

class classmodel {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // ==========================================
    // --- COURSE LOGIC -------------------------
    // ==========================================
    public function getAllStudents($limit = 200, $all = false) {
        $where = $all ? '' : "WHERE s.status = 'ACTIVE'";
        $stmt = $this->db->prepare("
            SELECT s.id, s.student_code, s.status, s.date_of_birth, s.parent_phone,
                   u.full_name, u.email, u.phone
            FROM students s
            JOIN users u ON u.id = s.user_id
            $where
            ORDER BY s.id DESC
            LIMIT :limit
        ");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function createStudent($data) {
        if (empty($data['full_name']) || empty($data['email']) || empty($data['student_code'])) {
            return ['error' => 'Thiếu thông tin bắt buộc (họ tên, email, mã HV)'];
        }
        // Check duplicate email
        $chk = $this->db->prepare("SELECT id FROM users WHERE email=:email");
        $chk->execute(['email' => $data['email']]);
        if ($chk->fetch()) return ['error' => 'Email đã tồn tại'];

        // Check duplicate student_code
        $chk2 = $this->db->prepare("SELECT id FROM students WHERE student_code=:code");
        $chk2->execute(['code' => $data['student_code']]);
        if ($chk2->fetch()) return ['error' => 'Mã học viên đã tồn tại'];

        $this->db->beginTransaction();
        try {
            $password = password_hash($data['password'] ?? 'hocvien123', PASSWORD_BCRYPT);
            $stmt = $this->db->prepare("
                INSERT INTO users (full_name, email, password_hash, phone, status)
                VALUES (:full_name, :email, :pass, :phone, 'ACTIVE')
            ");
            $stmt->execute([
                'full_name' => $data['full_name'],
                'email'     => $data['email'],
                'pass'      => $password,
                'phone'     => $data['phone'] ?? null,
            ]);
            $userId = $this->db->lastInsertId();

            $stmt2 = $this->db->prepare("
                INSERT INTO students (user_id, student_code, date_of_birth, parent_phone, status)
                VALUES (:uid, :code, :dob, :pp, :status)
            ");
            $stmt2->execute([
                'uid'    => $userId,
                'code'   => $data['student_code'],
                'dob'    => $data['date_of_birth'] ?: null,
                'pp'     => $data['parent_phone'] ?? null,
                'status' => $data['status'] ?? 'ACTIVE',
            ]);

            // Assign student role (role_id = 4 for student, adjust if different)
            $roleStmt = $this->db->prepare("SELECT id FROM roles WHERE role_name='student' LIMIT 1");
            $roleStmt->execute();
            $role = $roleStmt->fetch();
            if ($role) {
                $this->db->prepare("INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)")
                    ->execute(['uid' => $userId, 'rid' => $role['id']]);
            }

            $this->db->commit();
            return ['success' => true, 'student_id' => $this->db->lastInsertId()];
        } catch (\PDOException $e) {
            $this->db->rollBack();
            return ['error' => 'Lỗi tạo học viên: ' . $e->getMessage()];
        }
    }

    public function updateStudent($id, $data) {
        $stmt = $this->db->prepare("SELECT s.id, s.user_id FROM students s WHERE s.id=:id");
        $stmt->execute(['id' => $id]);
        $s = $stmt->fetch();
        if (!$s) return ['error' => 'Không tìm thấy học viên'];

        try {
            $this->db->prepare("
                UPDATE users SET full_name=:full_name, phone=:phone WHERE id=:uid
            ")->execute(['full_name' => $data['full_name'], 'phone' => $data['phone'] ?? null, 'uid' => $s['user_id']]);

            $this->db->prepare("
                UPDATE students SET date_of_birth=:dob, parent_phone=:pp, status=:status WHERE id=:id
            ")->execute([
                'dob'    => $data['date_of_birth'] ?: null,
                'pp'     => $data['parent_phone'] ?? null,
                'status' => $data['status'] ?? 'ACTIVE',
                'id'     => $id,
            ]);
            return ['success' => true];
        } catch (\PDOException $e) {
            return ['error' => 'Lỗi cập nhật: ' . $e->getMessage()];
        }
    }

    public function deleteStudent($id) {
        $stmt = $this->db->prepare("SELECT id, user_id FROM students WHERE id=:id");
        $stmt->execute(['id' => $id]);
        $student = $stmt->fetch();
        if (!$student) return ['error' => 'Không tìm thấy học viên'];

        try {
            $this->db->beginTransaction();
            // Xóa điểm danh
            $this->db->prepare("DELETE FROM attendance WHERE student_id=:id")->execute(['id' => $id]);
            // Xóa học phí
            $this->db->prepare("DELETE FROM tuition_payments WHERE student_id=:id")->execute(['id' => $id]);
            // Xóa đăng ký lớp
            $this->db->prepare("DELETE FROM enrollments WHERE student_id=:id")->execute(['id' => $id]);
            // Xóa học viên (cascade xóa user)
            $this->db->prepare("DELETE FROM students WHERE id=:id")->execute(['id' => $id]);
            $this->db->commit();
            return ['success' => true];
        } catch (\PDOException $e) {
            $this->db->rollBack();
            return ['error' => 'Không thể xóa: ' . $e->getMessage()];
        }
    }

    public function deleteTuition($id) {
        $stmt = $this->db->prepare("SELECT id FROM tuition_payments WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Không tìm thấy bản ghi học phí'];

        try {
            $this->db->prepare("DELETE FROM tuition_payments WHERE id=:id")->execute(['id' => $id]);
            return ['success' => true];
        } catch (\PDOException $e) {
            return ['error' => 'Không thể xóa: ' . $e->getMessage()];
        }
    }

    public function getAllClassrooms() {
        $stmt = $this->db->query("SELECT * FROM classrooms WHERE status = 'ACTIVE' ORDER BY room_name");
        return $stmt->fetchAll();
    }

    public function getAllSemesters() {
        $stmt = $this->db->query("SELECT * FROM semesters ORDER BY start_date DESC");
        return $stmt->fetchAll();
    }

    public function getAllCourses($page = 1, $limit = 10) {
        $offset = ($page - 1) * $limit;
        $stmt = $this->db->prepare("SELECT * FROM courses ORDER BY id DESC LIMIT :limit OFFSET :offset");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function findCourseByCode($courseCode) {
        $stmt = $this->db->prepare("SELECT * FROM courses WHERE course_code = :course_code");
        $stmt->execute(['course_code' => $courseCode]);
        return $stmt->fetch();
    }

    public function createCourse($data) {
        if (empty($data['course_code']) || empty($data['course_name']) || empty($data['duration_weeks']) || empty($data['tuition_fee'])) {
            return ['error' => 'Missing required fields'];
        }

        if ($this->findCourseByCode($data['course_code'])) {
            return ['error' => 'Course code already exists'];
        }

        $stmt = $this->db->prepare("
            INSERT INTO courses (course_code, course_name, description, duration_weeks, tuition_fee, status) 
            VALUES (:course_code, :course_name, :description, :duration_weeks, :tuition_fee, :status)
        ");

        $success = $stmt->execute([
            'course_code' => $data['course_code'],
            'course_name' => $data['course_name'],
            'description' => $data['description'] ?? '',
            'duration_weeks' => $data['duration_weeks'],
            'tuition_fee' => $data['tuition_fee'],
            'status' => $data['status'] ?? 'ACTIVE'
        ]);

        if ($success) return ['success' => true, 'id' => $this->db->lastInsertId()];
        return ['error' => 'Failed to create course'];
    }

    public function updateCourse($id, $data) {
        $stmt = $this->db->prepare("SELECT id FROM courses WHERE id = :id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Course not found'];

        $stmt = $this->db->prepare("
            UPDATE courses SET course_name=:course_name, description=:description,
            duration_weeks=:duration_weeks, tuition_fee=:tuition_fee, status=:status
            WHERE id=:id
        ");
        $ok = $stmt->execute([
            'course_name'    => $data['course_name'],
            'description'    => $data['description'] ?? '',
            'duration_weeks' => $data['duration_weeks'],
            'tuition_fee'    => $data['tuition_fee'],
            'status'         => $data['status'] ?? 'ACTIVE',
            'id'             => $id,
        ]);
        return $ok ? ['success' => true] : ['error' => 'Failed to update course'];
    }

    public function deleteCourse($id) {
        $stmt = $this->db->prepare("SELECT id FROM courses WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Không tìm thấy khóa học'];

        $chk = $this->db->prepare("SELECT COUNT(*) FROM classes WHERE course_id=:id");
        $chk->execute(['id' => $id]);
        if ($chk->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: khóa học đang có lớp học liên kết. Hãy xóa các lớp trước.'];

        try {
            $ok = $this->db->prepare("DELETE FROM courses WHERE id=:id")->execute(['id' => $id]);
            return $ok ? ['success' => true] : ['error' => 'Xóa thất bại'];
        } catch (\PDOException $e) {
            return ['error' => 'Không thể xóa do ràng buộc dữ liệu'];
        }
    }

    // ==========================================
    // --- CLASS LOGIC --------------------------
    // ==========================================
    public function getAllClasses($page = 1, $limit = 10) {
        $offset = ($page - 1) * $limit;
        $stmt = $this->db->prepare("
            SELECT c.*, cr.course_name, cr.duration_weeks, t.teacher_code, rm.room_name 
            FROM classes c
            LEFT JOIN courses cr ON c.course_id = cr.id
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN classrooms rm ON c.classroom_id = rm.id
            ORDER BY c.id DESC 
            LIMIT :limit OFFSET :offset
        ");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function findClassByCode($classCode) {
        $stmt = $this->db->prepare("SELECT * FROM classes WHERE class_code = :class_code");
        $stmt->execute(['class_code' => $classCode]);
        return $stmt->fetch();
    }

    public function createClass($data) {
        if (empty($data['class_code']) || empty($data['course_id']) || empty($data['max_students']) || empty($data['start_date']) || empty($data['end_date'])) {
            return ['error' => 'Missing required fields'];
        }

        if ($this->findClassByCode($data['class_code'])) {
            return ['error' => 'Class code already exists'];
        }

        $stmt = $this->db->prepare("
            INSERT INTO classes (class_code, course_id, teacher_id, classroom_id, semester_id, max_students, start_date, end_date, status) 
            VALUES (:class_code, :course_id, :teacher_id, :classroom_id, :semester_id, :max_students, :start_date, :end_date, :status)
        ");

        $success = $stmt->execute([
            'class_code' => $data['class_code'],
            'course_id' => $data['course_id'],
            'teacher_id' => $data['teacher_id'] ?? null,
            'classroom_id' => $data['classroom_id'] ?? null,
            'semester_id' => $data['semester_id'] ?? null,
            'max_students' => $data['max_students'],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'status' => $data['status'] ?? 'UPCOMING'
        ]);

        if ($success) return ['success' => true, 'id' => $this->db->lastInsertId()];
        return ['error' => 'Failed to create class'];
    }

    public function updateClass($id, $data) {
        $stmt = $this->db->prepare("SELECT id FROM classes WHERE id = :id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Class not found'];

        $stmt = $this->db->prepare("
            UPDATE classes SET teacher_id=:teacher_id, classroom_id=:classroom_id,
            max_students=:max_students, start_date=:start_date, end_date=:end_date, status=:status
            WHERE id=:id
        ");
        $ok = $stmt->execute([
            'teacher_id'   => $data['teacher_id']   ?: null,
            'classroom_id' => $data['classroom_id']  ?: null,
            'max_students' => $data['max_students'],
            'start_date'   => $data['start_date'],
            'end_date'     => $data['end_date'],
            'status'       => $data['status'] ?? 'UPCOMING',
            'id'           => $id,
        ]);
        return $ok ? ['success' => true] : ['error' => 'Failed to update class'];
    }

    public function deleteClass($id) {
        $stmt = $this->db->prepare("SELECT id FROM classes WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Không tìm thấy lớp học'];

        $chk = $this->db->prepare("SELECT COUNT(*) FROM enrollments WHERE class_id=:id");
        $chk->execute(['id' => $id]);
        if ($chk->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: lớp học đang có học viên đăng ký. Hãy xóa các đăng ký trước.'];

        $chk2 = $this->db->prepare("SELECT COUNT(*) FROM schedules WHERE class_id=:id");
        $chk2->execute(['id' => $id]);
        if ($chk2->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: lớp học đang có lịch học. Hãy xóa lịch học trước.'];

        $chk3 = $this->db->prepare("SELECT COUNT(*) FROM teacher_assignments WHERE class_id=:id");
        $chk3->execute(['id' => $id]);
        if ($chk3->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: lớp học có phân công giáo viên. Hãy xóa các phân công trước.'];

        try {
            $ok = $this->db->prepare("DELETE FROM classes WHERE id=:id")->execute(['id' => $id]);
            return $ok ? ['success' => true] : ['error' => 'Xóa thất bại'];
        } catch (\PDOException $e) {
            return ['error' => 'Không thể xóa do ràng buộc dữ liệu'];
        }
    }

    // ==========================================
    // --- SCHEDULE LOGIC -----------------------
    // ==========================================
    public function getSchedulesByClass($classId) {
        $stmt = $this->db->prepare("
            SELECT s.*,
                   cl.class_code,
                   cl.start_date  AS class_start_date,
                   cl.end_date    AS class_end_date,
                   co.course_name,
                   co.duration_weeks AS num_sessions,
                   t.teacher_code,
                   u.full_name AS teacher_name
            FROM schedules s
            JOIN classes cl  ON s.class_id  = cl.id
            JOIN courses co  ON cl.course_id = co.id
            LEFT JOIN teachers t ON cl.teacher_id = t.id
            LEFT JOIN users    u ON t.user_id      = u.id
            WHERE s.class_id = :class_id
            ORDER BY s.day_of_week ASC, s.start_time ASC
        ");
        $stmt->execute(['class_id' => $classId]);
        return $stmt->fetchAll();
    }

    public function checkRoomConflict($classroomId, $semesterId, $dayOfWeek, $startTime, $endTime) {
        $sql = "
            SELECT s.*, c.class_code
            FROM schedules s
            JOIN classes c ON s.class_id = c.id
            WHERE c.classroom_id = :classroom_id 
              AND c.semester_id = :semester_id
              AND s.day_of_week = :day_of_week
              AND (
                  (s.start_time < :end_time AND s.end_time > :start_time)
              )
        ";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            'classroom_id' => $classroomId,
            'semester_id' => $semesterId,
            'day_of_week' => $dayOfWeek,
            'start_time' => $startTime,
            'end_time' => $endTime
        ]);
        return $stmt->fetchAll();
    }

    public function createSchedule($data) {
        if (empty($data['class_id']) || !isset($data['day_of_week']) || empty($data['start_time']) || empty($data['end_time'])) {
            return ['error' => 'Missing required fields'];
        }

        $stmtClass = $this->db->prepare("SELECT id FROM classes WHERE id = :class_id");
        $stmtClass->execute(['class_id' => $data['class_id']]);
        if (!$stmtClass->fetch()) return ['error' => 'Class does not exist'];

        // Skip if exact same slot already exists for this class (idempotent)
        $dup = $this->db->prepare("
            SELECT id FROM schedules
            WHERE class_id=:cid AND day_of_week=:dow AND start_time=:st AND end_time=:et
            LIMIT 1
        ");
        $dup->execute([
            'cid' => $data['class_id'],
            'dow' => $data['day_of_week'],
            'st'  => $data['start_time'],
            'et'  => $data['end_time'],
        ]);
        if ($existing = $dup->fetch()) {
            return ['success' => true, 'id' => $existing['id']];
        }

        $stmt = $this->db->prepare("
            INSERT INTO schedules (class_id, day_of_week, start_time, end_time, schedule_type) 
            VALUES (:class_id, :day_of_week, :start_time, :end_time, :schedule_type)
        ");

        $success = $stmt->execute([
            'class_id'      => $data['class_id'],
            'day_of_week'   => $data['day_of_week'],
            'start_time'    => $data['start_time'],
            'end_time'      => $data['end_time'],
            'schedule_type' => $data['schedule_type'] ?? 'REGULAR',
        ]);

        if ($success) return ['success' => true, 'id' => $this->db->lastInsertId()];
        return ['error' => 'Failed to create schedule'];
    }

    public function deleteSchedule($id) {
        $stmt = $this->db->prepare("SELECT id FROM schedules WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Schedule not found'];
        $ok = $this->db->prepare("DELETE FROM schedules WHERE id=:id")->execute(['id' => $id]);
        return $ok ? ['success' => true] : ['error' => 'Failed to delete schedule'];
    }

    // ==========================================
    // --- ENROLLMENT LOGIC ---------------------
    // ==========================================
    public function getAllEnrollments($classId = null) {
        // Simple reliable query: use enrollment.payment_status as source of truth
        // tuition_payment linked by student_id + earliest unpaid or most recent
        $sql = "
            SELECT e.*,
                   s.student_code, u.full_name,
                   c.class_code, co.course_name,
                   co.tuition_fee AS tuition_amount,
                   tp.id          AS tuition_id,
                   tp.payment_date,
                   tp.payment_method
            FROM enrollments e
            JOIN students s  ON e.student_id = s.id
            JOIN users u     ON s.user_id    = u.id
            JOIN classes c   ON e.class_id   = c.id
            JOIN courses co  ON c.course_id  = co.id
            LEFT JOIN tuition_payments tp ON tp.student_id = e.student_id
                AND tp.id = (
                    SELECT tp2.id FROM tuition_payments tp2
                    WHERE tp2.student_id = e.student_id
                    ORDER BY tp2.id ASC
                    LIMIT 1
                )
        ";
        if ($classId) {
            $sql .= " WHERE e.class_id = :class_id ORDER BY e.id ASC";
            $stmt = $this->db->prepare($sql);
            $stmt->execute(['class_id' => $classId]);
        } else {
            $sql .= " ORDER BY e.id ASC";
            $stmt = $this->db->prepare($sql);
            $stmt->execute();
        }
        return $stmt->fetchAll();
    }

    public function createEnrollment($data) {
        if (empty($data['student_id']) || empty($data['class_id'])) {
            return ['error' => 'Missing required fields'];
        }

        $studentId = $data['student_id'];
        $classId = $data['class_id'];

        $stmtStudent = $this->db->prepare("SELECT id FROM students WHERE id = :id");
        $stmtStudent->execute(['id' => $studentId]);
        if (!$stmtStudent->fetch()) return ['error' => 'Student not found'];

        $stmtClass = $this->db->prepare("
            SELECT c.max_students, c.course_id, co.tuition_fee,
                   (SELECT COUNT(*) FROM enrollments WHERE class_id = :cid AND status = 'ACTIVE') as current_enrolled
            FROM classes c
            JOIN courses co ON c.course_id = co.id
            WHERE c.id = :id
        ");
        $stmtClass->execute(['cid' => $classId, 'id' => $classId]);
        $classData = $stmtClass->fetch();

        if (!$classData) return ['error' => 'Class not found'];

        if ($classData['current_enrolled'] >= $classData['max_students']) {
            return ['error' => 'Class is already full'];
        }

        $stmtExist = $this->db->prepare("SELECT id FROM enrollments WHERE student_id = :sid AND class_id = :cid");
        $stmtExist->execute(['sid' => $studentId, 'cid' => $classId]);
        if ($stmtExist->fetch()) return ['error' => 'Student already enrolled in this class'];

        try {
            $this->db->beginTransaction();

            $paymentStatus = in_array($data['payment_status'] ?? '', ['UNPAID','PAID','REFUNDED']) ? $data['payment_status'] : 'UNPAID';
            $enrollStatus  = in_array($data['status'] ?? '', ['ACTIVE','DROPPED','COMPLETED']) ? $data['status'] : 'ACTIVE';

            $stmtEnroll = $this->db->prepare("
                INSERT INTO enrollments (student_id, class_id, enrollment_date, payment_status, status) 
                VALUES (:sid, :cid, CURRENT_DATE, :ps, :st)
            ");
            $stmtEnroll->execute(['sid' => $studentId, 'cid' => $classId, 'ps' => $paymentStatus, 'st' => $enrollStatus]);

            $tuitionPayStatus = ($paymentStatus === 'PAID') ? 'COMPLETED' : 'UNPAID';
            $stmtTuition = $this->db->prepare("
                INSERT INTO tuition_payments (student_id, amount, payment_date, payment_status)
                VALUES (:sid, :amount, CURRENT_DATE, :ps)
            ");
            $stmtTuition->execute([
                'sid'    => $studentId,
                'amount' => $classData['tuition_fee'],
                'ps'     => $tuitionPayStatus,
            ]);

            $this->db->commit();
            return ['success' => true];
        } catch (\Exception $e) {
            $this->db->rollBack();
            return ['error' => 'Database error: ' . $e->getMessage()];
        }
    }

    public function updateEnrollment($id, $data) {
        $stmt = $this->db->prepare("SELECT * FROM enrollments WHERE id = :id");
        $stmt->execute(['id' => $id]);
        $enroll = $stmt->fetch();
        if (!$enroll) return ['error' => 'Enrollment not found'];

        // Kiểm tra trùng nếu đổi student hoặc class
        if (!empty($data['student_id']) && !empty($data['class_id'])) {
            $chk = $this->db->prepare("SELECT id FROM enrollments WHERE student_id=:sid AND class_id=:cid AND id!=:id");
            $chk->execute(['sid' => $data['student_id'], 'cid' => $data['class_id'], 'id' => $id]);
            if ($chk->fetch()) return ['error' => 'Student already enrolled in this class'];
        }

        $newPayStatus = $data['payment_status'] ?? $enroll['payment_status'];
        $studentId    = $data['student_id'] ?? $enroll['student_id'];

        $stmt = $this->db->prepare("
            UPDATE enrollments
            SET student_id=COALESCE(:student_id, student_id),
                class_id=COALESCE(:class_id, class_id),
                payment_status=:payment_status,
                status=:status
            WHERE id=:id
        ");
        $ok = $stmt->execute([
            'student_id'     => $data['student_id']  ?? null,
            'class_id'       => $data['class_id']    ?? null,
            'payment_status' => $newPayStatus,
            'status'         => $data['status']      ?? 'ACTIVE',
            'id'             => $id,
        ]);
        if (!$ok) return ['error' => 'Failed to update enrollment'];

        // Sync tuition_payments cho đúng bản ghi của lớp này
        $tuitionStatus = match($newPayStatus) {
            'PAID'     => 'COMPLETED',
            'REFUNDED' => 'REFUNDED',
            default    => 'UNPAID',
        };

        // Lấy tuition_fee của lớp học trong enrollment này
        $feeStmt = $this->db->prepare("
            SELECT c.tuition_fee
            FROM enrollments e
            JOIN classes cl ON e.class_id = cl.id
            JOIN courses c  ON cl.course_id = c.id
            WHERE e.id = :eid
        ");
        $feeStmt->execute(['eid' => $id]);
        $tuitionFee = ($feeStmt->fetch(PDO::FETCH_ASSOC) ?: [])['tuition_fee'] ?? null;

        if ($tuitionFee !== null) {
            // Tìm bản ghi tuition_payment khớp student + amount
            $existStmt = $this->db->prepare("
                SELECT id FROM tuition_payments
                WHERE student_id=:sid AND amount=:amount
                ORDER BY id ASC LIMIT 1
            ");
            $existStmt->execute(['sid' => $studentId, 'amount' => $tuitionFee]);
            $existPay = $existStmt->fetch(PDO::FETCH_ASSOC);

            $payMethod = $data['payment_method'] ?? null;
            if ($existPay) {
                $this->db->prepare("
                    UPDATE tuition_payments
                    SET payment_status=:ts,
                        payment_method=COALESCE(:method, payment_method),
                        payment_date = CASE WHEN :ts2='COMPLETED' AND payment_date IS NULL THEN CURDATE() ELSE payment_date END
                    WHERE id=:pid
                ")->execute(['ts' => $tuitionStatus, 'ts2' => $tuitionStatus, 'method' => $payMethod, 'pid' => $existPay['id']]);
            } elseif ($tuitionStatus === 'COMPLETED') {
                // Chưa có bản ghi — tạo mới
                $this->db->prepare("
                    INSERT INTO tuition_payments (student_id, amount, payment_date, payment_method, payment_status)
                    VALUES (:sid, :amount, CURDATE(), :method, 'COMPLETED')
                ")->execute(['sid' => $studentId, 'amount' => $tuitionFee, 'method' => $payMethod ?? 'CASH']);
            }
        }

        return ['success' => true];
    }

    public function deleteEnrollment($id) {
        $stmt = $this->db->prepare("SELECT id FROM enrollments WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Enrollment not found'];
        $ok = $this->db->prepare("DELETE FROM enrollments WHERE id=:id")->execute(['id' => $id]);
        return $ok ? ['success' => true] : ['error' => 'Failed to delete enrollment'];
    }

    // ==========================================
    // --- ATTENDANCE LOGIC ---------------------
    // ==========================================
    public function getAttendanceByClassAndDate($classId, $date) {
        $stmt = $this->db->prepare("
            SELECT a.*, s.student_code, u.full_name
            FROM attendance a
            JOIN students s ON a.student_id = s.id
            JOIN users u ON s.user_id = u.id
            WHERE a.class_id = :class_id AND a.attendance_date = :date
        ");
        $stmt->execute(['class_id' => $classId, 'date' => $date]);
        return $stmt->fetchAll();
    }

    public function markAttendance($data) {
        if (empty($data['class_id']) || empty($data['student_id']) || empty($data['attendance_date']) || empty($data['attendance_status'])) {
            return ['error' => 'Missing required fields'];
        }

        $classId = $data['class_id'];
        $studentId = $data['student_id'];
        $date = $data['attendance_date'];
        $status = $data['attendance_status'];
        $note = $data['note'] ?? '';

        $stmtEnroll = $this->db->prepare("SELECT id FROM enrollments WHERE class_id = :cid AND student_id = :sid AND status = 'ACTIVE'");
        $stmtEnroll->execute(['cid' => $classId, 'sid' => $studentId]);
        if (!$stmtEnroll->fetch()) return ['error' => 'Student is not enrolled in this class'];

        $stmtExist = $this->db->prepare("SELECT id FROM attendance WHERE class_id = :cid AND student_id = :sid AND attendance_date = :date");
        $stmtExist->execute(['cid' => $classId, 'sid' => $studentId, 'date' => $date]);
        $exist = $stmtExist->fetch();

        if ($exist) {
            $stmtUpdate = $this->db->prepare("
                UPDATE attendance 
                SET attendance_status = :status, note = :note 
                WHERE id = :id
            ");
            $success = $stmtUpdate->execute(['status' => $status, 'note' => $note, 'id' => $exist['id']]);
        } else {
            $stmtInsert = $this->db->prepare("
                INSERT INTO attendance (class_id, student_id, attendance_date, attendance_status, note) 
                VALUES (:cid, :sid, :date, :status, :note)
            ");
            $success = $stmtInsert->execute(['cid' => $classId, 'sid' => $studentId, 'date' => $date, 'status' => $status, 'note' => $note]);
        }

        if ($success) return ['success' => true];
        return ['error' => 'Failed to mark attendance'];
    }

    public function deleteAttendance($id) {
        $stmt = $this->db->prepare("SELECT id FROM attendance WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Attendance record not found'];
        $ok = $this->db->prepare("DELETE FROM attendance WHERE id=:id")->execute(['id' => $id]);
        return $ok ? ['success' => true] : ['error' => 'Failed to delete attendance'];
    }

    // ==========================================
    // --- TUITION LOGIC ------------------------
    // ==========================================
    public function getAllTuitions($studentId = null) {
        $sql = "SELECT tp.*, s.student_code, u.full_name 
                FROM tuition_payments tp
                JOIN students s ON tp.student_id = s.id
                JOIN users u ON s.user_id = u.id";
        if ($studentId) {
            $sql .= " WHERE tp.student_id = :sid";
            $stmt = $this->db->prepare($sql);
            $stmt->execute(['sid' => $studentId]);
        } else {
            $sql .= " ORDER BY tp.id DESC";
            $stmt = $this->db->prepare($sql);
            $stmt->execute();
        }
        return $stmt->fetchAll();
    }

    public function payTuition($paymentId, $method) {
        $stmt = $this->db->prepare("SELECT id, payment_status FROM tuition_payments WHERE id = :id");
        $stmt->execute(['id' => $paymentId]);
        $payment = $stmt->fetch();

        if (!$payment) return ['error' => 'Tuition payment not found'];
        if ($payment['payment_status'] === 'COMPLETED') return ['error' => 'Tuition is already paid'];

        $stmtUpdate = $this->db->prepare("
            UPDATE tuition_payments 
            SET payment_status = 'COMPLETED', payment_method = :method, payment_date = CURRENT_DATE
            WHERE id = :id
        ");
        $success = $stmtUpdate->execute(['method' => $method, 'id' => $paymentId]);

        if ($success) return ['success' => true];
        return ['error' => 'Failed to process payment'];
    }

    // ==========================================
    // --- REPORTING & ANALYTICS LOGIC ----------
    // ==========================================
    public function getRevenueByMonth() {
        $stmt = $this->db->prepare("
            SELECT DATE_FORMAT(payment_date, '%Y-%m') as month, SUM(amount) as total_revenue
            FROM tuition_payments
            WHERE payment_status = 'COMPLETED'
            GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
            ORDER BY month DESC
        ");
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function getStudentCount() {
        $stmt = $this->db->prepare("
            SELECT status, COUNT(*) as count 
            FROM students 
            GROUP BY status
        ");
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function getClassFillRate() {
        $stmt = $this->db->prepare("
            SELECT c.class_code, c.max_students, 
                   (SELECT COUNT(*) FROM enrollments WHERE class_id = c.id AND status = 'ACTIVE') as current_students
            FROM classes c
            WHERE c.status != 'COMPLETED'
        ");
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
