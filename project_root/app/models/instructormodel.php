<?php
namespace App\Models;

use Core\Database;
use PDO;

class instructormodel {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // --- TEACHER LOGIC ---
    public function getAllTeachers($page = 1, $limit = 10) {
        $offset = ($page - 1) * $limit;
        $stmt = $this->db->prepare("
            SELECT t.*, u.full_name, u.email, u.phone 
            FROM teachers t
            JOIN users u ON t.user_id = u.id
            ORDER BY t.id DESC 
            LIMIT :limit OFFSET :offset
        ");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function findTeacherByCode($teacherCode) {
        $stmt = $this->db->prepare("SELECT * FROM teachers WHERE teacher_code = :teacher_code");
        $stmt->execute(['teacher_code' => $teacherCode]);
        return $stmt->fetch();
    }

    public function createTeacher($data) {
        if (empty($data['teacher_code']) || empty($data['specialization']) || empty($data['full_name']) || empty($data['email'])) {
            return ['error' => 'Thiếu thông tin bắt buộc (họ tên, email, mã GV, chuyên môn)'];
        }

        if ($this->findTeacherByCode($data['teacher_code']))
            return ['error' => 'Mã giáo viên đã tồn tại'];

        $chkEmail = $this->db->prepare("SELECT id FROM users WHERE email=:email");
        $chkEmail->execute(['email' => $data['email']]);
        if ($chkEmail->fetch()) return ['error' => 'Email đã tồn tại'];

        $this->db->beginTransaction();
        try {
            $password = password_hash($data['password'] ?? 'giaovien123', PASSWORD_BCRYPT);
            $userStmt = $this->db->prepare("
                INSERT INTO users (full_name, email, password_hash, phone, status)
                VALUES (:full_name, :email, :pass, :phone, 'ACTIVE')
            ");
            $userStmt->execute([
                'full_name' => $data['full_name'],
                'email'     => $data['email'],
                'pass'      => $password,
                'phone'     => $data['phone'] ?? null,
            ]);
            $userId = $this->db->lastInsertId();

            // Assign teacher role
            $roleStmt = $this->db->prepare("SELECT id FROM roles WHERE role_name='teacher' LIMIT 1");
            $roleStmt->execute();
            $role = $roleStmt->fetch();
            if ($role) {
                $this->db->prepare("INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)")
                    ->execute(['uid' => $userId, 'rid' => $role['id']]);
            }

            $teacherStmt = $this->db->prepare("
                INSERT INTO teachers (user_id, teacher_code, specialization, hire_date, status)
                VALUES (:user_id, :teacher_code, :specialization, :hire_date, :status)
            ");
            $teacherStmt->execute([
                'user_id'        => $userId,
                'teacher_code'   => $data['teacher_code'],
                'specialization' => $data['specialization'],
                'hire_date'      => $data['hire_date'] ?: date('Y-m-d'),
                'status'         => $data['status'] ?? 'ACTIVE',
            ]);

            $this->db->commit();
            return ['success' => true, 'id' => $this->db->lastInsertId()];
        } catch (\PDOException $e) {
            $this->db->rollBack();
            return ['error' => 'Lỗi tạo giáo viên: ' . $e->getMessage()];
        }
    }

    public function updateTeacher($id, $data) {
        $stmt = $this->db->prepare("SELECT id FROM teachers WHERE id = :id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Teacher not found'];

        $stmt = $this->db->prepare("
            UPDATE teachers SET specialization=:specialization, hire_date=:hire_date, status=:status WHERE id=:id
        ");
        $ok = $stmt->execute([
            'specialization' => $data['specialization'],
            'hire_date'      => $data['hire_date'] ?? null,
            'status'         => $data['status'] ?? 'ACTIVE',
            'id'             => $id,
        ]);
        return $ok ? ['success' => true] : ['error' => 'Failed to update teacher'];
    }

    public function deleteTeacher($id) {
        $stmt = $this->db->prepare("SELECT id FROM teachers WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Không tìm thấy giáo viên'];

        // Check if teacher is assigned to any class
        $stmt2 = $this->db->prepare("SELECT COUNT(*) FROM classes WHERE teacher_id=:id");
        $stmt2->execute(['id' => $id]);
        if ($stmt2->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: giáo viên đang được gán vào lớp học. Hãy gỡ khỏi tất cả các lớp trước.'];

        // Check if teacher has any assignments
        $stmt3 = $this->db->prepare("SELECT COUNT(*) FROM teacher_assignments WHERE teacher_id=:id");
        $stmt3->execute(['id' => $id]);
        if ($stmt3->fetchColumn() > 0)
            return ['error' => 'Không thể xóa: giáo viên còn phân công chưa xóa. Hãy xóa các phân công trước.'];

        try {
            $ok = $this->db->prepare("DELETE FROM teachers WHERE id=:id")->execute(['id' => $id]);
            return $ok ? ['success' => true] : ['error' => 'Xóa thất bại'];
        } catch (\PDOException $e) {
            return ['error' => 'Không thể xóa do ràng buộc dữ liệu: ' . $e->getMessage()];
        }
    }

    // --- NOTIFICATION LOGIC ---
    public function getMyNotifications($userId) {
        $stmt = $this->db->prepare("SELECT * FROM notifications WHERE receiver_id = :user_id ORDER BY created_at DESC LIMIT 50");
        $stmt->execute(['user_id' => $userId]);
        return $stmt->fetchAll();
    }

    public function createNotification($receiverId, $title, $content) {
        $stmt = $this->db->prepare("INSERT INTO notifications (title, content, receiver_id) VALUES (:title, :content, :receiver_id)");
        $result = $stmt->execute(['title' => $title, 'content' => $content, 'receiver_id' => $receiverId]);
        
        // --- THƯỞNG ĐIỂM: GỬI EMAIL THÔNG BÁO ---
        if ($result) {
            $userStmt = $this->db->prepare("SELECT email FROM users WHERE id = :id");
            $userStmt->execute(['id' => $receiverId]);
            $user = $userStmt->fetch();
            
            if ($user && !empty($user['email'])) {
                $to = $user['email'];
                $subject = "Thông báo mới: " . $title;
                $headers = "From: no-reply@educationcenter.com\r\n";
                $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
                
                // Giả lập gửi mail (Trong môi trường thật cần cấu hình SMTP Server trên server)
                @mail($to, $subject, $content, $headers);
            }
        }
        return $result;
    }

    public function markNotificationAsRead($notificationId, $userId) {
        $stmt = $this->db->prepare("UPDATE notifications SET is_read = TRUE WHERE id = :id AND receiver_id = :uid");
        return $stmt->execute(['id' => $notificationId, 'uid' => $userId]);
    }

    // --- REPORTING LOGIC ---
    public function getTeacherTeachingHours($month, $scenarioName = 'FINAL') {
        $stmt = $this->db->prepare("
            SELECT t.teacher_code, u.full_name, t.teacher_type, t.standard_hours,
                   COUNT(s.id) as total_sessions,
                   COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(s.end_time, s.start_time)) / 3600), 0) as actual_hours
            FROM teachers t
            JOIN users u ON t.user_id = u.id
            LEFT JOIN teacher_assignments ta ON ta.teacher_id = t.id AND ta.scenario_name = :scenario_name AND ta.assignment_status = 'CONFIRMED'
            LEFT JOIN classes c ON ta.class_id = c.id
            LEFT JOIN schedules s ON c.id = s.class_id
            GROUP BY t.id, u.full_name, t.teacher_code, t.teacher_type, t.standard_hours
        ");
        $stmt->execute(['scenario_name' => $scenarioName]);
        $results = $stmt->fetchAll();

        foreach ($results as &$row) {
            $actual = (float)$row['actual_hours'];
            $standard = (float)$row['standard_hours'];
            
            if ($row['teacher_type'] === 'VISITING') {
                $row['workload_status'] = 'N/A (Visiting)';
                $row['hours_diff'] = 0;
            } else {
                $diff = $actual - $standard;
                $row['hours_diff'] = $diff;
                if ($diff < 0) $row['workload_status'] = 'THIẾU CHUẨN';
                else if ($diff == 0) $row['workload_status'] = 'ĐẠT CHUẨN';
                else $row['workload_status'] = 'VƯỢT CHUẨN';
            }
        }
        return $results;
    }

    public function compareScenarios() {
        $stmt = $this->db->prepare("
            SELECT ta.scenario_name,
                   COUNT(DISTINCT ta.class_id) as total_assigned_classes,
                   COUNT(DISTINCT ta.teacher_id) as total_teachers_used,
                   SUM(CASE WHEN t.teacher_type = 'VISITING' THEN 1 ELSE 0 END) as visiting_teacher_assignments,
                   (SELECT COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(s.end_time, s.start_time)) / 3600), 0)
                    FROM teacher_assignments ta2 
                    JOIN teachers t2 ON ta2.teacher_id = t2.id
                    JOIN classes c2 ON ta2.class_id = c2.id
                    JOIN schedules s ON c2.id = s.class_id
                    WHERE ta2.scenario_name = ta.scenario_name AND t2.teacher_type = 'VISITING'
                   ) as total_visiting_hours
            FROM teacher_assignments ta
            JOIN teachers t ON ta.teacher_id = t.id
            GROUP BY ta.scenario_name
        ");
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
