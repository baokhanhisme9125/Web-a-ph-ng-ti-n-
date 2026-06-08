# Education Center Class Planning & Teacher Assignment System
---
## 1. Mục tiêu hệ thống

Xây dựng hệ thống quản lí trung tâm đào tạo production-ready.

Hệ thống phải hỗ trợ:

- quản lí khóa học
- quản lí lớp học
- quản lí giáo viên
- quản lí học viên
- quản lí lịch học
- quản lí phòng học
- quản lí kế hoạch mở lớp
- phân công giáo viên
- quản lí ca học
- quản lí đăng kí học
- quản lí học phí
- quản lí điểm danh
- quản lí lịch dạy
- quản lí xung đột lịch
- quản lí quyền truy cập RBAC
- thống kê và báo cáo

Hệ thống phải:

- dễ mở rộng
- dễ maintain
- dễ debug
- hỗ trợ scale lớn
- chuẩn enterprise architecture
- hỗ trợ realtime scheduling validation

---

## 2. Kiến trúc tổng thể

```txt
Admin Portal
    ↓
REST API Gateway
    ↓
Application Services
    ├─ Authentication Service
    ├─ Course Management Service
    ├─ Class Planning Service
    ├─ Teacher Assignment Service
    ├─ Student Enrollment Service
    ├─ Scheduling Service
    ├─ Attendance Service
    ├─ Tuition Service
    └─ Reporting Service
    ↓
Database Layer
    ├─ PostgreSQL
    ├─ Redis Cache
    └─ File Storage
## 3. Công nghệ bắt buộc

Stack:

Java Spring Boot hoặc ASP.NET Core hoặc Node.js NestJS
PostgreSQL
Redis
JWT Authentication
Docker
Swagger/OpenAPI
Prisma hoặc Entity Framework hoặc Hibernate
ReactJS/VueJS frontend
TailwindCSS

Hệ thống phải:

phân tầng rõ ràng
repository pattern
service layer
DTO validation
RBAC middleware
transaction handling
audit logging
##4. Database Schema

Hệ thống phải thiết kế tối thiểu 12 bảng.

Danh sách bảng bắt buộc
1. users
id
full_name
email
password_hash
phone
status
created_at
updated_at
2. roles
id
role_name
description
3. user_roles
user_id
role_id
4. teachers
id
user_id
teacher_code
specialization
hire_date
status
5. students
id
user_id
student_code
date_of_birth
parent_phone
status
6. courses
id
course_code
course_name
description
duration_weeks
tuition_fee
status
7. classrooms
id
room_name
capacity
location
status
8. semesters
id
semester_name
start_date
end_date
status
9. class_plans
id
course_id
semester_id
planned_class_count
target_student_count
status
created_by
10. classes
id
class_code
course_id
teacher_id
classroom_id
semester_id
max_students
start_date
end_date
status
11. schedules
id
class_id
day_of_week
start_time
end_time
schedule_type
12. enrollments
id
student_id
class_id
enrollment_date
payment_status
status
13. attendance
id
class_id
student_id
attendance_date
attendance_status
note
14. teacher_assignments
id
teacher_id
class_id
assigned_by
assigned_at
assignment_status
15. payrolls
id
teacher_id
month
teaching_hours
salary_amount
payment_status
16. tuition_payments
id
student_id
amount
payment_date
payment_method
payment_status
17. notifications
id
title
content
receiver_id
is_read
created_at
18. audit_logs
id
user_id
action
entity_name
entity_id
created_at
##5. Quy tắc business logic
5.1 Teacher assignment

Hệ thống phải kiểm tra:

giáo viên có bị trùng lịch không
giáo viên có đúng chuyên môn không
giáo viên có vượt số giờ dạy tối đa không

Ví dụ:

Teacher A:
- Đã có lớp thứ 2 từ 18:00–20:00

Không cho assign thêm lớp:
- thứ 2 từ 19:00–21:00
##6. Scheduling engine

Scheduling service phải hỗ trợ:

detect conflict
validate classroom capacity
validate teacher availability
validate semester timeline
##7. RBAC

Roles:

SUPER_ADMIN
CENTER_MANAGER
ACADEMIC_STAFF
TEACHER
ACCOUNTANT
STUDENT

Permission examples:

CENTER_MANAGER:
- create class
- assign teacher
- approve schedules

TEACHER:
- view teaching schedule
- mark attendance

ACCOUNTANT:
- manage tuition
- payroll management
##8. API Requirements

RESTful APIs:

POST   /auth/login
POST   /courses
GET    /courses
POST   /classes
POST   /teacher-assignments
GET    /teachers/{id}/schedule
POST   /enrollments
POST   /attendance
GET    /reports/revenue

Tất cả APIs phải:

validate DTO
return standard response format
support pagination
support filtering
support sorting
##9. Reporting & Analytics

Hệ thống phải hỗ trợ:

doanh thu theo tháng
số lượng học viên
tỉ lệ lấp đầy lớp học
số giờ dạy giáo viên
thống kê điểm danh
lớp học hoạt động tốt nhất
10. Notification System

Notification phải hỗ trợ:

email
in-app notification

Events:

- class opened
- teacher assigned
- tuition overdue
- class cancelled
11. Kiến trúc thư mục
src/
  controllers/
  services/
  repositories/
  entities/
  dto/
  middlewares/
  guards/
  validators/
  schedulers/
  utils/
  configs/
##12. Service boundaries
auth_service
course_service
class_service
teacher_service
schedule_service
attendance_service
tuition_service
report_service
notification_service
##13. Security Requirements

Hệ thống phải:

hash password bằng bcrypt
JWT authentication
refresh token
RBAC authorization
rate limiting
audit logging
SQL injection protection
XSS protection
##14. Definition of done

System đạt khi:

login hoạt động
CRUD đầy đủ
teacher assignment hoạt động
detect conflict lịch học
enrollment hoạt động
attendance hoạt động
tuition management hoạt động
reporting hoạt động
RBAC hoạt động
audit logs hoạt động
##15. Implementation roadmap

Phase 1

authentication
RBAC
database schema

Phase 2

course management
class management
teacher management

Phase 3

scheduling engine
teacher assignment
conflict detection

Phase 4

attendance
tuition
notifications

Phase 5

analytics
reports
system optimization
##16. Quy tắc cuối cùng

Luôn đảm bảo:

clean architecture
enterprise standard
scalable design
modular services
strong validation
transaction safety
high maintainability
