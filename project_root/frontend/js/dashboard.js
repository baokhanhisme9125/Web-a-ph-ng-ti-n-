/* ============================================================
   EDUCENTER — dashboard.js  (i18n-ready)
   ============================================================ */

// ============================================================
// KHỞI ĐỘNG
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('token')) {
        window.location.href = 'index.html';
        return;
    }
    loadUserInfo();
    setupSidebar();
    setupNavigation();
    setupModal();
    setupButtonListeners();
    startClock();
    loadPage('dashboard');
});

function loadUserInfo() {
    try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user.full_name) {
            document.getElementById('user-name').textContent = user.full_name;
            const initials = user.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
            document.getElementById('user-avatar').textContent = initials;
        }
        const role = user.role || (Array.isArray(user.roles) ? user.roles[0] : user.roles) || '';
        if (role) document.getElementById('user-role').textContent = role;
    } catch (e) {}
}

// ============================================================
// SIDEBAR
// ============================================================
function setupSidebar() {
    const sidebar = document.getElementById('sidebar');
    document.getElementById('sidebar-toggle').addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        localStorage.setItem('sidebar_collapsed', sidebar.classList.contains('collapsed'));
    });
    document.getElementById('mobile-toggle').addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
    });
    if (localStorage.getItem('sidebar_collapsed') === 'true') {
        sidebar.classList.add('collapsed');
    }
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 900
            && !sidebar.contains(e.target)
            && e.target !== document.getElementById('mobile-toggle')) {
            sidebar.classList.remove('mobile-open');
        }
    });
    document.getElementById('btn-logout').addEventListener('click', handleLogout);
}

// ============================================================
// ĐIỀU HƯỚNG
// ============================================================
function setupNavigation() {
    document.querySelectorAll('.nav-item[data-page]').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo(item.dataset.page);
            document.getElementById('sidebar').classList.remove('mobile-open');
        });
    });
}

function navigateTo(page) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
    if (navEl) navEl.classList.add('active');

    document.getElementById('page-title').textContent = t('page_' + page) || page;

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    loadPage(page);
}

function loadPage(page) {
    const loaders = {
        dashboard:     loadDashboard,
        courses:       loadCourses,
        classes:       loadClasses,
        students:      loadStudents,
        teachers:      loadTeachers,
        schedules:     loadSchedulesPage,
        enrollments:   loadEnrollments,
        tuitions:      loadEnrollments,
        reports:       loadReports,
        notifications: loadNotifications,
    };
    if (loaders[page]) loaders[page]();
}

// ============================================================
// ĐỒNG HỒ
// ============================================================
function startClock() {
    function tick() {
        const now = new Date();
        const pad = n => String(n).padStart(2, '0');
        document.getElementById('time-display').textContent =
            `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    }
    tick();
    setInterval(tick, 1000);
}

// ============================================================
// TIỆN ÍCH
// ============================================================
function fmtCurrency(val) {
    if (val === null || val === undefined || val === '') return '—';
    return Number(val).toLocaleString('vi-VN') + ' ₫';
}

function fmtDate(str) {
    if (!str) return '—';
    return new Date(str).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'vi-VN');
}

function mkBadge(text, cls) {
    return `<span class="badge badge-${cls}">${text}</span>`;
}

function statusBadge(status) {
    const map = {
        ACTIVE:     mkBadge(t('status_active'),    'active'),
        INACTIVE:   mkBadge(t('status_inactive'),  'inactive'),
        UPCOMING:   mkBadge(t('status_upcoming'),  'upcoming'),
        ONGOING:    mkBadge(t('status_ongoing'),   'ongoing'),
        COMPLETED:  mkBadge(t('status_completed'), 'completed'),
        PAID:       mkBadge(t('status_paid'),      'paid'),
        UNPAID:     mkBadge(t('status_unpaid'),    'unpaid'),
        PENDING:    mkBadge(t('status_pending'),   'pending'),
        PRESENT:    mkBadge(t('status_present'),   'present'),
        ABSENT:     mkBadge(t('status_absent'),    'absent'),
        CONFIRMED:  mkBadge(t('status_confirmed'), 'active'),
        CANCELLED:  mkBadge(t('status_cancelled'), 'inactive'),
    };
    return map[status] || mkBadge(status || '—', 'inactive');
}

function dayName(n) {
    const keys = ['day_sun','day_mon','day_tue','day_wed','day_thu','day_fri','day_sat'];
    return t(keys[n] || 'day_sun');
}

function makeTable(cols, rows, emptyMsg) {
    emptyMsg = emptyMsg || t('empty');
    if (!rows || rows.length === 0) {
        return `<div class="empty-state"><div class="empty-icon">📭</div><p>${emptyMsg}</p></div>`;
    }
    const thead = cols.map(c => `<th>${c.label}</th>`).join('');
    const tbody = rows.map(row => {
        const tds = cols.map(c => {
            if (c.key === '_act') {
                // render trả về <td>...</td> nguyên bản, không bọc thêm
                return c.render(row);
            }
            return `<td>${c.render ? c.render(row) : (row[c.key] ?? '—')}</td>`;
        }).join('');
        return `<tr>${tds}</tr>`;
    }).join('');
    return `<div class="table-wrap"><table class="data-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function setHtml(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
}
function loading(id)  { setHtml(id, `<div class="loading-placeholder">${t('loading')}</div>`); }
function errState(id, msgKey) { setHtml(id, `<div class="empty-state"><div class="empty-icon">⚠️</div><p>${t(msgKey || 'error_load')}</p></div>`); }

// ============================================================
// MODAL
// ============================================================
let _modalCb = null;

function setupModal() {
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-overlay').addEventListener('click', e => {
        if (e.target === document.getElementById('modal-overlay')) closeModal();
    });
    document.getElementById('modal-submit').addEventListener('click', () => {
        if (_modalCb) _modalCb();
    });
}

function openModal(titleKey, bodyHTML, submitKey, callback, wide = false) {
    document.getElementById('modal-title').textContent = t(titleKey) || titleKey;
    document.getElementById('modal-body').innerHTML = bodyHTML;
    document.getElementById('modal-submit').textContent = t(submitKey) || submitKey || t('btn_modal_confirm');
    document.getElementById('modal-cancel').textContent = t('btn_modal_cancel');
    document.getElementById('modal-overlay').classList.add('open');
    const modal = document.getElementById('modal');
    if (wide) modal.classList.add('modal-wide');
    else modal.classList.remove('modal-wide');
    _modalCb = callback;
}

function closeModal() {
    document.getElementById('modal-overlay').classList.remove('open');
    document.getElementById('modal').classList.remove('modal-wide');
    _modalCb = null;
}

function field(labelKey, inputHTML) {
    return `<div class="form-field"><label>${t(labelKey) || labelKey}</label>${inputHTML}</div>`;
}

function val(id)  { return (document.getElementById(id)?.value || '').trim(); }
function ival(id) { return parseInt(document.getElementById(id)?.value) || null; }
function fval(id) { return parseFloat(document.getElementById(id)?.value) || null; }

function selectOpt(options) {
    return options.map(([v, k]) => `<option value="${v}">${t(k) || v}</option>`).join('');
}

// ============================================================
// BUTTON LISTENERS
// ============================================================
function setupButtonListeners() {
    on('btn-add-student',        () => openAddStudentModal());
    on('btn-add-enrollment',     () => openAddEnrollmentModal());
    on('btn-filter-enrollment',  () => loadEnrollments());
    on('btn-reset-enrollment',   () => {
        const p = document.getElementById('enroll-filter-pay');
        const s = document.getElementById('enroll-filter-status');
        if (p) p.value = '';
        if (s) s.value = '';
        loadEnrollments();
    });
    on('btn-load-schedule',      () => loadSchedules());
    on('btn-load-attendance',    () => loadAttendance());
    on('btn-add-attendance',     () => openAddAttendanceModal());
    on('btn-load-tuition',       () => loadTuitions(true));
    on('btn-pay-tuition',        () => openPayTuitionModal());
    on('btn-load-teacher-hours', () => loadTeacherHours());
    on('export-csv-btn',         exportRevenueCSV, true);

    const monthInput = document.getElementById('teacher-hours-month');
    if (monthInput && !monthInput.value) {
        const now = new Date();
        monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
    const attDate = document.getElementById('att-date');
    if (attDate && !attDate.value) attDate.value = new Date().toISOString().split('T')[0];
}

function on(id, handler, preventDefault = false) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', e => {
        if (preventDefault) e.preventDefault();
        handler(e);
    });
}

function exportRevenueCSV() {
    window.location.href = `${API_URL}/reports/revenue/export`;
}

// ============================================================
// DASHBOARD
// ============================================================
async function loadDashboard() {
    // Update static labels
    setHtml('stat-courses',  '—');
    setHtml('stat-classes',  '—');
    setHtml('stat-teachers', '—');
    setHtml('stat-revenue',  '—');

    // Update stat labels
    const statLabels = {
        'stat-courses':  'stat_courses',
        'stat-classes':  'stat_classes',
        'stat-teachers': 'stat_teachers',
        'stat-revenue':  'stat_revenue',
    };
    document.querySelectorAll('.stat-label').forEach((el, i) => {
        const keys = Object.values(statLabels);
        if (keys[i]) el.textContent = t(keys[i]);
    });

    const [coursesRes, classesRes, teachersRes, revenueRes, reportRes] = await Promise.all([
        fetchAPI('/courses?limit=1000'),
        fetchAPI('/classes?limit=1000'),
        fetchAPI('/teachers?limit=1000'),
        fetchAPI('/reports/revenue'),
        fetchAPI('/reports/students'),
    ]);

    if (coursesRes?.ok)  document.getElementById('stat-courses').textContent  = coursesRes.data.data?.length ?? '—';
    if (classesRes?.ok)  document.getElementById('stat-classes').textContent   = classesRes.data.data?.length ?? '—';
    if (teachersRes?.ok) document.getElementById('stat-teachers').textContent  = teachersRes.data.data?.length ?? '—';

    if (revenueRes?.ok && revenueRes.data.data) {
        const total = revenueRes.data.data.reduce((s, r) => s + parseFloat(r.total_revenue || 0), 0);
        document.getElementById('stat-revenue').textContent = fmtCurrency(total);
        drawRevenueChart([...revenueRes.data.data].reverse().slice(-8));
    }

    if (reportRes?.ok && reportRes.data.class_fill_rates) {
        renderFillRates(reportRes.data.class_fill_rates.slice(0, 8));
    } else {
        setHtml('fill-rate-list', `<div class="empty-state"><div class="empty-icon">📭</div><p>${t('empty')}</p></div>`);
    }

    if (classesRes?.ok && classesRes.data.data) {
        setHtml('recent-classes-table', makeTable([
            { key: 'class_code', label: t('col_class_code') },
            { key: 'course_name', label: t('col_course_name') },
            { key: 'max_students', label: t('col_max_students') },
            { key: 'start_date', label: t('col_start_date'), render: r => fmtDate(r.start_date) },
            { key: 'status', label: t('col_status'), render: r => statusBadge(r.status) },
        ], classesRes.data.data.slice(0, 5)));
    }
}

function renderFillRates(rates) {
    if (!rates || rates.length === 0) {
        setHtml('fill-rate-list', `<div class="empty-state"><div class="empty-icon">📭</div><p>${t('empty')}</p></div>`);
        return;
    }
    setHtml('fill-rate-list', rates.map(r => {
        const pct = r.max_students > 0 ? Math.min(100, Math.round((r.current_students / r.max_students) * 100)) : 0;
        return `
        <div class="fill-rate-item">
            <div class="fill-rate-name" title="${r.class_code}">${r.class_code}</div>
            <div class="fill-rate-bar-wrap"><div class="fill-rate-bar" style="width:${pct}%"></div></div>
            <div class="fill-rate-pct">${pct}%</div>
        </div>`;
    }).join(''));
}

function drawRevenueChart(data) {
    const canvas = document.getElementById('revenue-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(canvas.parentElement.getBoundingClientRect().width || 400, 300);
    const H = 220;

    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width  = W + 'px';
    canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    if (!data || data.length === 0) {
        ctx.fillStyle = '#475569';
        ctx.font = '13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t('no_data_chart'), W / 2, H / 2);
        return;
    }

    const pad = { top: 36, right: 16, bottom: 48, left: 72 };
    const cW = W - pad.left - pad.right;
    const cH = H - pad.top - pad.bottom;
    const maxVal = Math.max(...data.map(d => parseFloat(d.total_revenue || 0)), 1);

    for (let i = 0; i <= 4; i++) {
        const y = pad.top + cH - (i / 4) * cH;
        const v = (maxVal * i / 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + cW, y); ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'right';
        const label = v >= 1e9 ? (v/1e9).toFixed(1)+'T' : v >= 1e6 ? (v/1e6).toFixed(1)+'M' : v >= 1e3 ? (v/1e3).toFixed(0)+'K' : v.toFixed(0);
        ctx.fillText(label, pad.left - 8, y + 4);
    }

    const gap  = cW / data.length;
    const barW = Math.min(38, gap * 0.62);

    data.forEach((d, i) => {
        const v  = parseFloat(d.total_revenue || 0);
        const bH = (v / maxVal) * cH;
        const x  = pad.left + i * gap + (gap - barW) / 2;
        const y  = pad.top + cH - bH;
        const grad = ctx.createLinearGradient(0, y, 0, pad.top + cH);
        grad.addColorStop(0, 'rgba(99,102,241,0.95)');
        grad.addColorStop(1, 'rgba(99,102,241,0.18)');
        ctx.fillStyle = grad;
        const r = Math.min(4, bH / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + barW - r, y);
        ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
        ctx.lineTo(x + barW, pad.top + cH);
        ctx.lineTo(x, pad.top + cH);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
        // Label tháng (trục X)
        ctx.fillStyle = '#94a3b8';
        ctx.font = '9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((d.month || '').replace(/^\d{4}-/, ''), x + barW / 2, pad.top + cH + 16);

        // Label số tiền trên đỉnh cột
        if (v > 0) {
            const valLabel = v >= 1e9 ? (v/1e9).toFixed(1)+'T'
                           : v >= 1e6 ? (v/1e6).toFixed(1)+'M'
                           : v >= 1e3 ? (v/1e3).toFixed(0)+'K'
                           : v.toFixed(0);
            ctx.fillStyle = '#e2e8f0';
            ctx.font = `bold ${Math.min(11, barW > 30 ? 11 : 9)}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(valLabel, x + barW / 2, y - 6);
        }
    });
}

// ============================================================
// COURSES
// ============================================================
async function loadCourses() {
    loading('courses-table');
    const res = await fetchAPI('/courses?limit=200');
    if (!res?.ok) { errState('courses-table'); return; }
    setHtml('courses-table', makeTable([
        { key: 'id',            label: t('col_id') },
        { key: 'course_code',   label: t('col_course_code') },
        { key: 'course_name',   label: t('col_course_name') },
        { key: 'duration_weeks',label: t('col_duration_weeks') },
        { key: 'tuition_fee',   label: t('col_tuition_fee'), render: r => fmtCurrency(r.tuition_fee) },
        { key: 'status',        label: t('col_status'), render: r => statusBadge(r.status) },
        { key: 'description',   label: t('col_description'), render: r => r.description ? r.description.slice(0,60)+(r.description.length>60?'…':'') : '—' },
        { key: '_act', label: '', render: r => `<td class="td-actions"><button class="btn-edit" onclick='openEditCourseModal(${JSON.stringify(r)})'>Sửa</button><button class="btn-delete" onclick='deleteRecord("/courses/${r.id}","khóa học ${r.course_code}",loadCourses)'>Xóa</button></td>` },
    ], res.data.data));
    document.getElementById('btn-add-course').textContent = t('btn_add_course');
    document.getElementById('btn-add-course').onclick = openAddCourseModal;
}

function openEditCourseModal(r) {
    openModal('modal_edit_course', `
        ${field('lbl_course_code', `<input type="text" value="${r.course_code}" disabled style="opacity:.5;cursor:not-allowed">`)}
        ${field('lbl_course_name', `<input id="fe-cn" type="text" value="${r.course_name || ''}">`)}
        ${field('lbl_duration_weeks', `<input id="fe-dw" type="number" min="1" value="${r.duration_weeks || ''}">`)}
        ${field('lbl_tuition_fee_f', `<input id="fe-tf" type="number" min="0" value="${r.tuition_fee || ''}">`)}
        ${field('lbl_description', `<textarea id="fe-desc">${r.description || ''}</textarea>`)}
        ${field('lbl_status', `<select id="fe-cs"><option value="ACTIVE" ${r.status==='ACTIVE'?'selected':''}>Hoạt động</option><option value="INACTIVE" ${r.status==='INACTIVE'?'selected':''}>Ngừng</option></select>`)}
    `, 'btn_save', async () => {
        const body = { course_name: val('fe-cn'), duration_weeks: ival('fe-dw'), tuition_fee: fval('fe-tf'), description: val('fe-desc'), status: val('fe-cs') };
        if (!body.course_name || !body.duration_weeks || !body.tuition_fee) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI(`/courses/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (res?.ok) { showToast('Cập nhật khóa học thành công', 'success'); closeModal(); loadCourses(); }
        else showToast('Lỗi: ' + (res?.data?.error || ''), 'error');
    });
}

function openAddCourseModal() {
    openModal('modal_add_course', `
        ${field('lbl_course_code',    `<input id="f-cc" type="text" placeholder="${t('col_course_code')} (VD: JS101)">`)}
        ${field('lbl_course_name',    `<input id="f-cn" type="text" placeholder="${t('col_course_name')}">`)}
        ${field('lbl_duration_weeks', `<input id="f-dw" type="number" min="1" placeholder="VD: 12">`)}
        ${field('lbl_tuition_fee_f',  `<input id="f-tf" type="number" min="0" placeholder="VD: 3000000">`)}
        ${field('lbl_description',    `<textarea id="f-desc" placeholder="${t('lbl_description')}..."></textarea>`)}
        ${field('lbl_status',         `<select id="f-cs"><option value="ACTIVE">${t('opt_active')}</option><option value="INACTIVE">${t('opt_inactive')}</option></select>`)}
    `, 'btn_add_course', async () => {
        const p = { course_code: val('f-cc'), course_name: val('f-cn'), duration_weeks: ival('f-dw'), tuition_fee: fval('f-tf'), description: val('f-desc'), status: val('f-cs') };
        if (!p.course_code || !p.course_name || !p.duration_weeks || !p.tuition_fee) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI('/courses', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_course_ok'), 'success'); closeModal(); loadCourses(); }
        else showToast(t('toast_course_err') + ': ' + (res?.data?.error || ''), 'error');
    });
}

// ============================================================
// CLASSES
// ============================================================
async function loadClasses() {
    loading('classes-table');
    const res = await fetchAPI('/classes?limit=200');
    if (!res?.ok) { errState('classes-table'); return; }
    setHtml('classes-table', makeTable([
        { key: 'id',           label: t('col_id') },
        { key: 'class_code',   label: t('col_class_code') },
        { key: 'course_name',  label: t('col_course_name') },
        { key: 'room_name',    label: t('col_classroom'), render: r => r.room_name || '—' },
        { key: 'max_students', label: t('col_max_students') },
        { key: 'start_date',   label: t('col_start_date'), render: r => fmtDate(r.start_date) },
        { key: 'end_date',     label: t('col_end_date'),   render: r => fmtDate(r.end_date) },
        { key: 'status',       label: t('col_status'), render: r => statusBadge(r.status) },
        { key: '_act', label: '', render: r => `<td class="td-actions"><button class="btn-edit" onclick='openEditClassModal(${JSON.stringify(r)})'>Sửa</button><button class="btn-delete" onclick='deleteRecord("/classes/${r.id}","lớp ${r.class_code}",loadClasses)'>Xóa</button></td>` },
    ], res.data.data));
    document.getElementById('btn-add-class').textContent = t('btn_add_class');
    document.getElementById('btn-add-class').onclick = openAddClassModal;
}

// Auto-compute end_date: start + ceil(sessions/2) weeks
function _autoEndDate(startStr, sessions) {
    if (!startStr || !sessions) return '';
    const start = new Date(startStr);
    if (isNaN(start)) return '';
    const weeks = Math.ceil(parseInt(sessions) / 2);
    const end = new Date(start);
    end.setDate(start.getDate() + weeks * 7);
    return end.toISOString().split('T')[0];
}

async function openEditClassModal(r) {
    openModal('modal_edit_class', `<div class="loading-placeholder" style="padding:24px 0">${t('loading')}</div>`, 'btn_save', null);
    const [teacherRes, roomRes] = await Promise.all([fetchAPI('/teachers?limit=200'), fetchAPI('/classrooms')]);
    const teachers   = teacherRes?.ok ? (teacherRes.data.data || []) : [];
    const classrooms = roomRes?.ok    ? (roomRes.data.data    || []) : [];

    const teacherOpts = `<option value="">-- Chưa phân công --</option>` +
        teachers.map(t => `<option value="${t.id}" ${t.id==r.teacher_id?'selected':''}>[${t.teacher_code}] ${t.full_name}</option>`).join('');
    const roomOpts = `<option value="">-- Không chọn --</option>` +
        classrooms.map(c => `<option value="${c.id}" ${c.id==r.classroom_id?'selected':''}>${c.room_name} (${c.capacity} chỗ)</option>`).join('');
    const statuses = ['UPCOMING','ONGOING','COMPLETED','CANCELLED'];
    const sessions = r.duration_weeks || 0;

    document.getElementById('modal-title').textContent = `Sửa lớp học: ${r.class_code}`;
    document.getElementById('modal-body').innerHTML = `
        ${field('lbl_teacher_id_opt', `<select id="fe-cti">${teacherOpts}</select>`)}
        ${field('lbl_classroom_id',   `<select id="fe-crmi">${roomOpts}</select>`)}
        ${field('lbl_max_students',   `<input id="fe-cms" type="number" min="1" value="${r.max_students || 30}">`)}
        ${field('lbl_start_date',     `<input id="fe-csd" type="date" value="${r.start_date?.split('T')[0] || ''}">`)}
        ${field('lbl_end_date',       `<input id="fe-ced" type="date" value="${r.end_date?.split('T')[0] || ''}">`)}
        ${sessions ? `<p style="font-size:12px;color:var(--text-faint);margin:-8px 0 8px">📌 Khóa học có <strong>${sessions} buổi</strong> → <strong>${Math.ceil(sessions/2)} tuần</strong>. Ngày kết thúc tự tính khi đổi ngày bắt đầu.</p>` : ''}
        ${field('lbl_status', `<select id="fe-cst">${statuses.map(s => `<option value="${s}" ${s===r.status?'selected':''}>${s}</option>`).join('')}</select>`)}
    `;
    // Auto-fill end_date when start_date changes
    document.getElementById('fe-csd').addEventListener('change', function() {
        const computed = _autoEndDate(this.value, sessions);
        if (computed) document.getElementById('fe-ced').value = computed;
    });
    _modalCb = async () => {
        const body = { teacher_id: ival('fe-cti') || null, classroom_id: ival('fe-crmi') || null, max_students: ival('fe-cms'), start_date: val('fe-csd'), end_date: val('fe-ced'), status: val('fe-cst') };
        if (!body.max_students || !body.start_date || !body.end_date) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI(`/classes/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (res?.ok) { showToast('Cập nhật lớp học thành công', 'success'); closeModal(); loadClasses(); }
        else showToast('Lỗi: ' + (res?.data?.error || ''), 'error');
    };
}

async function openAddClassModal() {
    openModal('modal_add_class', `<div class="loading-placeholder" style="padding:32px 0">${t('loading')}</div>`, 'btn_add_class', null);

    const [courseRes, teacherRes, roomRes, semRes] = await Promise.all([
        fetchAPI('/courses?limit=200'),
        fetchAPI('/teachers?limit=200'),
        fetchAPI('/classrooms'),
        fetchAPI('/semesters'),
    ]);

    const courses   = courseRes?.ok  ? (courseRes.data.data   || []) : [];
    const teachers  = teacherRes?.ok ? (teacherRes.data.data  || []) : [];
    const classrooms = roomRes?.ok   ? (roomRes.data.data     || []) : [];
    const semesters  = semRes?.ok    ? (semRes.data.data      || []) : [];

    const courseOpts = courses.length
        ? courses.map(c => `<option value="${c.id}">[${c.course_code}] ${c.course_name}</option>`).join('')
        : `<option value="" disabled>Không có khóa học</option>`;

    const teacherOpts = `<option value="">-- Chưa phân công --</option>` + teachers.map(t => `<option value="${t.id}">[${t.teacher_code}] ${t.full_name}</option>`).join('');

    const roomOpts = classrooms.length
        ? classrooms.map(r => `<option value="${r.id}">${r.room_name} — ${r.location || ''} (${r.capacity} chỗ)</option>`).join('')
        : `<option value="" disabled>Không có phòng học</option>`;

    const semOpts = semesters.length
        ? semesters.map(s => `<option value="${s.id}">${s.semester_name} (${s.status})</option>`).join('')
        : `<option value="" disabled>Không có học kỳ</option>`;

    document.getElementById('modal-body').innerHTML = `
        ${field('lbl_class_code',     `<input id="f-clc" type="text" placeholder="VD: JS101-A">`)}
        ${field('lbl_course_id',      `<select id="f-coci"><option value="">-- Chọn khóa học --</option>${courseOpts}</select>`)}
        ${field('lbl_teacher_id_opt', `<select id="f-cti">${teacherOpts}</select>`)}
        ${field('lbl_classroom_id',   `<select id="f-crmi"><option value="">-- Chọn phòng học --</option>${roomOpts}</select>`)}
        ${field('lbl_semester_id',    `<select id="f-csi"><option value="">-- Chọn học kỳ --</option>${semOpts}</select>`)}
        ${field('lbl_max_students',   `<input id="f-cms" type="number" min="1" placeholder="VD: 30">`)}
        ${field('lbl_start_date',     `<input id="f-csd" type="date">`)}
        ${field('lbl_end_date',       `<input id="f-ced" type="date">`)}
        <p id="f-duration-hint" style="font-size:12px;color:var(--text-faint);margin:-8px 0 8px;display:none"></p>
        ${field('lbl_status',         `<select id="f-cst"><option value="UPCOMING">${t('opt_upcoming')}</option><option value="ONGOING">${t('opt_ongoing')}</option><option value="COMPLETED">${t('opt_completed_s')}</option></select>`)}
    `;

    // Auto-fill end_date from course sessions + start_date
    function _updateAddClassEndDate() {
        const courseId  = ival('f-coci');
        const startDate = val('f-csd');
        const course    = courses.find(c => c.id === courseId);
        const sessions  = course?.duration_weeks;
        const hint      = document.getElementById('f-duration-hint');
        if (sessions && startDate) {
            const computed = _autoEndDate(startDate, sessions);
            document.getElementById('f-ced').value = computed;
            if (hint) { hint.textContent = `📌 ${sessions} buổi → ${Math.ceil(sessions/2)} tuần → kết thúc ${computed.split('-').reverse().join('/')}`; hint.style.display = ''; }
        } else if (hint) hint.style.display = 'none';
    }
    document.getElementById('f-coci').addEventListener('change', _updateAddClassEndDate);
    document.getElementById('f-csd').addEventListener('change',  _updateAddClassEndDate);

    _modalCb = async () => {
        const p = { class_code: val('f-clc'), course_id: ival('f-coci'), teacher_id: ival('f-cti') || null, classroom_id: ival('f-crmi'), semester_id: ival('f-csi'), max_students: ival('f-cms'), start_date: val('f-csd'), end_date: val('f-ced'), status: val('f-cst') };
        if (!p.class_code || !p.course_id || !p.max_students || !p.start_date || !p.end_date) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI('/classes', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_class_ok'), 'success'); closeModal(); loadClasses(); }
        else showToast(t('toast_class_err') + ': ' + (res?.data?.error || ''), 'error');
    };
}

// ============================================================
// STUDENTS
// ============================================================
async function loadStudents() {
    loading('students-table');
    const [studentsRes, enrollmentsRes] = await Promise.all([
        fetchAPI('/students?all=1&limit=500'),
        fetchAPI('/enrollments'),
    ]);
    if (!studentsRes?.ok) { errState('students-table'); return; }

    const rows       = Array.isArray(studentsRes.data.data) ? studentsRes.data.data : (Array.isArray(studentsRes.data) ? studentsRes.data : []);
    const allEnrolls = enrollmentsRes?.ok ? (enrollmentsRes.data.data || []) : [];

    // Nhóm enrollment theo student_id
    const enrollMap = {};
    allEnrolls.forEach(e => {
        if (!enrollMap[e.student_id]) enrollMap[e.student_id] = [];
        enrollMap[e.student_id].push(e);
    });

    // Fetch schedules for every unique class_id that appears in enrollments
    const classIds = [...new Set(allEnrolls.map(e => e.class_id).filter(Boolean))];
    const schedMap = {}; // schedMap[class_id] = [{ day_of_week, start_time, end_time }]
    if (classIds.length > 0) {
        const schedResults = await Promise.all(classIds.map(cid => fetchAPI(`/schedules?class_id=${cid}`)));
        schedResults.forEach((res, i) => {
            const list = res?.ok ? (res.data.data || []) : [];
            schedMap[classIds[i]] = list;
        });
    }

    const dayFull = {1:'CN',2:'Thứ 2',3:'Thứ 3',4:'Thứ 4',5:'Thứ 5',6:'Thứ 6',7:'Thứ 7'};

    function renderScheduleBadge(classId) {
        const list = schedMap[classId] || [];
        if (!list.length) return '';
        // Deduplicate by day+time key
        const seen = new Set();
        const unique = list.filter(s => {
            const k = `${s.day_of_week}-${s.start_time}-${s.end_time}`;
            if (seen.has(k)) return false;
            seen.add(k); return true;
        });
        // Sort by day (2=Mon...7=Sat,1=Sun)
        const dayOrder = [2,3,4,5,6,7,1];
        unique.sort((a,b) => dayOrder.indexOf(a.day_of_week) - dayOrder.indexOf(b.day_of_week));
        const parts = unique.map(s => `${dayFull[s.day_of_week]} ${s.start_time.slice(0,5)}–${s.end_time.slice(0,5)}`);
        const chips = parts.map(p => `<span class="sv-sched-chip">${p}</span>`).join('');
        return `<span class="sv-schedule-badge" title="${parts.join(' | ')}">🕐 ${chips}</span>`;
    }

    if (rows.length === 0) {
        setHtml('students-table', `<div class="empty-state"><div class="empty-icon">📭</div><p>Chưa có học viên nào</p></div>`);
        return;
    }

    const html = rows.map(r => {
        const enrolls = enrollMap[r.id] || [];

        const enrollSection = enrolls.length > 0 ? `
            <div class="sv-enroll-section">
                <div class="sv-enroll-header">🏫 Lớp đăng ký (${enrolls.length})</div>
                <div class="sv-enroll-list">
                    ${enrolls.map(e => {
                        const isPaid = e.payment_status === 'PAID' || e.payment_status === 'COMPLETED';
                        const fee    = fmtCurrency(e.tuition_amount || 0);
                        const schedBadge = renderScheduleBadge(e.class_id);
                        return `
                        <div class="sv-enroll-item ${isPaid ? 'sv-paid' : 'sv-unpaid'}">
                            <span class="sv-class-badge">${e.class_code || '—'}</span>
                            <span class="sv-class-name">${e.course_name || '—'}</span>
                            ${schedBadge}
                            <span class="sv-class-fee">${fee}</span>
                            <div class="sv-enroll-actions">
                            ${isPaid
                                ? `<span class="badge badge-paid">Đã thanh toán</span>
                                   <button class="btn-refund-inline" onclick='cancelPayment(${e.id},${e.tuition_id||0},loadStudents)'>Hủy TT</button>`
                                : `<button class="btn-pay-inline" onclick='quickPayTuition(${e.tuition_id||0},${e.id},${e.class_id||0},loadStudents)'>Thanh toán</button>`
                            }
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : `
            <div class="sv-enroll-section sv-no-enroll">
                <span style="color:var(--text-faint);font-size:12px">Chưa đăng ký lớp nào</span>
            </div>`;

        return `
        <div class="sv-card">
            <div class="sv-main-row">
                <span class="id-chip">#${r.id}</span>
                <div class="sv-info">
                    <div class="sv-name-row">
                        <strong class="sv-code">${r.student_code}</strong>
                        <span class="sv-name">${r.full_name}</span>
                        ${statusBadge(r.status)}
                    </div>
                    <div class="sv-meta-row">
                        <span>✉ ${r.email || '—'}</span>
                        <span>📞 ${r.phone || '—'}</span>
                        <span>🎂 ${fmtDate(r.date_of_birth)}</span>
                        ${r.parent_phone ? `<span>👨‍👧 ${r.parent_phone}</span>` : ''}
                    </div>
                </div>
                <div class="sv-actions">
                    <button class="btn-edit" onclick='openEditStudentModal(${JSON.stringify(r)})'>Sửa</button>
                    <button class="btn-delete" onclick='deleteStudentForce(${r.id},"${r.student_code}")'>Xóa</button>
                </div>
            </div>
            ${enrollSection}
        </div>`;
    }).join('');

    setHtml('students-table', `<div class="sv-list">${html}</div>`);
}

function deleteStudentForce(studentId, studentCode) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
        <div class="confirm-box">
            <div class="confirm-icon">🗑️</div>
            <div class="confirm-title">Xóa học viên ${studentCode}?</div>
            <div class="confirm-msg">
                Thao tác này sẽ xóa <strong>tất cả đăng ký lớp học</strong> và dữ liệu của học viên này.<br>
                <span style="color:#f87171;font-size:12px;margin-top:6px;display:block">Không thể hoàn tác!</span>
            </div>
            <div class="confirm-actions">
                <button class="confirm-cancel" id="cfm-cancel-del">Hủy</button>
                <button class="confirm-ok" id="cfm-ok-del">Xóa tất cả</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    document.getElementById('cfm-cancel-del').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    document.getElementById('cfm-ok-del').onclick = async () => {
        overlay.remove();
        const res = await fetchAPI(`/students/${studentId}`, { method: 'DELETE' });
        if (res?.ok) {
            showToast(`Đã xóa học viên ${studentCode} và toàn bộ dữ liệu liên quan`, 'success');
            loadStudents();
        } else {
            showToast('Lỗi: ' + (res?.data?.error || 'Không thể xóa'), 'error');
        }
    };
}

async function openAddStudentModal() {
    openModal('Thêm học viên mới', `<div class="loading-placeholder" style="padding:32px 0">Đang tải danh sách lớp...</div>`, 'Thêm học viên', null, true);

    const classRes = await fetchAPI('/classes?limit=200');
    const classes  = classRes?.ok ? (classRes.data.data || []) : [];

    const statuses = [['ACTIVE','Hoạt động'],['INACTIVE','Ngừng'],['GRADUATED','Đã tốt nghiệp']];

    const statusMap = { UPCOMING: 'Sắp mở', ONGOING: 'Đang học', COMPLETED: 'Đã kết thúc', CANCELLED: 'Đã hủy' };

    const classListHTML = classes.length
        ? classes.map(c => `
            <label class="class-checkbox-item" id="cb-wrap-${c.id}">
                <input type="checkbox" name="class_cb" value="${c.id}"
                    onchange="this.closest('.class-checkbox-item').classList.toggle('selected',this.checked)">
                <div class="class-cb-info">
                    <span class="class-cb-code">${c.class_code}</span>
                    <span class="class-cb-name">${c.course_name || '—'}</span>
                    <span class="class-cb-meta">${fmtDate(c.start_date)} → ${fmtDate(c.end_date)} · ${statusMap[c.status] || c.status}</span>
                </div>
            </label>`).join('')
        : `<p style="color:var(--text-faint);text-align:center;padding:20px 0">Không có lớp học nào</p>`;

    document.getElementById('modal-body').innerHTML = `
        ${field('Họ và tên *',   `<input id="fs-name"  type="text"     placeholder="Nguyễn Văn A">`)}
        ${field('Email *',       `<input id="fs-email" type="email"    placeholder="hocvien@edu.vn">`)}
        ${field('Mật khẩu',     `<input id="fs-pass"  type="password" placeholder="Mặc định: hocvien123">`)}
        ${field('Mã học viên *', `<input id="fs-code"  type="text"     placeholder="VD: HV004">`)}
        ${field('Số điện thoại', `<input id="fs-phone" type="text"     placeholder="090xxxxxxx">`)}
        ${field('Ngày sinh',     `<input id="fs-dob"   type="date">`)}
        ${field('SĐT phụ huynh',`<input id="fs-pp"    type="text"     placeholder="090xxxxxxx">`)}
        ${field('Trạng thái',   `<select id="fs-st">${statuses.map(([v,l]) => `<option value="${v}">${l}</option>`).join('')}</select>`)}
        <div class="section-divider">
            <div class="section-divider-title">🏫 Đăng ký lớp học</div>
            <div class="section-divider-hint">Chọn một hoặc nhiều lớp học viên muốn đăng ký. Học phí sẽ ở trạng thái <strong>Chưa thanh toán</strong> cho đến khi xác nhận.</div>
            <div class="class-checkbox-list">${classListHTML}</div>
        </div>
    `;

    _modalCb = async () => {
        const body = {
            full_name:     val('fs-name'),
            email:         val('fs-email'),
            phone:         val('fs-phone'),
            student_code:  val('fs-code'),
            password:      val('fs-pass') || 'hocvien123',
            date_of_birth: val('fs-dob'),
            parent_phone:  val('fs-pp'),
            status:        val('fs-st'),
        };
        if (!body.full_name || !body.email || !body.student_code) {
            showToast('Vui lòng điền đủ: Họ tên, Email, Mã học viên', 'warning'); return;
        }

        const checkedIds = [...document.querySelectorAll('input[name="class_cb"]:checked')]
            .map(el => parseInt(el.value));

        const studentRes = await fetchAPI('/students', { method: 'POST', body: JSON.stringify(body) });
        if (!studentRes?.ok) {
            showToast('Lỗi tạo học viên: ' + (studentRes?.data?.error || ''), 'error'); return;
        }

        const studentId = studentRes.data?.data?.id || studentRes.data?.id;

        if (checkedIds.length > 0 && studentId) {
            const enrollResults = await Promise.all(
                checkedIds.map(classId => fetchAPI('/enrollments', {
                    method: 'POST',
                    body: JSON.stringify({ student_id: studentId, class_id: classId, payment_status: 'UNPAID', status: 'ACTIVE' }),
                }))
            );
            const failed = enrollResults.filter(r => !r?.ok).length;
            if (failed > 0) {
                showToast(`Thêm học viên thành công. ${checkedIds.length - failed}/${checkedIds.length} lớp đã đăng ký (${failed} thất bại).`, 'warning');
            } else {
                showToast(`Thêm học viên thành công! Đã đăng ký ${checkedIds.length} lớp. Vào "Đăng ký & Học phí" để thanh toán.`, 'success');
            }
        } else {
            showToast('Thêm học viên thành công!', 'success');
        }
        closeModal();
        loadStudents();
    };
}

async function openEditStudentModal(r) {
    openModal(`Sửa học viên ${r.student_code}`, `<div class="loading-placeholder" style="padding:32px 0">Đang tải...</div>`, 'Lưu thay đổi', null, true);

    const [classRes, enrollRes] = await Promise.all([
        fetchAPI('/classes?limit=200'),
        fetchAPI('/enrollments'),
    ]);

    const allClasses   = classRes?.ok  ? (classRes.data.data   || []) : [];
    const allEnrolls   = enrollRes?.ok ? (enrollRes.data.data  || []) : [];
    const myEnrolls    = allEnrolls.filter(e => e.student_id == r.id);
    const enrolledIds  = new Set(myEnrolls.map(e => e.class_id));
    const enrollMap    = {};
    myEnrolls.forEach(e => { enrollMap[e.class_id] = e; });

    const statuses  = [['ACTIVE','Hoạt động'],['INACTIVE','Ngừng'],['GRADUATED','Đã tốt nghiệp']];
    const statusMap = { UPCOMING:'Sắp mở', ONGOING:'Đang học', COMPLETED:'Đã kết thúc', CANCELLED:'Đã hủy' };

    const classListHTML = allClasses.length ? allClasses.map(c => {
        const isEnrolled = enrolledIds.has(c.id);
        const enroll     = enrollMap[c.id];
        const isPaid     = enroll && (enroll.payment_status === 'PAID' || enroll.payment_status === 'COMPLETED');
        const paidTag    = isPaid ? `<span class="badge badge-paid" style="font-size:10px">Đã TT</span>` : '';
        return `
        <label class="class-checkbox-item ${isEnrolled ? 'selected' : ''}" id="ecb-wrap-${c.id}">
            <input type="checkbox" name="edit_class_cb" value="${c.id}" ${isEnrolled ? 'checked' : ''}
                data-enrolled="${isEnrolled ? '1' : '0'}"
                data-enroll-id="${enroll?.id || ''}"
                data-paid="${isPaid ? '1' : '0'}"
                onchange="document.getElementById('ecb-wrap-${c.id}').classList.toggle('selected',this.checked)">
            <div class="class-cb-info">
                <span class="class-cb-code">${c.class_code}</span>
                <span class="class-cb-name">${c.course_name || '—'}</span>
                ${paidTag}
                <span class="class-cb-meta">${fmtDate(c.start_date)} → ${fmtDate(c.end_date)} · ${statusMap[c.status] || c.status}</span>
            </div>
        </label>`;
    }).join('') : `<p style="color:var(--text-faint);text-align:center;padding:20px 0">Không có lớp học nào</p>`;

    document.getElementById('modal-body').innerHTML = `
        ${field('Họ và tên *',    `<input id="fe-sname"  type="text"  placeholder="Nguyễn Văn A"   value="${r.full_name || ''}">`)}
        ${field('Email',          `<input type="email" value="${r.email || ''}" disabled style="opacity:.5;cursor:not-allowed">`)}
        ${field('Mật khẩu',      `<input id="fe-spass"  type="password" placeholder="Để trống = giữ nguyên">`)}
        ${field('Mã học viên',   `<input type="text" value="${r.student_code}" disabled style="opacity:.5;cursor:not-allowed">`)}
        ${field('Số điện thoại', `<input id="fe-sphone" type="text"  placeholder="090xxxxxxx"      value="${r.phone || ''}">`)}
        ${field('Ngày sinh',     `<input id="fe-sdob"   type="date"  value="${r.date_of_birth ? r.date_of_birth.split('T')[0] : ''}">`)}
        ${field('SĐT phụ huynh',`<input id="fe-spp"    type="text"  placeholder="090xxxxxxx"      value="${r.parent_phone || ''}">`)}
        ${field('Trạng thái',   `<select id="fe-sst">${statuses.map(([v,l]) => `<option value="${v}" ${v===r.status?'selected':''}>${l}</option>`).join('')}</select>`)}
        <div class="section-divider">
            <div class="section-divider-title">🏫 Quản lý lớp học</div>
            <div class="section-divider-hint">
                Tick ✔ để đăng ký thêm lớp · Bỏ tick để hủy đăng ký.
                <span style="color:#f87171"> Lớp đã thanh toán không thể hủy.</span>
            </div>
            <div class="class-checkbox-list">${classListHTML}</div>
        </div>
    `;

    _modalCb = async () => {
        // 1. Cập nhật thông tin học viên
        const body = {
            full_name:     val('fe-sname'),
            phone:         val('fe-sphone'),
            date_of_birth: val('fe-sdob'),
            parent_phone:  val('fe-spp'),
            status:        val('fe-sst'),
        };
        const updateRes = await fetchAPI(`/students/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (!updateRes?.ok) { showToast('Lỗi cập nhật: ' + (updateRes?.data?.error || ''), 'error'); return; }

        // 2. Xử lý thay đổi lớp học
        const checkboxes = [...document.querySelectorAll('input[name="edit_class_cb"]')];
        const toAdd    = [];
        const toRemove = [];

        checkboxes.forEach(cb => {
            const classId    = parseInt(cb.value);
            const wasEnrolled = cb.dataset.enrolled === '1';
            const isPaid      = cb.dataset.paid === '1';
            const enrollId    = cb.dataset.enrollId ? parseInt(cb.dataset.enrollId) : null;
            const isChecked   = cb.checked;

            if (!wasEnrolled && isChecked)  toAdd.push(classId);
            if (wasEnrolled && !isChecked && !isPaid && enrollId) toRemove.push(enrollId);
        });

        const adds    = await Promise.all(toAdd.map(classId =>
            fetchAPI('/enrollments', { method: 'POST', body: JSON.stringify({ student_id: r.id, class_id: classId, payment_status: 'UNPAID', status: 'ACTIVE' }) })
        ));
        const removes = await Promise.all(toRemove.map(enrollId =>
            fetchAPI(`/enrollments/${enrollId}`, { method: 'DELETE' })
        ));

        const addFail = adds.filter(x => !x?.ok).length;
        const remFail = removes.filter(x => !x?.ok).length;

        let msg = 'Cập nhật học viên thành công!';
        if (toAdd.length)    msg += ` Đã thêm ${toAdd.length - addFail} lớp.`;
        if (toRemove.length) msg += ` Đã hủy ${toRemove.length - remFail} lớp.`;
        if (addFail + remFail > 0) msg += ` (${addFail + remFail} thao tác thất bại)`;

        showToast(msg, addFail + remFail > 0 ? 'warning' : 'success');
        closeModal();
        loadStudents();
    };
}

// TEACHERS
// ============================================================
async function loadTeachers() {
    loading('teachers-table');
    const res = await fetchAPI('/teachers?limit=200');
    if (!res?.ok) { errState('teachers-table'); return; }
    setHtml('teachers-table', makeTable([
        { key: 'id',             label: t('col_id') },
        { key: 'teacher_code',   label: t('col_teacher_code') },
        { key: 'full_name',      label: t('col_teacher_name') },
        { key: 'email',          label: t('col_email'), render: r => r.email || '—' },
        { key: 'phone',          label: t('col_phone'), render: r => r.phone || '—' },
        { key: 'specialization', label: t('col_specialization') },
        { key: 'hire_date',      label: t('col_hire_date'), render: r => fmtDate(r.hire_date) },
        { key: 'status',         label: t('col_status'), render: r => statusBadge(r.status) },
        { key: '_act', label: '', render: r => `<td class="td-actions"><button class="btn-edit" onclick='openEditTeacherModal(${JSON.stringify(r)})'>Sửa</button><button class="btn-delete" onclick='deleteRecord("/teachers/${r.id}","giáo viên ${r.teacher_code}",loadTeachers)'>Xóa</button></td>` },
    ], res.data.data));
    document.getElementById('btn-add-teacher').textContent = t('btn_add_teacher');
    document.getElementById('btn-add-teacher').onclick = openAddTeacherModal;
}

function openEditTeacherModal(r) {
    openModal('modal_edit_teacher', `
        ${field('lbl_teacher_code', `<input type="text" value="${r.teacher_code}" disabled style="opacity:.5;cursor:not-allowed">`)}
        ${field('lbl_specialization', `<input id="fe-tsp" type="text" value="${r.specialization || ''}">`)}
        ${field('lbl_hire_date', `<input id="fe-thd" type="date" value="${r.hire_date?.split('T')[0] || ''}">`)}
        ${field('lbl_status', `<select id="fe-tst"><option value="ACTIVE" ${r.status==='ACTIVE'?'selected':''}>Hoạt động</option><option value="INACTIVE" ${r.status==='INACTIVE'?'selected':''}>Ngừng</option></select>`)}
    `, 'btn_save', async () => {
        const body = { specialization: val('fe-tsp'), hire_date: val('fe-thd') || null, status: val('fe-tst') };
        if (!body.specialization) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI(`/teachers/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (res?.ok) { showToast('Cập nhật giáo viên thành công', 'success'); closeModal(); loadTeachers(); }
        else showToast('Lỗi: ' + (res?.data?.error || ''), 'error');
    });
    document.getElementById('modal-title').textContent = `Sửa giáo viên: ${r.full_name}`;
}

function openAddTeacherModal() {
    openModal('modal_add_teacher', `
        ${field('Họ và tên *',       `<input id="f-tname" type="text" placeholder="Nguyễn Văn A">`)}
        ${field('Email *',           `<input id="f-temail" type="email" placeholder="gv@edu.vn">`)}
        ${field('Số điện thoại',     `<input id="f-tphone" type="text" placeholder="090xxxxxxx">`)}
        ${field('Mật khẩu',         `<input id="f-tpass" type="password" placeholder="Mặc định: giaovien123">`)}
        ${field('lbl_teacher_code',  `<input id="f-tc" type="text" placeholder="VD: GV001">`)}
        ${field('lbl_specialization',`<input id="f-tsp" type="text" placeholder="${t('col_specialization')}">`)}
        ${field('lbl_hire_date',     `<input id="f-thd" type="date">`)}
        ${field('lbl_status',        `<select id="f-tst"><option value="ACTIVE">${t('opt_active')}</option><option value="INACTIVE">${t('opt_inactive')}</option></select>`)}
    `, 'btn_add_teacher', async () => {
        const p = {
            full_name:      val('f-tname'),
            email:          val('f-temail'),
            phone:          val('f-tphone'),
            password:       val('f-tpass') || 'giaovien123',
            teacher_code:   val('f-tc'),
            specialization: val('f-tsp'),
            hire_date:      val('f-thd') || undefined,
            status:         val('f-tst'),
        };
        if (!p.full_name || !p.email || !p.teacher_code || !p.specialization) {
            showToast('Vui lòng điền đủ: Họ tên, Email, Mã GV, Chuyên môn', 'warning'); return;
        }
        const res = await fetchAPI('/teachers', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_teacher_ok'), 'success'); closeModal(); loadTeachers(); }
        else showToast(t('toast_teacher_err') + ': ' + (res?.data?.error || ''), 'error');
    });
}

// ============================================================
// ASSIGNMENTS
// ============================================================
async function loadAssignments() {
    loading('assignments-table');
    const res = await fetchAPI('/teacher-assignments');
    if (!res?.ok) { errState('assignments-table'); return; }
    setHtml('assignments-table', makeTable([
        { key: 'id',           label: 'ID PC' },
        { key: 'teacher_id',   label: 'ID GV',   render: r => `<span class="id-chip">#${r.teacher_id}</span>` },
        { key: 'teacher_code', label: 'Mã GV',    render: r => r.teacher_code || '—' },
        { key: 'full_name',    label: 'Tên GV',   render: r => r.full_name || '—' },
        { key: 'class_id',     label: 'ID Lớp',  render: r => `<span class="id-chip">#${r.class_id}</span>` },
        { key: 'class_code',   label: 'Mã lớp',  render: r => r.class_code || '—' },
        { key: 'course_name',  label: 'Khóa học', render: r => r.course_name ? `<span title="${r.course_code || ''}">${r.course_name}</span>` : '—' },
        { key: 'scenario_name',label: 'Kịch bản', render: r => r.scenario_name || 'FINAL' },
        { key: 'assigned_at',  label: t('col_assign_date'), render: r => fmtDate(r.assigned_at) },
        { key: 'assignment_status', label: t('col_status'), render: r => statusBadge(r.assignment_status) },
        { key: '_act', label: '', render: r => `<td class="td-actions">
            <button class="btn-edit" onclick='openEditAssignmentModal(${JSON.stringify(r)})'>Sửa</button>
            <button class="btn-delete" onclick='deleteRecord("/teacher-assignments/${r.id}","phân công #${r.id}",loadAssignments)'>Xóa</button>
        </td>` },
    ], res.data.data));
}

function openEditAssignmentModal(r) {
    const statuses = [['CONFIRMED','Đã xác nhận'],['PENDING','Chờ duyệt'],['CANCELLED','Đã hủy']];
    openModal('modal_edit_assignment', `
        <div class="assign-info-card">
            <div class="assign-info-row"><span class="assign-info-label">ID Phân công</span><span class="id-chip">#${r.id}</span></div>
            <div class="assign-info-row"><span class="assign-info-label">ID Giáo viên</span><span class="id-chip">#${r.teacher_id}</span> <strong>${r.teacher_code}</strong> — ${r.full_name || ''}</div>
            <div class="assign-info-row"><span class="assign-info-label">ID Lớp học</span><span class="id-chip">#${r.class_id}</span> <strong>${r.class_code}</strong></div>
            <div class="assign-info-row"><span class="assign-info-label">Khóa học</span>${r.course_name || '—'} <span style="color:var(--text-muted);font-size:12px">(${r.course_code || ''})</span></div>
        </div>
        ${field('lbl_scenario', `<input id="fe-asn" type="text" value="${r.scenario_name || 'FINAL'}">`)}
        ${field('lbl_status', `<select id="fe-ast">${statuses.map(([v,l]) => `<option value="${v}" ${v===r.assignment_status?'selected':''}>${l}</option>`).join('')}</select>`)}
    `, 'btn_save', async () => {
        const body = { scenario_name: val('fe-asn') || 'FINAL', assignment_status: val('fe-ast') };
        const res = await fetchAPI(`/teacher-assignments/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (res?.ok) { showToast('Cập nhật phân công thành công', 'success'); closeModal(); loadAssignments(); }
        else showToast('Lỗi: ' + (res?.data?.error || ''), 'error');
    });
    document.getElementById('modal-title').textContent = `Sửa phân công #${r.id}`;
}

async function openAddAssignmentModal() {
    openModal('modal_add_assignment', `<div class="loading-placeholder" style="padding:32px 0">${t('loading')}</div>`, 'btn_add_assignment', null);

    const [teacherRes, classRes] = await Promise.all([
        fetchAPI('/teachers?limit=200'),
        fetchAPI('/classes?limit=200'),
    ]);

    const teachers = teacherRes?.ok ? (teacherRes.data.data || []) : [];
    const classes  = classRes?.ok  ? (classRes.data.data  || []) : [];

    const teacherOpts = teachers.length
        ? teachers.map(t => `<option value="${t.id}">ID #${t.id} · [${t.teacher_code}] ${t.full_name} — ${t.specialization}</option>`).join('')
        : `<option value="" disabled>Không có giáo viên</option>`;

    const classOpts = classes.length
        ? classes.map(c => `<option value="${c.id}">ID #${c.id} · [${c.class_code}] ${c.course_name || ''} (${c.status})</option>`).join('')
        : `<option value="" disabled>Không có lớp học</option>`;

    document.getElementById('modal-body').innerHTML = `
        ${field('lbl_teacher_id_req', `<select id="f-ati"><option value="">-- Chọn giáo viên --</option>${teacherOpts}</select>`)}
        ${field('lbl_class_id_req',   `<select id="f-aci"><option value="">-- Chọn lớp học --</option>${classOpts}</select>`)}
        ${field('lbl_scenario',       `<input id="f-asn" type="text" placeholder="VD: FINAL" value="FINAL">`)}
    `;

    _modalCb = async () => {
        const p = { teacher_id: ival('f-ati'), class_id: ival('f-aci'), scenario_name: val('f-asn') || 'FINAL' };
        if (!p.teacher_id || !p.class_id) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI('/teacher-assignments', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_assign_ok'), 'success'); closeModal(); loadAssignments(); }
        else {
            const err  = res?.data?.error || 'Lỗi không xác định';
            const det  = res?.data?.details;
            const ERRORS = {
                'Teacher is already assigned to this class': 'Giáo viên đã được phân công vào lớp này rồi',
                'Teacher not found':                        'Không tìm thấy giáo viên',
                'Class not found':                          'Không tìm thấy lớp học',
                'Missing required fields':                  'Thiếu thông tin bắt buộc',
                'Teacher Schedule Conflict Detected':       'Trùng lịch dạy',
            };
            let msg = ERRORS[err] || err;
            if (det && det.length > 0) {
                const c = det[0];
                msg += ` — lớp "${c.conflict_class}" vào ${['CN','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'][c.day_of_week] || c.day_of_week} (${c.time})`;
            }
            showToast('Lỗi phân công: ' + msg, 'error');
        }
    };
}

// ============================================================
// SCHEDULES
// ============================================================
async function loadSchedulesPage() {
    const classRes = await fetchAPI('/classes?limit=200');
    // API returns {"data":[...]} — so classRes.data is the body, classRes.data.data is the array
    const body    = classRes?.data || {};
    const classes = Array.isArray(body.data) ? body.data : (Array.isArray(body) ? body : []);
    const sel = document.getElementById('schedule-class-id');
    if (sel) {
        const current = sel.value;
        sel.innerHTML = `<option value="">-- Chọn lớp để xem lịch --</option>` +
            classes.map(c => `<option value="${c.id}" ${c.id == current ? 'selected' : ''}>[${c.class_code}] ${c.course_name || ''} — ${c.status}</option>`).join('');
        // Auto-load khi user chọn lớp
        sel.onchange = () => loadSchedules();
    }
    if (sel?.value) loadSchedules();
}

// ── week offset state ──────────────────────────────────────────
let _ttWeekOffset = 0;

function _getWeekDates(offset) {
    const now  = new Date();
    const dow  = now.getDay(); // 0=Sun
    const mon  = new Date(now);
    mon.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1) + offset * 7);
    return Array.from({length: 7}, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
}
function _fmtDMY(d) { return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`; }
function _fmtDM(d)  { return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`; }

// ── inline teacher assignment modal (1:1 per student) ─────────
// busyTeacherIds: array of teacher IDs already assigned to OTHER students in same class
async function openAssignTeacherModal(classId, studentId, existAssignId, studentName, busyTeacherIds) {
    const busy = Array.isArray(busyTeacherIds) ? busyTeacherIds : [];
    const res = await fetchAPI('/teachers?limit=100');
    const teachers = res?.ok ? (res.data.data || []) : [];

    const opts = teachers.map(t => {
        const isBusy = busy.includes(String(t.id)) || busy.includes(t.id);
        // Only disable if busy AND not the current assignment's teacher
        if (isBusy) {
            return `<option value="${t.id}" disabled style="color:#666">${t.teacher_code} — ${t.full_name || t.teacher_code} (Đã có ca)</option>`;
        }
        return `<option value="${t.id}">${t.teacher_code} — ${t.full_name || t.teacher_code}</option>`;
    }).join('');

    const title = existAssignId
        ? `Đổi giáo viên cho ${studentName || 'học viên'}`
        : `Thêm giáo viên cho ${studentName || 'học viên'}`;

    const busyNote = busy.length
        ? `<p style="font-size:11px;color:#f59e0b;margin:0 0 8px">⚠️ Giáo viên đã có ca (Đã có ca) không thể chọn trong khung giờ này.</p>`
        : '';

    openModal(title, `
        ${busyNote}
        ${field('Chọn giáo viên', `<select id="gv-sel" style="width:100%;background:#1e2030;color:#e2e8f0;border:1px solid var(--border);border-radius:8px;padding:8px 12px;font-size:14px">
            <option value="">— Chọn giáo viên —</option>${opts}
        </select>`)}
    `, existAssignId ? 'Lưu thay đổi' : 'Phân công', async () => {
        const teacherId = document.getElementById('gv-sel')?.value;
        if (!teacherId) { showToast('Vui lòng chọn giáo viên', 'warning'); return; }
        const body = JSON.stringify({ teacher_id: teacherId, class_id: classId, student_id: studentId });
        const r = existAssignId
            ? await fetchAPI(`/teacher-assignments/${existAssignId}`, { method:'PUT', body })
            : await fetchAPI('/teacher-assignments', { method:'POST', body });
        if (r?.ok) { showToast('Phân công thành công!', 'success'); closeModal(); loadSchedules(); }
        else showToast('Lỗi: ' + (r?.data?.error || ''), 'error');
    });
}

async function deleteStudentTeacher(assignId) {
    if (!confirm('Xóa giáo viên của học viên này?')) return;
    const r = await fetchAPI(`/teacher-assignments/${assignId}`, { method:'DELETE' });
    if (r?.ok) { showToast('Đã xóa phân công', 'success'); loadSchedules(); }
    else showToast('Lỗi: ' + (r?.data?.error || ''), 'error');
}

// ── main schedule loader ───────────────────────────────────────
async function loadSchedules() {
    const classId = document.getElementById('schedule-class-id')?.value;
    const filter  = document.querySelector('input[name="sched-filter"]:checked')?.value || 'all';
    document.querySelectorAll('.tt-filter-tab').forEach(el =>
        el.classList.toggle('active', el.querySelector('input')?.checked));

    // hide old teacher panel div if present
    const oldPanel = document.getElementById('class-teacher-panel');
    if (oldPanel) oldPanel.style.display = 'none';

    if (!classId) {
        setHtml('schedules-table', '<p style="color:var(--text-muted);text-align:center;padding:32px 0">Chọn lớp học ở trên rồi nhấn 🔍 Xem lịch</p>');
        return;
    }
    loading('schedules-table');

    // fetch schedules + assignment + enrollments for this class in parallel
    const [schedRes, assignRes, enrollRes] = await Promise.all([
        fetchAPI(`/schedules?class_id=${classId}`),
        fetchAPI(`/teacher-assignments?class_id=${classId}`),
        fetchAPI(`/enrollments?class_id=${classId}`),
    ]);

    if (!schedRes?.ok) { errState('schedules-table'); return; }
    let rows = schedRes.data.data || [];
    // assignments list for this class
    const assignments = assignRes?.ok ? (assignRes.data.data || []) : [];
    const assign      = assignments[0] || null;
    // enrolled students
    const enrollments = enrollRes?.ok ? (enrollRes.data.data || []) : [];
    const paidCount   = enrollments.filter(e => e.payment_status === 'PAID' || e.payment_status === 'COMPLETED').length;

    if (filter === 'class') rows = rows.filter(r => r.schedule_type !== 'EXAM');
    else if (filter === 'exam') rows = rows.filter(r => r.schedule_type === 'EXAM');

    if (rows.length === 0) {
        setHtml('schedules-table', '<p style="color:var(--text-muted);text-align:center;padding:32px 0">Lớp này chưa có lịch. Lịch sẽ hiện sau khi học sinh đăng ký và thanh toán.</p>');
        return;
    }

    const meta       = rows[0];
    const classCode  = meta.class_code  || '';
    const courseName = meta.course_name || '';
    // Class date boundaries (strip time, compare at day level)
    const _toDay = s => s ? new Date(s.split('T')[0]) : null;
    const classStartDay = _toDay(meta.class_start_date);
    const classEndDay   = _toDay(meta.class_end_date);
    const numSessions   = meta.num_sessions || 0;

    // week dates for column headers
    const weekDates = _getWeekDates(_ttWeekOffset);
    // dayOrder: Mon=2,Tue=3,...,Sun=1  →  JS Date getDay: Mon=1..Sun=0
    const dayOrder  = [2,3,4,5,6,7,1];
    const dayLabels = {1:'CN',2:'Thứ 2',3:'Thứ 3',4:'Thứ 4',5:'Thứ 5',6:'Thứ 6',7:'Thứ 7'};
    // weekDates[0]=Mon, [1]=Tue,...,[6]=Sun → map dayOrder index to weekDates index
    const dayDateIdx = {2:0,3:1,4:2,5:3,6:4,7:5,1:6};

    const typeColor = { REGULAR:'#3b82f6', EXTRA:'#10b981', MAKEUP:'#f59e0b', EXAM:'#f43f5e' };
    const typeBg    = { REGULAR:'rgba(59,130,246,.13)', EXTRA:'rgba(16,185,129,.13)', MAKEUP:'rgba(245,158,11,.13)', EXAM:'rgba(244,63,94,.13)' };
    const typeLabel = { REGULAR:'Định kỳ', EXTRA:'Bổ sung', MAKEUP:'Bù giờ', EXAM:'Lịch thi' };

    const periods = [
        { key:'sang',  label:'Sáng',  sub:'< 12:00'  },
        { key:'chieu', label:'Chiều', sub:'12–18h' },
        { key:'toi',   label:'Tối',   sub:'> 18:00'  },
    ];

    function getPeriod(t) {
        const h = parseInt((t||'00:00').split(':')[0]);
        return h < 12 ? 'sang' : h < 18 ? 'chieu' : 'toi';
    }

    const grid = { sang:{}, chieu:{}, toi:{} };
    for (const r of rows) {
        const pk = getPeriod(r.start_time);
        if (!grid[pk][r.day_of_week]) grid[pk][r.day_of_week] = [];
        grid[pk][r.day_of_week].push(r);
    }

    // Build map: student_id → assignment (for 1:1 per-student teacher lookup)
    const assignMap = {};
    assignments.forEach(a => { if (a.student_id) assignMap[a.student_id] = a; });

    // Combined student+teacher block — one row per enrolled student
    function studentTeacherBlock() {
        if (!enrollments.length) return `<div class="tt-sv-row-empty">Chưa có học viên đăng ký</div>`;
        return `<div class="tt-sv-rows">
            <div class="tt-sv-header">📚 ${enrollments.length} học viên &nbsp;<span class="tt-sv-paid-count">${paidCount} đã TT</span></div>
            ${enrollments.map(e => {
                const a      = assignMap[e.student_id];
                const svId   = e.student_id;
                const svName = (e.full_name || e.student_code || `#${svId}`).replace(/'/g, '');
                const paid   = e.payment_status === 'PAID' || e.payment_status === 'COMPLETED';

                // Teachers already taken by OTHER students in this class
                const busyIds = Object.entries(assignMap)
                    .filter(([sid]) => String(sid) !== String(svId))
                    .map(([, assign]) => assign.teacher_id);
                const busyJson = JSON.stringify(busyIds);

                const teacherPart = a
                    ? `<span class="tt-sv-teacher">👨‍🏫 ${a.teacher_name || a.full_name || a.teacher_code}</span>
                       <button class="tt-teacher-btn tt-teacher-edit" onclick="openAssignTeacherModal(${classId},${svId},${a.id},'${svName.slice(0,20)}',${busyJson})">Sửa</button>
                       <button class="tt-teacher-btn tt-teacher-del"  onclick="deleteStudentTeacher(${a.id})">Xóa</button>`
                    : `<button class="tt-add-teacher-btn" onclick="openAssignTeacherModal(${classId},${svId},0,'${svName.slice(0,20)}',${busyJson})">+ Thêm GV</button>`;

                return `<div class="tt-sv-row">
                    <span class="tt-sv-name ${paid?'tt-sv-paid':'tt-sv-unpaid'}" title="${paid?'Đã TT':'Chưa TT'}">${e.full_name || e.student_code}</span>
                    <div class="tt-sv-teacher-wrap">${teacherPart}</div>
                </div>`;
            }).join('')}
        </div>`;
    }

    const weekStart = weekDates[0];
    const weekEnd   = weekDates[6];

    // Determine if this entire week is before/after class range
    const weekStartDay = _toDay(weekStart.toISOString());
    const weekEndDay   = _toDay(weekEnd.toISOString());
    const weekBeforeClass = classStartDay && weekEndDay   < classStartDay;
    const weekAfterClass  = classEndDay   && weekStartDay > classEndDay;

    const classRangeTxt = (classStartDay && classEndDay)
        ? `<span style="font-size:11px;color:var(--text-faint)">📅 ${_fmtDMY(classStartDay)} – ${_fmtDMY(classEndDay)}${numSessions ? ` · ${numSessions} buổi` : ''}</span>`
        : '';

    const html = `
    <div class="tt-nav-bar">
        <div class="tt-nav-left">
            <span class="tt-class-chip">${classCode}</span>
            <span class="tt-course-name">${courseName}</span>
            ${classRangeTxt}
        </div>
        <div class="tt-nav-center">
            <button class="tt-nav-btn" onclick="_ttWeekOffset--;loadSchedules()">&#8249; Trở về</button>
            <button class="tt-nav-btn tt-nav-today" onclick="_ttWeekOffset=0;loadSchedules()">Hiện tại</button>
            <span class="tt-week-label">${_fmtDMY(weekStart)} – ${_fmtDMY(weekEnd)}</span>
            <button class="tt-nav-btn" onclick="_ttWeekOffset++;loadSchedules()">Tiếp &#8250;</button>
        </div>
        <div class="tt-nav-right">
            <span style="font-size:12px;color:var(--text-faint)">${rows.length} lịch</span>
        </div>
    </div>
    ${weekBeforeClass ? `<div class="tt-out-of-range">⏳ Tuần này trước ngày khai giảng (${_fmtDMY(classStartDay)})</div>` : ''}
    ${weekAfterClass  ? `<div class="tt-out-of-range">🏁 Lớp đã kết thúc vào ${_fmtDMY(classEndDay)}</div>` : ''}
    <div class="timetable-wrap">
        <table class="timetable">
            <thead>
                <tr>
                    <th class="tt-head-period">Ca học</th>
                    ${dayOrder.map(d => {
                        const dt = weekDates[dayDateIdx[d]];
                        return `<th class="tt-head-day"><div class="tt-head-day-name">${dayLabels[d]}</div><div class="tt-head-day-date">${_fmtDM(dt)}</div></th>`;
                    }).join('')}
                </tr>
            </thead>
            <tbody>
                ${periods.map(p => `
                <tr class="tt-period-row">
                    <td class="tt-period-label">
                        <span class="tt-period-name">${p.label}</span>
                        <span class="tt-period-sub">${p.sub}</span>
                    </td>
                    ${dayOrder.map(d => {
                        const cells    = grid[p.key][d] || [];
                        const cellDate = _toDay(weekDates[dayDateIdx[d]].toISOString());
                        const outOfRange = (classStartDay && cellDate < classStartDay) ||
                                           (classEndDay   && cellDate > classEndDay);
                        if (!cells.length || outOfRange) return `<td class="tt-cell tt-cell-empty${outOfRange?' tt-cell-closed':''}"></td>`;
                        return `<td class="tt-cell">${cells.map(s => `
                            <div class="tt-item" style="border-left:3px solid ${typeColor[s.schedule_type]||'#6366f1'};background:${typeBg[s.schedule_type]||'rgba(99,102,241,.1)'}">
                                <div class="tt-item-time">${s.start_time.slice(0,5)} – ${s.end_time.slice(0,5)}</div>
                                <div class="tt-item-course">${courseName}</div>
                                ${studentTeacherBlock()}
                                <div class="tt-item-type" style="color:${typeColor[s.schedule_type]||'#6366f1'}">${typeLabel[s.schedule_type]||s.schedule_type}</div>
                                <button class="tt-del-btn" title="Xóa buổi" onclick='deleteRecord("/schedules/${s.id}","buổi ${dayLabels[d]} ${s.start_time.slice(0,5)}",loadSchedules)'>✕</button>
                            </div>`).join('')}</td>`;
                    }).join('')}
                </tr>`).join('')}
            </tbody>
        </table>
    </div>
    <div class="tt-legend">
        ${Object.entries(typeLabel).map(([k,v])=>`
        <span class="tt-legend-item">
            <span class="tt-legend-dot" style="background:${typeColor[k]}"></span>${v}
        </span>`).join('')}
    </div>`;

    setHtml('schedules-table', html);
}

async function openAddScheduleModal() {
    const preselectedClassId = document.getElementById('schedule-class-id')?.value || '';
    openModal('modal_add_schedule', `<div class="loading-placeholder" style="padding:24px 0">${t('loading')}</div>`, 'btn_add_schedule', null);

    const classRes = await fetchAPI('/classes?limit=200');
    const classes = classRes?.ok ? (classRes.data.data || []) : [];
    const classOpts = classes.length
        ? classes.map(c => `<option value="${c.id}" ${c.id == preselectedClassId ? 'selected' : ''}>[${c.class_code}] ${c.course_name || ''} (${c.status})</option>`).join('')
        : `<option value="" disabled>Không có lớp nào</option>`;

    const days = [
        [2,'Thứ Hai'],[3,'Thứ Ba'],[4,'Thứ Tư'],[5,'Thứ Năm'],
        [6,'Thứ Sáu'],[7,'Thứ Bảy'],[1,'Chủ Nhật'],
    ];

    document.getElementById('modal-body').innerHTML = `
        ${field('Lớp học *', `<select id="f-sci"><option value="">-- Chọn lớp --</option>${classOpts}</select>`)}
        ${field('Thứ trong tuần *', `<select id="f-sdow">${days.map(([v,l]) => `<option value="${v}">${l}</option>`).join('')}</select>`)}
        ${field('Giờ bắt đầu *', `<input id="f-sst" type="time" value="08:00">`)}
        ${field('Giờ kết thúc *', `<input id="f-set" type="time" value="10:00">`)}
        ${field('Loại lịch', `<select id="f-stype">
            <option value="REGULAR">📘 Định kỳ (thường xuyên)</option>
            <option value="EXTRA">📗 Bổ sung</option>
            <option value="MAKEUP">📙 Bù giờ</option>
        </select>`)}
    `;

    _modalCb = async () => {
        const p = {
            class_id:      ival('f-sci'),
            day_of_week:   ival('f-sdow'),
            start_time:    val('f-sst'),
            end_time:      val('f-set'),
            schedule_type: val('f-stype'),
        };
        if (!p.class_id || !p.start_time || !p.end_time) {
            showToast('Vui lòng chọn lớp và điền giờ học', 'warning'); return;
        }
        if (p.start_time >= p.end_time) {
            showToast('Giờ kết thúc phải sau giờ bắt đầu', 'warning'); return;
        }
        const res = await fetchAPI('/schedules', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) {
            showToast('Tạo lịch học thành công', 'success');
            closeModal();
            const sel = document.getElementById('schedule-class-id');
            if (sel) sel.value = p.class_id;
            loadSchedules();
        } else {
            const err = res?.data?.error || 'Lỗi không xác định';
            const det = res?.data?.details;
            let msg = err;
            if (det?.length > 0) msg += ` — trùng với lớp "${det[0]?.class_code || ''}"`;
            showToast('Lỗi tạo lịch: ' + msg, 'error');
        }
    };
}

// ============================================================
// ENROLLMENTS
// ============================================================
async function loadEnrollments() {
    loading('enrollments-table');
    const filterPay    = document.getElementById('enroll-filter-pay')?.value    || '';
    const filterStatus = document.getElementById('enroll-filter-status')?.value || '';
    const res = await fetchAPI('/enrollments');
    if (!res?.ok) { errState('enrollments-table'); return; }

    let rows = res.data.data || [];
    if (filterPay)    rows = rows.filter(r => r.payment_status === filterPay);
    if (filterStatus) rows = rows.filter(r => r.status === filterStatus);

    if (rows.length === 0) {
        setHtml('enrollments-table', '<p style="color:var(--text-muted);text-align:center;padding:32px 0">Không có dữ liệu phù hợp</p>');
        return;
    }

    setHtml('enrollments-table', makeTable([
        { key: 'id',             label: 'ID' },
        { key: 'student_code',   label: 'Mã HV' },
        { key: 'full_name',      label: 'Họ tên' },
        { key: 'class_code',     label: 'Lớp',     render: r => r.class_code || '—' },
        { key: 'course_name',    label: 'Khóa học', render: r => r.course_name || '—' },
        { key: 'enrollment_date',label: 'Ngày đăng ký', render: r => fmtDate(r.enrollment_date) },
        { key: 'status',         label: 'Trạng thái ĐK', render: r => statusBadge(r.status) },
        { key: 'tuition_amount', label: 'Học phí', render: r => fmtCurrency(r.tuition_amount || 0) },
        { key: 'payment_status', label: 'Thanh toán', render: r => statusBadge(r.payment_status || 'UNPAID') },
        { key: 'payment_date',   label: 'Ngày TT',    render: r => r.payment_date ? fmtDate(r.payment_date) : '—' },
        { key: 'payment_method', label: 'Hình thức',  render: r => r.payment_method || '—' },
        { key: '_act', label: '', render: r => {
            const isPaid = r.payment_status === 'PAID' || r.payment_status === 'COMPLETED';
            const payBtn = !isPaid
                ? `<button class="btn-pay" onclick='quickPayTuition(${r.tuition_id || 0},${r.id},${r.class_id || 0},loadEnrollments)'>Thanh toán</button>`
                : '';
            return `<td class="td-actions">
                ${payBtn}
                <button class="btn-edit" onclick='openEditEnrollmentModal(${JSON.stringify(r)})'>Sửa</button>
                <button class="btn-delete" onclick='deleteRecord("/enrollments/${r.id}","đăng ký #${r.id}",loadEnrollments)'>Xóa</button>
            </td>`;
        }},
    ], rows));
}

function cancelPayment(enrollmentId, tuitionId, reloadFn) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
        <div class="confirm-box">
            <div class="confirm-icon">↩️</div>
            <div class="confirm-title">Hủy thanh toán?</div>
            <div class="confirm-msg">Xác nhận hoàn tiền và chuyển trạng thái về <strong>Chưa thanh toán</strong>.<br>
                <span style="color:#f87171;font-size:12px">Lịch học liên quan sẽ không bị xóa.</span>
            </div>
            <div class="confirm-actions">
                <button class="confirm-cancel" id="cfm-ref-no">Hủy bỏ</button>
                <button class="confirm-ok" id="cfm-ref-ok" style="background:#f59e0b">Xác nhận hoàn tiền</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    document.getElementById('cfm-ref-no').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    document.getElementById('cfm-ref-ok').onclick = async () => {
        overlay.remove();
        const r1 = await fetchAPI(`/enrollments/${enrollmentId}`, {
            method: 'PUT',
            body: JSON.stringify({ payment_status: 'REFUNDED' }),
        });
        if (r1?.ok) { showToast('Đã hủy thanh toán, chuyển sang Hoàn tiền', 'warning'); reloadFn(); }
        else showToast('Lỗi: ' + (r1?.data?.error || ''), 'error');
    };
}

// Tạo picker lịch học: mỗi thứ có khung giờ riêng
function addHours(timeStr, h) {
    const [hh, mm] = timeStr.split(':').map(Number);
    const totalMin = hh * 60 + mm + h * 60;
    const nh = Math.floor(((totalMin % 1440) + 1440) % 1440 / 60);
    const nm = ((totalMin % 60) + 60) % 60;
    return `${String(nh).padStart(2,'0')}:${String(nm).padStart(2,'0')}`;
}

function buildDaySchedulePicker() {
    const days = [
        {v:2,l:'Thứ 2'},{v:3,l:'Thứ 3'},{v:4,l:'Thứ 4'},
        {v:5,l:'Thứ 5'},{v:6,l:'Thứ 6'},{v:7,l:'Thứ 7'},{v:1,l:'Chủ nhật'},
    ];
    return `
    <div class="day-schedule-list">
        ${days.map(d => `
        <div class="day-schedule-row">
            <label class="day-pill" id="dpill-${d.v}">
                <input type="checkbox" name="sched_day" value="${d.v}"
                    onchange="(function(el){
                        document.getElementById('dpill-${d.v}').classList.toggle('selected', el.checked);
                        document.getElementById('dtime-${d.v}').style.display = el.checked ? 'flex' : 'none';
                    })(this)">
                ${d.l}
            </label>
            <div class="day-time-inputs" id="dtime-${d.v}" style="display:none">
                <input type="time" id="ds-${d.v}" value="17:00" class="day-time-input"
                    oninput="document.getElementById('de-${d.v}').value=addHours(this.value,2)">
                <span class="day-time-sep">→</span>
                <input type="time" id="de-${d.v}" value="19:00" class="day-time-input"
                    oninput="document.getElementById('ds-${d.v}').value=addHours(this.value,-2)">
            </div>
        </div>`).join('')}
    </div>`;
}

function getScheduleData() {
    return [1,2,3,4,5,6,7]
        .filter(d => {
            const cb = document.querySelector(`input[name="sched_day"][value="${d}"]`);
            return cb && cb.checked;
        })
        .map(d => ({
            day:   d,
            start: document.getElementById(`ds-${d}`)?.value || '17:00',
            end:   document.getElementById(`de-${d}`)?.value || '19:00',
        }))
        .filter(item => item.start < item.end);
}

async function quickPayTuition(tuitionId, enrollmentId, classId, reloadFn) {
    const methods = [['CASH','Tiền mặt'],['BANK_TRANSFER','Chuyển khoản'],['CARD','Thẻ']];

    openModal('Thanh toán & Lịch học', `
        <div class="pay-confirmed-banner">💳 Xác nhận thanh toán học phí</div>
        ${field('Hình thức thanh toán', `<select id="qp-method">${methods.map(([v,l]) => `<option value="${v}">${l}</option>`).join('')}</select>`)}
        <div class="schedule-picker-section">
            <div class="schedule-picker-title">📅 Lịch học của học viên</div>
            <div class="schedule-picker-hint">
                Chọn thứ và nhập <strong>giờ bắt đầu</strong> — giờ kết thúc tự động +2 tiếng.<br>
                <span style="font-size:11px">Mỗi buổi học cố định <strong>2 tiếng</strong>.</span>
            </div>
            ${buildDaySchedulePicker()}
            <p style="font-size:11px;color:var(--text-faint);margin-top:10px">
                Sau khi xác nhận, admin sẽ phân công giáo viên phù hợp cho từng buổi.
            </p>
        </div>
    `, 'Xác nhận thanh toán', async () => {
        const method    = val('qp-method');
        const schedules = getScheduleData();

        if (schedules.length === 0) {
            showToast('Vui lòng chọn ít nhất một buổi học và kiểm tra khung giờ', 'warning'); return;
        }
        const invalidDay = schedules.find(s => s.start >= s.end);
        if (invalidDay) {
            showToast('Giờ kết thúc phải sau giờ bắt đầu', 'warning'); return;
        }

        const r1 = await fetchAPI(`/enrollments/${enrollmentId}`, {
            method: 'PUT',
            body: JSON.stringify({ payment_status: 'PAID', payment_method: method }),
        });

        if (tuitionId) {
            await fetchAPI('/tuitions/pay', {
                method: 'POST',
                body: JSON.stringify({ payment_id: tuitionId, payment_method: method }),
            });
        }

        if (r1?.ok) {
            if (classId && schedules.length > 0) {
                await Promise.all(schedules.map(s =>
                    fetchAPI('/schedules', {
                        method: 'POST',
                        body: JSON.stringify({
                            class_id:      classId,
                            day_of_week:   s.day,
                            start_time:    s.start,
                            end_time:      s.end,
                            schedule_type: 'REGULAR',
                        }),
                    })
                ));
                const dayNames = {1:'Chủ nhật',2:'Thứ 2',3:'Thứ 3',4:'Thứ 4',5:'Thứ 5',6:'Thứ 6',7:'Thứ 7'};
                const summary  = schedules.map(s => `${dayNames[s.day]} (${s.start}–${s.end})`).join(', ');
                showToast(`Thanh toán thành công! Lịch: ${summary}. Vui lòng phân công giáo viên.`, 'success');
            } else {
                showToast('Thanh toán thành công!', 'success');
            }
            closeModal();
            reloadFn();
        } else {
            showToast('Lỗi: ' + (r1?.data?.error || ''), 'error');
        }
    }, true);
}

async function openAddEnrollmentModal() {
    openModal('modal_add_enrollment', `<div class="loading-placeholder" style="padding:32px 0">${t('loading')}</div>`, 'btn_add_enrollment', null);

    const [studentRes, classRes] = await Promise.all([
        fetchAPI('/students?limit=500'),
        fetchAPI('/classes?limit=200'),
    ]);

    const students = studentRes?.ok ? (studentRes.data.data || []) : [];
    const classes  = classRes?.ok  ? (classRes.data.data  || []) : [];

    const studentOpts = students.length
        ? students.map(s => `<option value="${s.id}">[${s.student_code}] ${s.full_name}</option>`).join('')
        : `<option value="" disabled>Không có học viên</option>`;

    const classOpts = classes.length
        ? classes.map(c => `<option value="${c.id}">[${c.class_code}] ${c.course_name || ''} — ${c.status}</option>`).join('')
        : `<option value="" disabled>Không có lớp học</option>`;

    document.getElementById('modal-body').innerHTML = `
        ${field('lbl_student_id', `<select id="f-esi"><option value="">-- Chọn học viên --</option>${studentOpts}</select>`)}
        ${field('lbl_class_id_f', `<select id="f-eci"><option value="">-- Chọn lớp học --</option>${classOpts}</select>`)}
        ${field('lbl_payment_status', `<select id="f-eps">
            <option value="UNPAID">Chưa thanh toán</option>
            <option value="PAID">Đã thanh toán</option>
        </select>`)}
        ${field('lbl_status', `<select id="f-est">
            <option value="ACTIVE">Đang học</option>
            <option value="DROPPED">Đã nghỉ</option>
            <option value="COMPLETED">Hoàn thành</option>
        </select>`)}
    `;

    _modalCb = async () => {
        const p = {
            student_id:     ival('f-esi'),
            class_id:       ival('f-eci'),
            payment_status: val('f-eps'),
            status:         val('f-est'),
        };
        if (!p.student_id || !p.class_id) { showToast(t('toast_student_req'), 'warning'); return; }
        const res = await fetchAPI('/enrollments', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_enroll_ok'), 'success'); closeModal(); loadEnrollments(); }
        else showToast(t('toast_enroll_err') + ': ' + (res?.data?.error || ''), 'error');
    };
}

async function openEditEnrollmentModal(r) {
    openModal('modal_edit_enrollment', `<div class="loading-placeholder" style="padding:32px 0">${t('loading')}</div>`, 'btn_save', null);
    document.getElementById('modal-title').textContent = `Sửa đăng ký #${r.id}`;

    const [studentRes, classRes] = await Promise.all([
        fetchAPI('/students?limit=500'),
        fetchAPI('/classes?limit=200'),
    ]);

    const students = studentRes?.ok ? (studentRes.data.data || []) : [];
    const classes  = classRes?.ok  ? (classRes.data.data  || []) : [];

    const studentOpts = students.map(s =>
        `<option value="${s.id}" ${s.id == r.student_id ? 'selected' : ''}>[${s.student_code}] ${s.full_name}</option>`
    ).join('');

    const classOpts = classes.map(c =>
        `<option value="${c.id}" ${c.id == r.class_id ? 'selected' : ''}>[${c.class_code}] ${c.course_name || ''} — ${c.status}</option>`
    ).join('');

    const payStatuses = [['UNPAID','Chưa thanh toán'],['PAID','Đã thanh toán'],['REFUNDED','Hoàn tiền']];
    const enrStatuses = [['ACTIVE','Đang học'],['DROPPED','Đã nghỉ'],['COMPLETED','Hoàn thành']];

    document.getElementById('modal-body').innerHTML = `
        ${field('lbl_student_id',     `<select id="fe-esi"><option value="">-- Chọn học viên --</option>${studentOpts}</select>`)}
        ${field('lbl_class_id_f',     `<select id="fe-eci"><option value="">-- Chọn lớp học --</option>${classOpts}</select>`)}
        ${field('lbl_payment_status', `<select id="fe-eps">${payStatuses.map(([v,l]) => `<option value="${v}" ${v===r.payment_status?'selected':''}>${l}</option>`).join('')}</select>`)}
        ${field('lbl_status',         `<select id="fe-est">${enrStatuses.map(([v,l]) => `<option value="${v}" ${v===r.status?'selected':''}>${l}</option>`).join('')}</select>`)}
    `;

    _modalCb = async () => {
        const body = {
            student_id:     ival('fe-esi') || null,
            class_id:       ival('fe-eci') || null,
            payment_status: val('fe-eps'),
            status:         val('fe-est'),
        };
        const res = await fetchAPI(`/enrollments/${r.id}`, { method: 'PUT', body: JSON.stringify(body) });
        if (res?.ok) { showToast('Cập nhật đăng ký thành công', 'success'); closeModal(); loadEnrollments(); }
        else showToast('Lỗi: ' + (res?.data?.error || ''), 'error');
    };
}

// ============================================================
// ATTENDANCE
// ============================================================
async function loadAttendance() {
    const classId = document.getElementById('att-class-id')?.value;
    if (!classId) { showToast(t('toast_class_id_req'), 'warning'); return; }
    const date = document.getElementById('att-date')?.value || new Date().toISOString().split('T')[0];
    loading('attendance-table');
    const res = await fetchAPI(`/attendance?class_id=${classId}&date=${date}`);
    if (!res?.ok) { errState('attendance-table'); return; }
    setHtml('attendance-table', makeTable([
        { key: 'id',                label: t('col_id') },
        { key: 'student_code',      label: t('col_student_code') },
        { key: 'full_name',         label: t('col_full_name') },
        { key: 'attendance_date',   label: t('col_att_date'), render: r => fmtDate(r.attendance_date) },
        { key: 'attendance_status', label: t('col_att_status'), render: r => statusBadge(r.attendance_status) },
        { key: 'note',              label: t('col_note'), render: r => r.note || '—' },
        { key: '_act', label: '', render: r => `<td class="td-actions"><button class="btn-delete" onclick='deleteRecord("/attendance/${r.id}","điểm danh #${r.id}",loadAttendance)'>Xóa</button></td>` },
    ], res.data.data));
}

function openAddAttendanceModal() {
    const today = new Date().toISOString().split('T')[0];
    openModal('modal_add_attendance', `
        ${field('lbl_class_id_f', `<input id="f-xci" type="number" min="1" placeholder="ID">`)}
        ${field('lbl_student_id', `<input id="f-xsi" type="number" min="1" placeholder="ID">`)}
        ${field('lbl_att_date',   `<input id="f-xd" type="date" value="${today}">`)}
        ${field('lbl_att_status', `<select id="f-xst"><option value="PRESENT">${t('opt_present')}</option><option value="ABSENT">${t('opt_absent')}</option></select>`)}
        ${field('lbl_att_note',   `<input id="f-xn" type="text" placeholder="${t('col_note')}">`)}
    `, 'btn_add_attendance', async () => {
        const p = { class_id: ival('f-xci'), student_id: ival('f-xsi'), attendance_date: val('f-xd'), attendance_status: val('f-xst'), note: val('f-xn') };
        if (!p.class_id || !p.student_id || !p.attendance_date) { showToast(t('toast_required'), 'warning'); return; }
        const res = await fetchAPI('/attendance', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_att_ok'), 'success'); closeModal(); loadAttendance(); }
        else showToast(t('toast_att_err') + ': ' + (res?.data?.error || ''), 'error');
    });
}

// ============================================================
// TUITIONS
// ============================================================
async function loadTuitions(byStudent = false) {
    loading('tuitions-table');
    const sid = byStudent ? document.getElementById('tuition-student-id')?.value : '';
    const endpoint = sid ? `/tuitions?student_id=${sid}` : '/tuitions';
    const res = await fetchAPI(endpoint);
    if (!res?.ok) { errState('tuitions-table', 'error_no_perm'); return; }
    setHtml('tuitions-table', makeTable([
        { key: 'id',             label: t('col_id') },
        { key: 'student_code',   label: t('col_student_code') },
        { key: 'full_name',      label: t('col_full_name') },
        { key: 'amount',         label: t('col_amount'), render: r => fmtCurrency(r.amount) },
        { key: 'payment_date',   label: t('col_payment_date'), render: r => fmtDate(r.payment_date) },
        { key: 'payment_method', label: t('col_payment_method'), render: r => r.payment_method || '—' },
        { key: 'payment_status', label: t('col_payment_status'), render: r => statusBadge(r.payment_status) },
        { key: '_act', label: '', render: r => `<td class="td-actions">
            <button class="btn-delete" onclick='deleteRecord("/tuitions/${r.id}","học phí #${r.id}",loadTuitions)'>Xóa</button>
        </td>` },
    ], res.data.data));
}

function openPayTuitionModal() {
    openModal('modal_pay_tuition', `
        ${field('lbl_payment_id',     `<input id="f-pid" type="number" min="1" placeholder="ID">`)}
        ${field('lbl_payment_method', `<select id="f-pmt"><option value="CASH">${t('opt_cash')}</option><option value="BANK_TRANSFER">${t('opt_bank')}</option><option value="CARD">${t('opt_card')}</option></select>`)}
    `, 'btn_pay_tuition', async () => {
        const p = { payment_id: ival('f-pid'), payment_method: val('f-pmt') };
        if (!p.payment_id) { showToast(t('toast_payment_req'), 'warning'); return; }
        const res = await fetchAPI('/tuitions/pay', { method: 'POST', body: JSON.stringify(p) });
        if (res?.ok) { showToast(t('toast_pay_ok'), 'success'); closeModal(); loadTuitions(); }
        else showToast(t('toast_pay_err') + ': ' + (res?.data?.error || ''), 'error');
    });
}

// ============================================================
// REPORTS
// ============================================================
async function loadReports() {
    await Promise.all([loadRevenueReport(), loadStudentsReport()]);
    loadTeacherHours();
}

async function loadRevenueReport() {
    loading('revenue-report-table');
    const res = await fetchAPI('/reports/revenue');
    if (!res?.ok) { errState('revenue-report-table', 'error_no_perm'); return; }
    setHtml('revenue-report-table', makeTable([
        { key: 'month',         label: t('col_month') },
        { key: 'total_revenue', label: t('col_revenue'), render: r => fmtCurrency(r.total_revenue) },
    ], res.data.data));
}

async function loadTeacherHours() {
    loading('teacher-hours-table');
    const month = document.getElementById('teacher-hours-month')?.value || '';
    const res = await fetchAPI('/reports/teacher-hours' + (month ? `?month=${month}` : ''));
    if (!res?.ok) { errState('teacher-hours-table', 'error_no_perm'); return; }
    setHtml('teacher-hours-table', makeTable([
        { key: 'teacher_code',   label: t('col_teacher_code') },
        { key: 'full_name',      label: t('col_teacher_name') },
        { key: 'total_sessions', label: t('col_sessions') },
        { key: 'actual_hours',   label: t('col_actual_hours'), render: r => parseFloat(r.actual_hours||0).toFixed(1)+'h' },
        { key: 'workload_status',label: t('col_workload'), render: r => {
            const s = r.workload_status || '';
            if (s.includes('VƯỢT') || s.includes('EXCEED')) return mkBadge(t('workload_over'),  'active');
            if (s.includes('ĐẠT')  || s.includes('MEETS'))  return mkBadge(t('workload_meet'),  'ongoing');
            if (s.includes('THIẾU')|| s.includes('BELOW'))  return mkBadge(t('workload_under'), 'unpaid');
            return mkBadge(s||'—', 'inactive');
        }},
    ], res.data.data));
}

async function loadStudentsReport() {
    loading('students-report-table');
    const res = await fetchAPI('/reports/students');
    if (!res?.ok) { errState('students-report-table', 'error_no_perm'); return; }
    const statusRows = res.data.student_status_count || [];
    const total = statusRows.reduce((s, r) => s + parseInt(r.count || 0), 0);
    setHtml('students-report-table',
        `<p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">
            ${t('total_students')}: <strong style="color:var(--text);font-size:18px">${total}</strong> ${t('unit_students')}
        </p>` +
        makeTable([
            { key: 'status', label: t('col_status'), render: r => statusBadge(r.status) },
            { key: 'count',  label: t('col_sessions').replace('Số buổi','').trim() || '#' },
        ], statusRows)
    );
}

// ============================================================
// NOTIFICATIONS
// ============================================================
async function loadNotifications() {
    setHtml('notifications-list', `<div class="loading-placeholder">${t('loading_notif')}</div>`);
    const res = await fetchAPI('/notifications');
    if (!res?.ok) { errState('notifications-list', 'error_load'); return; }
    const notifs = res.data.data || [];

    const unread = notifs.filter(n => !n.is_read).length;
    const badgeEl = document.getElementById('notif-badge');
    if (badgeEl) { badgeEl.textContent = unread; badgeEl.style.display = unread > 0 ? 'inline-block' : 'none'; }

    if (notifs.length === 0) {
        setHtml('notifications-list', `<div class="empty-state"><div class="empty-icon">🔔</div><p>${t('no_notif')}</p></div>`);
        return;
    }
    setHtml('notifications-list', notifs.map(n => `
        <div class="notif-item ${n.is_read ? '' : 'unread'}" data-id="${n.id}" onclick="markNotifRead(${n.id}, this)">
            <div class="notif-icon">${n.is_read ? '🔔' : '🔴'}</div>
            <div class="notif-content">
                <div class="notif-title">${n.title || t('nav_notifications')}</div>
                <div class="notif-body">${n.content || ''}</div>
                <div class="notif-time">${fmtDate(n.created_at)}</div>
            </div>
        </div>
    `).join(''));
}

async function markNotifRead(notificationId, el) {
    if (!el.classList.contains('unread')) return;
    const res = await fetchAPI('/notifications/read', { method: 'POST', body: JSON.stringify({ notification_id: notificationId }) });
    if (res?.ok) {
        el.classList.remove('unread');
        el.querySelector('.notif-icon').textContent = '🔔';
        const badgeEl = document.getElementById('notif-badge');
        if (badgeEl) {
            const next = Math.max(0, (parseInt(badgeEl.textContent) || 0) - 1);
            badgeEl.textContent = next;
            badgeEl.style.display = next > 0 ? 'inline-block' : 'none';
        }
    }
}
