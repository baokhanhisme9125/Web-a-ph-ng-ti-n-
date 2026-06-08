<?php
/**
 * Migration — EduCenter Database Schema + Seed
 */
try {
    $pdo = new PDO('mysql:host=localhost;port=3307;dbname=finaldemo_web;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    echo "=== EduCenter Migration ===\n\n";

    $tables = [];

    $tables[] = "CREATE TABLE IF NOT EXISTS users (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        full_name     VARCHAR(150) NOT NULL,
        email         VARCHAR(150) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        phone         VARCHAR(20),
        status        ENUM('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS roles (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        role_name   VARCHAR(60) UNIQUE NOT NULL,
        description TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS user_roles (
        user_id INT NOT NULL,
        role_id INT NOT NULL,
        PRIMARY KEY (user_id, role_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS teachers (
        id             INT AUTO_INCREMENT PRIMARY KEY,
        user_id        INT NOT NULL,
        teacher_code   VARCHAR(30) UNIQUE NOT NULL,
        specialization VARCHAR(200) NOT NULL,
        hire_date      DATE,
        teacher_type   ENUM('FULL_TIME','VISITING') DEFAULT 'FULL_TIME',
        standard_hours DECIMAL(5,1) DEFAULT 0,
        status         ENUM('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
        FOREIGN KEY (user_id) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS students (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        user_id       INT NOT NULL,
        student_code  VARCHAR(30) UNIQUE NOT NULL,
        date_of_birth DATE,
        parent_phone  VARCHAR(20),
        status        ENUM('ACTIVE','INACTIVE','GRADUATED') DEFAULT 'ACTIVE',
        FOREIGN KEY (user_id) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS courses (
        id             INT AUTO_INCREMENT PRIMARY KEY,
        course_code    VARCHAR(30) UNIQUE NOT NULL,
        course_name    VARCHAR(200) NOT NULL,
        description    TEXT,
        duration_weeks INT NOT NULL,
        tuition_fee    DECIMAL(12,2) NOT NULL,
        status         ENUM('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS classrooms (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        room_name  VARCHAR(50) UNIQUE NOT NULL,
        capacity   INT NOT NULL,
        location   VARCHAR(200),
        status     ENUM('ACTIVE','INACTIVE') DEFAULT 'ACTIVE'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS semesters (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        semester_name VARCHAR(100) NOT NULL,
        start_date    DATE NOT NULL,
        end_date      DATE NOT NULL,
        status        ENUM('UPCOMING','ONGOING','COMPLETED') DEFAULT 'UPCOMING'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS class_plans (
        id                   INT AUTO_INCREMENT PRIMARY KEY,
        course_id            INT NOT NULL,
        semester_id          INT NOT NULL,
        planned_class_count  INT DEFAULT 1,
        target_student_count INT DEFAULT 20,
        status               ENUM('DRAFT','APPROVED','CANCELLED') DEFAULT 'DRAFT',
        created_by           INT,
        FOREIGN KEY (course_id)  REFERENCES courses(id),
        FOREIGN KEY (semester_id) REFERENCES semesters(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS classes (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        class_code   VARCHAR(40) UNIQUE NOT NULL,
        course_id    INT NOT NULL,
        teacher_id   INT,
        classroom_id INT,
        semester_id  INT,
        max_students INT NOT NULL DEFAULT 30,
        start_date   DATE NOT NULL,
        end_date     DATE NOT NULL,
        status       ENUM('UPCOMING','ONGOING','COMPLETED','CANCELLED') DEFAULT 'UPCOMING',
        created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (course_id)    REFERENCES courses(id),
        FOREIGN KEY (teacher_id)   REFERENCES teachers(id),
        FOREIGN KEY (classroom_id) REFERENCES classrooms(id),
        FOREIGN KEY (semester_id)  REFERENCES semesters(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS schedules (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        class_id      INT NOT NULL,
        day_of_week   TINYINT NOT NULL,
        start_time    TIME NOT NULL,
        end_time      TIME NOT NULL,
        schedule_type ENUM('REGULAR','EXTRA','MAKEUP') DEFAULT 'REGULAR',
        FOREIGN KEY (class_id) REFERENCES classes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS enrollments (
        id              INT AUTO_INCREMENT PRIMARY KEY,
        student_id      INT NOT NULL,
        class_id        INT NOT NULL,
        enrollment_date DATE NOT NULL,
        payment_status  ENUM('UNPAID','PAID','REFUNDED') DEFAULT 'UNPAID',
        status          ENUM('ACTIVE','DROPPED','COMPLETED') DEFAULT 'ACTIVE',
        UNIQUE KEY uq_enroll (student_id, class_id),
        FOREIGN KEY (student_id) REFERENCES students(id),
        FOREIGN KEY (class_id)   REFERENCES classes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS attendance (
        id                INT AUTO_INCREMENT PRIMARY KEY,
        class_id          INT NOT NULL,
        student_id        INT NOT NULL,
        attendance_date   DATE NOT NULL,
        attendance_status ENUM('PRESENT','ABSENT','LATE','EXCUSED') DEFAULT 'PRESENT',
        note              VARCHAR(300),
        FOREIGN KEY (class_id)   REFERENCES classes(id),
        FOREIGN KEY (student_id) REFERENCES students(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS teacher_assignments (
        id                INT AUTO_INCREMENT PRIMARY KEY,
        teacher_id        INT NOT NULL,
        class_id          INT NOT NULL,
        scenario_name     VARCHAR(60) DEFAULT 'FINAL',
        assigned_by       INT,
        assigned_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        assignment_status ENUM('PENDING','CONFIRMED','CANCELLED') DEFAULT 'CONFIRMED',
        FOREIGN KEY (teacher_id) REFERENCES teachers(id),
        FOREIGN KEY (class_id)   REFERENCES classes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS payrolls (
        id             INT AUTO_INCREMENT PRIMARY KEY,
        teacher_id     INT NOT NULL,
        month          VARCHAR(7) NOT NULL,
        teaching_hours DECIMAL(6,1) DEFAULT 0,
        salary_amount  DECIMAL(12,2) DEFAULT 0,
        payment_status ENUM('PENDING','PAID') DEFAULT 'PENDING',
        FOREIGN KEY (teacher_id) REFERENCES teachers(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS tuition_payments (
        id             INT AUTO_INCREMENT PRIMARY KEY,
        student_id     INT NOT NULL,
        amount         DECIMAL(12,2) NOT NULL,
        payment_date   DATE,
        payment_method VARCHAR(40),
        payment_status ENUM('UNPAID','COMPLETED','REFUNDED') DEFAULT 'UNPAID',
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS notifications (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        title       VARCHAR(200) NOT NULL,
        content     TEXT,
        receiver_id INT NOT NULL,
        is_read     TINYINT(1) DEFAULT 0,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (receiver_id) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $tables[] = "CREATE TABLE IF NOT EXISTS audit_logs (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        user_id     INT,
        action      VARCHAR(60),
        entity_name VARCHAR(60),
        entity_id   INT,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    foreach ($tables as $i => $sql) {
        $pdo->exec($sql);
        echo "  Table " . ($i + 1) . "/". count($tables) . " OK\n";
    }

    echo "\n=== Seeding dữ liệu mẫu ===\n";

    // Roles
    $pdo->exec("INSERT IGNORE INTO roles (role_name, description) VALUES
        ('SUPER_ADMIN',    'Quản trị viên cao nhất'),
        ('CENTER_MANAGER', 'Quản lý trung tâm'),
        ('ACADEMIC_STAFF', 'Nhân viên học vụ'),
        ('TEACHER',        'Giáo viên'),
        ('ACCOUNTANT',     'Kế toán'),
        ('STUDENT',        'Học viên')");
    echo "Roles: OK\n";

    // Users
    $users = [
        ['Nguyễn Quản Trị',   'admin@edu.vn',      'admin123',   '0901000001'],
        ['Trần Minh Tuấn',    'tuan.gv@edu.vn',    'teacher123', '0902000001'],
        ['Lê Thị Hoa',        'hoa.gv@edu.vn',     'teacher123', '0902000002'],
        ['Phạm Văn An',       'an.hv@edu.vn',      'student123', '0903000001'],
        ['Nguyễn Thị Bình',   'binh.hv@edu.vn',    'student123', '0903000002'],
        ['Hoàng Minh Cường',  'cuong.hv@edu.vn',   'student123', '0903000003'],
    ];
    $userIds = [];
    foreach ($users as $u) {
        $ph = password_hash($u[2], PASSWORD_BCRYPT);
        $s = $pdo->prepare("INSERT IGNORE INTO users (full_name, email, password_hash, phone, status) VALUES (?,?,?,?,'ACTIVE')");
        $s->execute([$u[0], $u[1], $ph, $u[3]]);
        $userIds[$u[1]] = $pdo->lastInsertId() ?: $pdo->query("SELECT id FROM users WHERE email='{$u[1]}'")->fetchColumn();
    }
    echo "Users: OK\n";

    // Assign roles
    $roleIds = [];
    $rRows = $pdo->query("SELECT id, role_name FROM roles")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rRows as $r) $roleIds[$r['role_name']] = $r['id'];

    $roleMap = [
        'admin@edu.vn'    => 'SUPER_ADMIN',
        'tuan.gv@edu.vn'  => 'TEACHER',
        'hoa.gv@edu.vn'   => 'TEACHER',
        'an.hv@edu.vn'    => 'STUDENT',
        'binh.hv@edu.vn'  => 'STUDENT',
        'cuong.hv@edu.vn' => 'STUDENT',
    ];
    foreach ($roleMap as $email => $roleName) {
        $uid = $userIds[$email];
        $rid = $roleIds[$roleName];
        $pdo->exec("INSERT IGNORE INTO user_roles (user_id, role_id) VALUES ($uid, $rid)");
    }
    echo "User roles: OK\n";

    // Teachers
    $pdo->exec("INSERT IGNORE INTO teachers (user_id, teacher_code, specialization, hire_date, teacher_type, standard_hours, status) VALUES
        ({$userIds['tuan.gv@edu.vn']}, 'GV001', 'Lập trình Web & JavaScript', '2023-01-15', 'FULL_TIME', 40, 'ACTIVE'),
        ({$userIds['hoa.gv@edu.vn']},  'GV002', 'Cơ sở dữ liệu & PHP Backend', '2023-03-01', 'FULL_TIME', 40, 'ACTIVE')");
    echo "Teachers: OK\n";

    // Students
    $pdo->exec("INSERT IGNORE INTO students (user_id, student_code, date_of_birth, status) VALUES
        ({$userIds['an.hv@edu.vn']},    'HV001', '2002-05-10', 'ACTIVE'),
        ({$userIds['binh.hv@edu.vn']},  'HV002', '2001-11-20', 'ACTIVE'),
        ({$userIds['cuong.hv@edu.vn']}, 'HV003', '2000-07-03', 'ACTIVE')");
    echo "Students: OK\n";

    // Classrooms
    $pdo->exec("INSERT IGNORE INTO classrooms (room_name, capacity, location, status) VALUES
        ('P101', 30, 'Tầng 1', 'ACTIVE'),
        ('P201', 25, 'Tầng 2', 'ACTIVE'),
        ('P301', 20, 'Tầng 3', 'ACTIVE')");
    echo "Classrooms: OK\n";

    // Semesters
    $pdo->exec("INSERT IGNORE INTO semesters (semester_name, start_date, end_date, status) VALUES
        ('Học kỳ 1 - 2026', '2026-01-01', '2026-06-30', 'ONGOING'),
        ('Học kỳ 2 - 2026', '2026-07-01', '2026-12-31', 'UPCOMING')");
    echo "Semesters: OK\n";

    // Courses
    $pdo->exec("INSERT IGNORE INTO courses (course_code, course_name, description, duration_weeks, tuition_fee, status) VALUES
        ('JS101',  'Lập trình JavaScript',    'Khóa học JS từ cơ bản đến nâng cao', 12, 3500000, 'ACTIVE'),
        ('PHP201', 'Lập trình PHP & MySQL',   'Backend development với PHP',         10, 3000000, 'ACTIVE'),
        ('DB301',  'Cơ sở dữ liệu nâng cao', 'SQL, tối ưu truy vấn, thiết kế DB',   8, 2500000, 'ACTIVE'),
        ('REACT401','ReactJS Frontend',       'Xây dựng SPA với React',             14, 4000000, 'ACTIVE')");
    echo "Courses: OK\n";

    // Classes
    $semId  = $pdo->query("SELECT id FROM semesters WHERE semester_name LIKE '%Kỳ 1%'")->fetchColumn();
    $rmId   = $pdo->query("SELECT id FROM classrooms WHERE room_name='P101'")->fetchColumn();
    $tvId1  = $pdo->query("SELECT id FROM teachers WHERE teacher_code='GV001'")->fetchColumn();
    $tvId2  = $pdo->query("SELECT id FROM teachers WHERE teacher_code='GV002'")->fetchColumn();
    $crsJs  = $pdo->query("SELECT id FROM courses WHERE course_code='JS101'")->fetchColumn();
    $crsPhp = $pdo->query("SELECT id FROM courses WHERE course_code='PHP201'")->fetchColumn();

    $pdo->exec("INSERT IGNORE INTO classes (class_code, course_id, teacher_id, classroom_id, semester_id, max_students, start_date, end_date, status) VALUES
        ('JS101-A',  $crsJs,  $tvId1, $rmId, $semId, 25, '2026-02-01', '2026-05-01', 'ONGOING'),
        ('PHP201-A', $crsPhp, $tvId2, $rmId, $semId, 20, '2026-02-15', '2026-05-15', 'ONGOING')");
    echo "Classes: OK\n";

    // Schedules
    $classJs = $pdo->query("SELECT id FROM classes WHERE class_code='JS101-A'")->fetchColumn();
    if ($classJs) {
        $pdo->exec("INSERT IGNORE INTO schedules (class_id, day_of_week, start_time, end_time, schedule_type) VALUES
            ($classJs, 2, '18:00:00', '20:00:00', 'REGULAR'),
            ($classJs, 4, '18:00:00', '20:00:00', 'REGULAR')");
    }
    echo "Schedules: OK\n";

    // Enrollments + Tuition
    $classJs  = $pdo->query("SELECT id FROM classes WHERE class_code='JS101-A'")->fetchColumn();
    $studIds  = $pdo->query("SELECT id FROM students ORDER BY id LIMIT 2")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($studIds as $sid) {
        $pdo->exec("INSERT IGNORE INTO enrollments (student_id, class_id, enrollment_date, payment_status, status) VALUES ($sid, $classJs, '2026-01-20', 'UNPAID', 'ACTIVE')");
        $pdo->exec("INSERT IGNORE INTO tuition_payments (student_id, amount, payment_date, payment_status) VALUES ($sid, 3500000, '2026-01-20', 'UNPAID')");
    }
    // Một tuition đã thanh toán
    $sid1 = $studIds[0];
    $pdo->exec("UPDATE tuition_payments SET payment_status='COMPLETED', payment_method='BANK_TRANSFER', payment_date='2026-01-22' WHERE student_id=$sid1 LIMIT 1");
    echo "Enrollments + Tuitions: OK\n";

    // Notifications
    $adminId = $userIds['admin@edu.vn'];
    $pdo->exec("INSERT IGNORE INTO notifications (title, content, receiver_id, is_read) VALUES
        ('Chào mừng đến EduCenter!', 'Hệ thống đã được khởi động thành công.', $adminId, 0),
        ('Lớp JS101-A đã mở', 'Lớp học JavaScript cơ bản đã bắt đầu nhận học viên.', $adminId, 0)");
    echo "Notifications: OK\n";

    echo "\n========================================\n";
    echo "Migration hoàn thành!\n";
    echo "----------------------------------------\n";
    echo "URL API:    http://localhost:8080/\n";
    echo "Login test: admin@edu.vn / admin123\n";
    echo "========================================\n";

} catch(Exception $e) {
    echo "LỖI: " . $e->getMessage() . "\n";
}
