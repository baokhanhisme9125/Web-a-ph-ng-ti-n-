<?php
namespace App\Models;

use Core\Database;
use PDO;

class assigning {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // Lấy danh sách phân công — có thể lọc theo class_id và/hoặc student_id
    public function getAllAssignments($classId = null, $studentId = null) {
        $sql = "
            SELECT ta.*,
                   t.teacher_code, u.full_name AS teacher_name,
                   c.class_code, co.course_name, co.course_code,
                   s.student_code, su.full_name AS student_name
            FROM teacher_assignments ta
            JOIN teachers t  ON ta.teacher_id  = t.id
            JOIN users    u  ON t.user_id       = u.id
            JOIN classes  c  ON ta.class_id     = c.id
            JOIN courses  co ON c.course_id     = co.id
            LEFT JOIN students s  ON ta.student_id = s.id
            LEFT JOIN users   su  ON s.user_id     = su.id
        ";
        $wheres = [];
        $params = [];
        if ($classId)   { $wheres[] = 'ta.class_id = :class_id';     $params['class_id']   = $classId; }
        if ($studentId) { $wheres[] = 'ta.student_id = :student_id'; $params['student_id'] = $studentId; }
        if ($wheres) $sql .= ' WHERE ' . implode(' AND ', $wheres);
        $sql .= ' ORDER BY ta.id ASC';
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    // Phân công GV cho 1 học sinh cụ thể (mô hình 1:1)
    public function assignTeacher($data, $assignedByUserId) {
        if (empty($data['teacher_id']) || empty($data['class_id']) || empty($data['student_id'])) {
            return ['error' => 'Thiếu teacher_id, class_id hoặc student_id'];
        }

        $teacherId = (int)$data['teacher_id'];
        $classId   = (int)$data['class_id'];
        $studentId = (int)$data['student_id'];

        // Kiểm tra teacher, class, student tồn tại
        if (!$this->db->prepare("SELECT id FROM teachers WHERE id=:id")->execute(['id'=>$teacherId])
            || !$this->db->query("SELECT id FROM teachers WHERE id=$teacherId")->fetch())
            return ['error' => 'Giáo viên không tồn tại'];

        if (!$this->db->query("SELECT id FROM classes WHERE id=$classId")->fetch())
            return ['error' => 'Lớp không tồn tại'];

        if (!$this->db->query("SELECT id FROM students WHERE id=$studentId")->fetch())
            return ['error' => 'Học viên không tồn tại'];

        // Kiểm tra học sinh đã đăng ký lớp này chưa
        $enrolled = $this->db->prepare("SELECT id FROM enrollments WHERE student_id=:sid AND class_id=:cid");
        $enrolled->execute(['sid'=>$studentId, 'cid'=>$classId]);
        if (!$enrolled->fetch()) return ['error' => 'Học viên chưa đăng ký lớp này'];

        // Nếu đã có assignment cho cặp (student, class) này → xóa cũ để tạo mới
        $this->db->prepare("DELETE FROM teacher_assignments WHERE student_id=:sid AND class_id=:cid")
                 ->execute(['sid'=>$studentId, 'cid'=>$classId]);

        $stmt = $this->db->prepare("
            INSERT INTO teacher_assignments (teacher_id, class_id, student_id, assigned_by, assignment_status)
            VALUES (:teacher_id, :class_id, :student_id, :assigned_by, 'CONFIRMED')
        ");
        $ok = $stmt->execute([
            'teacher_id'  => $teacherId,
            'class_id'    => $classId,
            'student_id'  => $studentId,
            'assigned_by' => $assignedByUserId,
        ]);
        return $ok ? ['success' => true, 'id' => $this->db->lastInsertId()] : ['error' => 'Không thể phân công'];
    }

    // Cập nhật GV cho một assignment
    public function updateAssignment($id, $data) {
        $stmt = $this->db->prepare("SELECT id FROM teacher_assignments WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Assignment not found'];

        $fields = [];
        $params = ['id' => $id];
        if (!empty($data['teacher_id'])) { $fields[] = 'teacher_id=:teacher_id'; $params['teacher_id'] = $data['teacher_id']; }
        if (!empty($data['student_id'])) { $fields[] = 'student_id=:student_id'; $params['student_id'] = $data['student_id']; }
        if (!empty($data['assignment_status'])) { $fields[] = 'assignment_status=:assignment_status'; $params['assignment_status'] = $data['assignment_status']; }
        if (!$fields) return ['error' => 'No fields to update'];

        $ok = $this->db->prepare("UPDATE teacher_assignments SET " . implode(',', $fields) . " WHERE id=:id")->execute($params);
        return $ok ? ['success' => true] : ['error' => 'Failed to update'];
    }

    public function deleteAssignment($id) {
        $stmt = $this->db->prepare("SELECT id FROM teacher_assignments WHERE id=:id");
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) return ['error' => 'Assignment not found'];
        $ok = $this->db->prepare("DELETE FROM teacher_assignments WHERE id=:id")->execute(['id' => $id]);
        return $ok ? ['success' => true] : ['error' => 'Failed to delete assignment'];
    }
}
