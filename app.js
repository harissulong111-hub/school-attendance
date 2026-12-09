// =========================================================
// E-Attendance v.3 - Main Application Logic
// โรงเรียนบ้านกาหยี สพป.ปัตตานี เขต 1
// =========================================================

// 1. Firebase Initialization & Auth
const firebaseConfig = {
    apiKey: "AIzaSyBZRq6svRTueE7vm1Nq_1HTc9XoF7md5dA",
    authDomain: "school-attendance-system-bb6fd.firebaseapp.com",
    projectId: "school-attendance-system-bb6fd",
    storageBucket: "school-attendance-system-bb6fd.firebasestorage.app",
    messagingSenderId: "759416871053",
    appId: "1:759416871053:web:b35232dbe27a952df12ac4",
    measurementId: "G-W4QSQND8KJ"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();
const auth = firebase.auth();

// =========================================================
// 2. Application State
// =========================================================
const classesList = ['อ.1', 'อ.2', 'อ.3', 'ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];

const defaultStudentsData = {
    'อ.1': { male: 2, female: 4 },
    'อ.2': { male: 0, female: 5 },
    'อ.3': { male: 7, female: 3 },
    'ป.1': { male: 7, female: 3 },
    'ป.2': { male: 8, female: 6 },
    'ป.3': { male: 3, female: 4 },
    'ป.4': { male: 8, female: 4 },
    'ป.5': { male: 5, female: 0 },
    'ป.6': { male: 6, female: 7 }
};

let currentUserEmail = null;
let attendancePieChart = null;
let gradeBarChart = null;
let attendanceTrendChart = null;
let currentTrendRange = 7;
let previousRecordedSummary = null;
let currentPerGradeStats = [];

// =========================================================
// 3. UI Feedback System (Toast & Confirm Modal)
// =========================================================
function showToast(type, title, message = '', duration = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const palette = {
        success: {
            icon: 'fa-circle-check',
            iconWrap: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
            border: 'border-emerald-500/25'
        },
        error: {
            icon: 'fa-circle-xmark',
            iconWrap: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
            border: 'border-rose-500/25'
        },
        warning: {
            icon: 'fa-triangle-exclamation',
            iconWrap: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
            border: 'border-amber-500/25'
        },
        info: {
            icon: 'fa-circle-info',
            iconWrap: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
            border: 'border-sky-500/25'
        }
    };

    const style = palette[type] || palette.info;
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto glass-modal rounded-2xl p-3.5 border ${style.border} flex items-start gap-3 animate-toast-in shadow-lg`;

    toast.innerHTML = `
        <div class="w-8 h-8 rounded-xl ${style.iconWrap} flex items-center justify-center shrink-0 text-sm">
            <i class="fa-solid ${style.icon}"></i>
        </div>
        <div class="flex-1 min-w-0 pt-0.5">
            <p class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${escapeHtml(title)}</p>
            ${message ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed whitespace-pre-line">${escapeHtml(message)}</p>` : ''}
        </div>
        <button type="button" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 text-xs shrink-0" aria-label="ปิดการแจ้งเตือน">
            <i class="fa-solid fa-xmark"></i>
        </button>
    `;

    const closeBtn = toast.querySelector('button');
    const removeToast = () => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px) scale(0.96)';
        toast.style.transition = 'all 0.2s ease';
        setTimeout(() => toast.remove(), 200);
    };

    closeBtn.addEventListener('click', removeToast);
    container.appendChild(toast);

    if (duration > 0) {
        setTimeout(removeToast, duration);
    }
}

function showConfirm({ title = 'ยืนยันการทำรายการ', message = '', confirmText = 'ยืนยัน', cancelText = 'ยกเลิก', tone = 'primary' } = {}) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        const titleEl = document.getElementById('confirm-title');
        const msgEl = document.getElementById('confirm-message');
        const okBtn = document.getElementById('confirm-ok-btn');
        const cancelBtn = document.getElementById('confirm-cancel-btn');
        const iconWrap = document.getElementById('confirm-icon-wrap');
        const iconEl = document.getElementById('confirm-icon');

        if (!modal || !okBtn || !cancelBtn) {
            resolve(window.confirm(message || title));
            return;
        }

        titleEl.innerText = title;
        msgEl.innerText = message;
        okBtn.innerText = confirmText;
        cancelBtn.innerText = cancelText;

        if (tone === 'danger') {
            okBtn.className = 'px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 transition-all shadow-sm active:scale-[0.98]';
            iconWrap.className = 'w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 text-base';
            iconEl.className = 'fa-solid fa-right-from-bracket';
        } else {
            okBtn.className = 'px-4 py-2 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 transition-all shadow-sm active:scale-[0.98]';
            iconWrap.className = 'w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 text-base';
            iconEl.className = 'fa-solid fa-circle-question';
        }

        const cleanup = (result) => {
            modal.classList.add('hidden');
            okBtn.removeEventListener('click', onOk);
            cancelBtn.removeEventListener('click', onCancel);
            modal.removeEventListener('click', onBackdrop);
            resolve(result);
        };

        const onOk = () => cleanup(true);
        const onCancel = () => cleanup(false);
        const onBackdrop = (e) => { if (e.target === modal) cleanup(false); };

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        modal.addEventListener('click', onBackdrop);

        modal.classList.remove('hidden');
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// =========================================================
// 4. Authentication Observer & Handlers
// =========================================================
auth.onAuthStateChanged((user) => {
    const loginOverlay = document.getElementById('login-overlay');
    const userNameBadge = document.getElementById('current-user-name');

    if (user) {
        currentUserEmail = user.email;
        if (loginOverlay) loginOverlay.classList.add('hidden');
        if (userNameBadge) userNameBadge.innerText = user.email;
        setTimeout(() => {
            loadStudentMasterDataFromServer();
        }, 200);
    } else {
        currentUserEmail = null;
        if (loginOverlay) loginOverlay.classList.remove('hidden');
        if (userNameBadge) userNameBadge.innerText = 'ไม่ได้เข้าสู่ระบบ';
    }
}, (error) => {
    console.error('Auth State Error:', error);
});

function togglePasswordVisibility() {
    const passwordInput = document.getElementById('login-password');
    const eyeIcon = document.getElementById('login-eye-icon');
    if (!passwordInput) return;

    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    if (eyeIcon) {
        eyeIcon.className = isHidden ? 'fa-regular fa-eye-slash text-sm' : 'fa-regular fa-eye text-sm';
    }
}

function handleLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('login-submit-btn');

    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>กำลังตรวจสอบสิทธิ์...</span>';
    }

    auth.signInWithEmailAndPassword(email, password)
        .then(() => {
            showToast('success', 'เข้าสู่ระบบสำเร็จ', 'ยินดีต้อนรับเข้าสู่ระบบ E-Attendance v.3');
            const loginOverlay = document.getElementById('login-overlay');
            if (loginOverlay) loginOverlay.classList.add('hidden');
        })
        .catch((error) => {
            console.error('Login Error:', error);
            if (error?.code === 'auth/operation-not-supported-in-this-environment' || window.location?.protocol === 'file:') {
                const banner = document.getElementById('protocol-warning-banner');
                if (banner) banner.classList.remove('hidden');
                showToast('warning', 'ไม่รองรับการล็อกอินผ่าน file://', 'กรุณาเปิดเว็บผ่าน http://localhost หรือ Web Server (เช่น VS Code Live Server / python -m http.server)', 7000);
            } else if (error?.code === 'auth/too-many-requests') {
                showToast('error', 'พยายามเข้าสู่ระบบหลายครั้งเกินไป', 'กรุณารอสักครู่แล้วลองใหม่อีกครั้ง');
            } else if (error?.code === 'auth/network-request-failed') {
                showToast('error', 'เชื่อมต่อเครือข่ายไม่ได้', 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต');
            } else {
                showToast('error', 'ไม่สามารถเข้าสู่ระบบได้', 'รหัสผ่านไม่ถูกต้อง หรือไม่พบอีเมลผู้ใช้งานนี้ในระบบ');
            }
        })
        .finally(() => {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-arrow-right-to-bracket"></i> <span>ลงชื่อเข้าใช้งาน</span>';
            }
        });
}

async function handleLogout() {
    const confirmed = await showConfirm({
        title: 'ออกจากระบบ',
        message: 'คุณต้องการออกจากระบบบันทึกสถิติการมาเรียนใช่หรือไม่?',
        confirmText: 'ออกจากระบบ',
        cancelText: 'อยู่ต่อ',
        tone: 'danger'
    });

    if (!confirmed) return;

    auth.signOut()
        .then(() => {
            showToast('info', 'ออกจากระบบเรียบร้อยแล้ว', 'กรุณาลงชื่อเข้าใช้ใหม่เมื่อต้องการบันทึกข้อมูล');
            const loginForm = document.getElementById('login-form');
            if (loginForm) loginForm.reset();
            const loginOverlay = document.getElementById('login-overlay');
            if (loginOverlay) loginOverlay.classList.remove('hidden');
        })
        .catch((error) => {
            console.error('Logout Error:', error);
            showToast('error', 'ไม่สามารถออกจากระบบได้', error.message);
        });
}

// =========================================================
// 5. Theme System (Light / Dark Mode) & Chart Theme Sync
// =========================================================
function isDarkMode() {
    return document.documentElement.classList.contains('dark');
}

function syncThemeIcons() {
    const dark = isDarkMode();
    const desktopIcon = document.getElementById('theme-icon');
    const mobileIcon = document.getElementById('theme-icon-mobile');
    const metaTheme = document.getElementById('meta-theme-color');

    if (desktopIcon) {
        desktopIcon.className = dark ? 'fa-solid fa-sun text-sm text-amber-400' : 'fa-solid fa-moon text-sm text-slate-600';
    }
    if (mobileIcon) {
        mobileIcon.className = dark ? 'fa-solid fa-sun text-sm text-amber-400' : 'fa-solid fa-moon text-sm text-slate-600';
    }
    if (metaTheme) {
        metaTheme.setAttribute('content', dark ? '#090d16' : '#f8fafc');
    }
}

function toggleDarkMode() {
    const html = document.documentElement;
    html.classList.toggle('dark');
    const dark = html.classList.contains('dark');
    try {
        localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch (e) {}

    syncThemeIcons();
    updateAllChartThemes();
}

function getChartThemeColors() {
    const dark = isDarkMode();
    return {
        text: dark ? '#cbd5e1' : '#334155',
        muted: dark ? '#64748b' : '#94a3b8',
        grid: dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.06)',
        surface: dark ? '#111827' : '#ffffff',
        tooltipBg: dark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
        tooltipBorder: dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.10)',
        tooltipTitle: dark ? '#f8fafc' : '#0f172a',
        tooltipBody: dark ? '#cbd5e1' : '#475569',
        cyanLine: dark ? '#38bdf8' : '#0284c7',
        emptySlice: dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.22)'
    };
}

function updateAllChartThemes() {
    const colors = getChartThemeColors();

    if (attendancePieChart) {
        attendancePieChart.options.plugins.tooltip.backgroundColor = colors.tooltipBg;
        attendancePieChart.options.plugins.tooltip.titleColor = colors.tooltipTitle;
        attendancePieChart.options.plugins.tooltip.bodyColor = colors.tooltipBody;
        attendancePieChart.options.plugins.tooltip.borderColor = colors.tooltipBorder;
        attendancePieChart.data.datasets[0].borderColor = colors.surface;
        attendancePieChart.update('none');
    }

    if (gradeBarChart) {
        gradeBarChart.options.scales.x.ticks.color = colors.text;
        gradeBarChart.options.scales.y.ticks.color = colors.muted;
        gradeBarChart.options.scales.y.grid.color = colors.grid;
        gradeBarChart.options.plugins.legend.labels.color = colors.text;
        gradeBarChart.options.plugins.tooltip.backgroundColor = colors.tooltipBg;
        gradeBarChart.options.plugins.tooltip.titleColor = colors.tooltipTitle;
        gradeBarChart.options.plugins.tooltip.bodyColor = colors.tooltipBody;
        gradeBarChart.options.plugins.tooltip.borderColor = colors.tooltipBorder;
        gradeBarChart.update('none');
    }

    if (attendanceTrendChart) {
        attendanceTrendChart.options.scales.x.ticks.color = colors.muted;
        attendanceTrendChart.options.scales.y.ticks.color = colors.muted;
        attendanceTrendChart.options.scales.y.grid.color = colors.grid;
        attendanceTrendChart.options.plugins.tooltip.backgroundColor = colors.tooltipBg;
        attendanceTrendChart.options.plugins.tooltip.titleColor = colors.tooltipTitle;
        attendanceTrendChart.options.plugins.tooltip.bodyColor = colors.tooltipBody;
        attendanceTrendChart.options.plugins.tooltip.borderColor = colors.tooltipBorder;
        attendanceTrendChart.data.datasets[0].borderColor = colors.cyanLine;
        attendanceTrendChart.data.datasets[0].pointBackgroundColor = colors.cyanLine;
        attendanceTrendChart.data.datasets[0].pointBorderColor = colors.surface;
        attendanceTrendChart.update('none');
    }
}

// =========================================================
// 6. Navigation, Date Controls & Mobile Sheet Helpers
// =========================================================
function getLocalYYYYMMDD(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function scrollToSection(id, triggerBtn = null) {
    const el = document.getElementById(id);
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (triggerBtn) {
        document.querySelectorAll('.mobile-nav-item').forEach(btn => {
            btn.classList.remove('text-sky-600', 'dark:text-sky-400', 'font-bold');
            btn.classList.add('text-slate-500', 'dark:text-slate-400');
        });
        triggerBtn.classList.remove('text-slate-500', 'dark:text-slate-400');
        triggerBtn.classList.add('text-sky-600', 'dark:text-sky-400', 'font-bold');
    }
}

function openMobileToolsModal() {
    const modal = document.getElementById('mobile-tools-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeMobileToolsModal() {
    const modal = document.getElementById('mobile-tools-modal');
    if (modal) modal.classList.add('hidden');
}

function syncMobileDate(val) {
    if (!val) return;
    const recordDateInput = document.getElementById('record-date');
    if (recordDateInput) recordDateInput.value = val;
    updateThaiDateDisplay(val);
    loadAttendanceData();
}

function shiftRecordDate(deltaDays) {
    const dateInput = document.getElementById('record-date');
    if (!dateInput) return;

    const currentVal = dateInput.value || getLocalYYYYMMDD();
    const parts = currentVal.split('-');
    const dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    dateObj.setDate(dateObj.getDate() + deltaDays);

    const newVal = getLocalYYYYMMDD(dateObj);
    dateInput.value = newVal;
    updateThaiDateDisplay(newVal);
    loadAttendanceData();
}

function jumpToToday() {
    const dateInput = document.getElementById('record-date');
    if (!dateInput) return;
    const todayStr = getLocalYYYYMMDD();
    dateInput.value = todayStr;
    updateThaiDateDisplay(todayStr);
    loadAttendanceData();
}

function updateThaiDateDisplay(dateValue) {
    const displayEl = document.getElementById('thai-date-text');
    const printHeaderEl = document.getElementById('print-thai-date-header');
    const mobileBtnText = document.getElementById('mobile-date-btn-text');
    const mobileDateInput = document.getElementById('mobile-record-date');

    if (!dateValue) return;
    if (mobileDateInput && mobileDateInput.value !== dateValue) {
        mobileDateInput.value = dateValue;
    }

    const parts = dateValue.split('-');
    if (parts.length !== 3) return;

    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const localDate = new Date(year, month, day);

    const daysName = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

    const txtDay = daysName[localDate.getDay()];
    const txtMonth = thaiMonths[month];
    const txtYear = year + 543;

    if (displayEl) {
        const isToday = dateValue === getLocalYYYYMMDD();
        displayEl.innerText = `${isToday ? 'วันนี้ • ' : ''}${day} ${thaiMonthsShort[month]} ${txtYear}`;
    }
    if (printHeaderEl) {
        printHeaderEl.innerText = `วัน ${txtDay} ที่ ${day} เดือน ${txtMonth} พ.ศ. ${txtYear}`;
    }
    if (mobileBtnText) {
        mobileBtnText.innerText = `${day} ${thaiMonthsShort[month]} ${String(txtYear).slice(-2)}`;
    }
}

function setRecordStatusPill(state, submittedBy = '') {
    const pill = document.getElementById('record-status-pill');
    const submittedTextEl = document.getElementById('submitted-by-text');

    if (pill) {
        if (state === 'loading') {
            pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20';
            pill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-sky-500 animate-ping"></span><span>กำลังซิงค์...</span>';
        } else if (state === 'saved') {
            pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20';
            pill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span>บันทึกแล้ว</span>';
        } else {
            pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20';
            pill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span><span>ยังไม่บันทึก</span>';
        }
    }

    if (submittedTextEl) {
        if (state === 'loading') {
            submittedTextEl.innerText = 'กำลังโหลดข้อมูล...';
        } else if (state === 'saved') {
            submittedTextEl.innerText = submittedBy ? `บันทึกโดย ${submittedBy}` : 'บันทึกในระบบแล้ว';
        } else {
            submittedTextEl.innerText = 'ยังไม่มีข้อมูลบันทึกวันนี้';
        }
    }
}

function clearDailyNote() {
    const input = document.getElementById('daily-note');
    if (input) {
        input.value = '';
        input.focus();
    }
}

// =========================================================
// 7. Attendance Table Rendering & Row Calculations
// =========================================================
function renderTable() {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    classesList.forEach((cls) => {
        const defaultData = defaultStudentsData[cls] || { male: 0, female: 0 };
        const totalDefault = defaultData.male + defaultData.female;

        const tr = document.createElement('tr');
        tr.dataset.className = cls;
        tr.className = 'hover:bg-sky-50/40 dark:hover:bg-slate-800/40 transition-colors';

        tr.innerHTML = `
            <td class="py-2.5 px-2 font-bold text-slate-800 dark:text-slate-100 text-center class-name-td sticky-col bg-white dark:bg-slate-900 z-10 border-r border-slate-200/80 dark:border-slate-800">${cls}</td>
            <td class="py-2.5 px-1 text-center"><input type="number" value="${defaultData.male}" readonly class="w-full text-center bg-transparent outline-none font-medium text-slate-500 dark:text-slate-400 cursor-not-allowed male-input px-0"></td>
            <td class="py-2.5 px-1 text-center"><input type="number" value="${defaultData.female}" readonly class="w-full text-center bg-transparent outline-none font-medium text-slate-500 dark:text-slate-400 cursor-not-allowed female-input px-0"></td>
            <td class="py-2.5 px-1 text-center"><input type="number" value="${totalDefault}" readonly class="w-full text-center bg-transparent outline-none font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed total-input px-0"></td>

            <td class="py-2 px-1 text-center"><input type="number" min="0" max="${defaultData.male}" value="" placeholder="-" class="w-full py-1.5 bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/25 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 rounded-lg text-center font-bold outline-none transition-all male-present-input px-0"></td>
            <td class="py-2 px-1 text-center"><input type="number" min="0" max="${defaultData.female}" value="" placeholder="-" class="w-full py-1.5 bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/25 focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 rounded-lg text-center font-bold outline-none transition-all female-present-input px-0"></td>
            <td class="py-2 px-1 text-center"><input type="number" value="" placeholder="0" readonly class="w-full py-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 rounded-lg text-center font-bold present-input cursor-not-allowed px-0"></td>

            <td class="py-2 px-1 text-center"><input type="number" value="0" readonly class="w-full py-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-lg text-center font-bold male-absent-input cursor-not-allowed px-0"></td>
            <td class="py-2 px-1 text-center"><input type="number" value="0" readonly class="w-full py-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-lg text-center font-bold female-absent-input cursor-not-allowed px-0"></td>
            <td class="py-2 px-1 text-center"><input type="number" value="0" readonly class="w-full py-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-lg text-center font-bold absent-input cursor-not-allowed px-0"></td>

            <td class="py-2.5 px-2 text-center font-bold text-emerald-600 dark:text-emerald-400 class-percentage">0.00%</td>
        `;
        tbody.appendChild(tr);
    });

    const totalTr = document.createElement('tr');
    totalTr.id = 'web-total-row';
    totalTr.className = 'bg-slate-100/80 dark:bg-slate-800/70 font-bold';
    totalTr.innerHTML = `
        <td class="py-3 px-2 text-center text-slate-900 dark:text-white font-extrabold sticky-col bg-slate-100 dark:bg-slate-800 z-10 border-r border-slate-200/80 dark:border-slate-700">รวม</td>
        <td class="py-3 px-1 text-center text-slate-700 dark:text-slate-300"><span id="sum-male">0</span></td>
        <td class="py-3 px-1 text-center text-slate-700 dark:text-slate-300"><span id="sum-female">0</span></td>
        <td class="py-3 px-1 text-center text-slate-900 dark:text-white"><span id="sum-total">0</span></td>
        <td class="py-3 px-1 text-center text-sky-600 dark:text-sky-400"><span id="sum-male-present">0</span></td>
        <td class="py-3 px-1 text-center text-pink-600 dark:text-pink-400"><span id="sum-female-present">0</span></td>
        <td class="py-3 px-1 text-center text-emerald-600 dark:text-emerald-400"><span id="sum-present">0</span></td>
        <td class="py-3 px-1 text-center text-rose-600 dark:text-rose-400"><span id="sum-male-absent">0</span></td>
        <td class="py-3 px-1 text-center text-rose-600 dark:text-rose-400"><span id="sum-female-absent">0</span></td>
        <td class="py-3 px-1 text-center text-rose-600 dark:text-rose-400"><span id="sum-absent">0</span></td>
        <td class="py-3 px-2 text-center text-emerald-600 dark:text-emerald-400 hide-on-print" id="sum-percentage">0.00%</td>
    `;
    tbody.appendChild(totalTr);

    document.querySelectorAll('#table-body input').forEach((input) => {
        input.addEventListener('change', (e) => {
            const row = e.target.closest('tr');
            if (!row || row.id === 'web-total-row' || row.id === 'print-extra-row') return;
            const className = row.querySelector('.class-name-td').innerText;
            const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
            const female = parseInt(row.querySelector('.female-input').value, 10) || 0;

            if (e.target.classList.contains('male-present-input') && e.target.value !== '') {
                const mVal = parseInt(e.target.value, 10);
                if (male === 0 && mVal > 0) {
                    showToast('warning', `ชั้น ${className} ไม่มีนักเรียนชาย`, 'ระบบปรับเป็น 0 คนให้อัตโนมัติ กรุณาตรวจเช็กช่อง ชาย/หญิง');
                    e.target.value = 0;
                } else if (mVal > male) {
                    showToast('warning', `ชั้น ${className} เกินจำนวนนักเรียนชาย`, `ระบุได้สูงสุด ${male} คน`);
                    e.target.value = male;
                } else if (mVal < 0) {
                    e.target.value = 0;
                }
            }

            if (e.target.classList.contains('female-present-input') && e.target.value !== '') {
                const fVal = parseInt(e.target.value, 10);
                if (female === 0 && fVal > 0) {
                    showToast('warning', `ชั้น ${className} ไม่มีนักเรียนหญิง`, 'ระบบปรับเป็น 0 คนให้อัตโนมัติ กรุณาตรวจเช็กช่อง ชาย/หญิง');
                    e.target.value = 0;
                } else if (fVal > female) {
                    showToast('warning', `ชั้น ${className} เกินจำนวนนักเรียนหญิง`, `ระบุได้สูงสุด ${female} คน`);
                    e.target.value = female;
                } else if (fVal < 0) {
                    e.target.value = 0;
                }
            }
            e.target.dispatchEvent(new Event('input'));
        });

        input.addEventListener('input', (e) => {
            const row = e.target.closest('tr');
            if (!row || row.id === 'web-total-row' || row.id === 'print-extra-row') return;
            recomputeRow(row);
            updateCalculations();
        });
    });

    updateCalculations();
}

function recomputeRow(row) {
    const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
    const female = parseInt(row.querySelector('.female-input').value, 10) || 0;

    const malePresentEl = row.querySelector('.male-present-input');
    const femalePresentEl = row.querySelector('.female-present-input');

    let malePresentVal = malePresentEl.value;
    let femalePresentVal = femalePresentEl.value;

    if (malePresentVal !== '') {
        let mVal = parseInt(malePresentVal, 10);
        if (isNaN(mVal) || mVal < 0) mVal = 0;
        if (mVal > male) mVal = male;
        malePresentEl.value = mVal;
        malePresentVal = mVal;
    }

    if (femalePresentVal !== '') {
        let fVal = parseInt(femalePresentVal, 10);
        if (isNaN(fVal) || fVal < 0) fVal = 0;
        if (fVal > female) fVal = female;
        femalePresentEl.value = fVal;
        femalePresentVal = fVal;
    }

    const malePresent = malePresentVal !== '' ? parseInt(malePresentVal, 10) : null;
    const femalePresent = femalePresentVal !== '' ? parseInt(femalePresentVal, 10) : null;

    row.querySelector('.male-absent-input').value = malePresent !== null ? Math.max(0, male - malePresent) : 0;
    row.querySelector('.female-absent-input').value = femalePresent !== null ? Math.max(0, female - femalePresent) : 0;

    if (malePresent !== null || femalePresent !== null) {
        const calculatedSum = (malePresent || 0) + (femalePresent || 0);
        row.querySelector('.present-input').value = calculatedSum;
        const totalAbsent = (parseInt(row.querySelector('.male-absent-input').value, 10) || 0) +
                           (parseInt(row.querySelector('.female-absent-input').value, 10) || 0);
        row.querySelector('.absent-input').value = totalAbsent;
    } else {
        row.querySelector('.present-input').value = '';
        row.querySelector('.absent-input').value = 0;
    }
}

function getRowByClass(cls) {
    return document.querySelector(`#table-body tr[data-class-name="${cls}"]`);
}

function fillAllPresent() {
    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach((row) => {
        if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
        const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
        const female = parseInt(row.querySelector('.female-input').value, 10) || 0;

        row.querySelector('.male-present-input').value = male;
        row.querySelector('.female-present-input').value = female;
        recomputeRow(row);
    });
    updateCalculations();
    showToast('success', 'กรอกข้อมูลมาครบทั้งหมดแล้ว', 'ตรวจสอบเมนูอาหารและกดบันทึกข้อมูลเพื่อยืนยัน');
}

function highlightClass(cls) {
    const target = getRowByClass(cls);
    if (!target) return;

    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.add('highlight-flash');
    setTimeout(() => target.classList.remove('highlight-flash'), 2400);
}

// =========================================================
// 8. Calculations & KPI Updaters
// =========================================================
function updateCalculations() {
    let grandTotalStudents = 0;
    let grandTotalMale = 0;
    let grandTotalFemale = 0;
    let grandPresent = 0;
    let grandAbsent = 0;
    let grandMaleAbsent = 0;
    let grandFemaleAbsent = 0;
    let grandMalePresent = 0;
    let grandFemalePresent = 0;
    let enteredClassCount = 0;
    currentPerGradeStats = [];

    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach((row) => {
        if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
        const cls = row.dataset.className || row.querySelector('.class-name-td').innerText;

        const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
        const female = parseInt(row.querySelector('.female-input').value, 10) || 0;
        const present = parseInt(row.querySelector('.present-input').value, 10) || 0;
        const absent = parseInt(row.querySelector('.absent-input').value, 10) || 0;
        const maleAbsent = parseInt(row.querySelector('.male-absent-input').value, 10) || 0;
        const femaleAbsent = parseInt(row.querySelector('.female-absent-input').value, 10) || 0;

        const mPresStr = row.querySelector('.male-present-input').value;
        const fPresStr = row.querySelector('.female-present-input').value;
        if (mPresStr !== '' || fPresStr !== '') enteredClassCount += 1;

        const malePresent = parseInt(mPresStr, 10) || 0;
        const femalePresent = parseInt(fPresStr, 10) || 0;

        const totalClassStudents = male + female;
        grandTotalStudents += totalClassStudents;
        grandTotalMale += male;
        grandTotalFemale += female;
        grandPresent += present;
        grandAbsent += absent;
        grandMaleAbsent += maleAbsent;
        grandFemaleAbsent += femaleAbsent;
        grandMalePresent += malePresent;
        grandFemalePresent += femalePresent;

        const classPercent = totalClassStudents > 0 ? ((present / totalClassStudents) * 100).toFixed(2) : '0.00';
        const targetPercentEl = row.querySelector('.class-percentage');
        if (targetPercentEl) targetPercentEl.innerText = `${classPercent}%`;

        currentPerGradeStats.push({
            cls,
            total: totalClassStudents,
            present,
            absent,
            percent: parseFloat(classPercent)
        });
    });

    const totalPercentage = grandTotalStudents > 0 ? ((grandPresent / grandTotalStudents) * 100).toFixed(2) : '0.00';
    const absentPercentage = grandTotalStudents > 0 ? ((grandAbsent / grandTotalStudents) * 100).toFixed(2) : '0.00';

    if (document.getElementById('web-total-row')) {
        document.getElementById('sum-male').innerText = grandTotalMale;
        document.getElementById('sum-female').innerText = grandTotalFemale;
        document.getElementById('sum-total').innerText = grandTotalStudents;
        document.getElementById('sum-male-present').innerText = grandMalePresent;
        document.getElementById('sum-female-present').innerText = grandFemalePresent;
        document.getElementById('sum-present').innerText = grandPresent;
        document.getElementById('sum-male-absent').innerText = grandMaleAbsent;
        document.getElementById('sum-female-absent').innerText = grandFemaleAbsent;
        document.getElementById('sum-absent').innerText = grandAbsent;
        document.getElementById('sum-percentage').innerText = `${totalPercentage}%`;
    }

    const entryBadge = document.getElementById('entry-progress-badge');
    if (entryBadge) {
        entryBadge.innerText = `${enteredClassCount}/${classesList.length} ชั้น`;
        entryBadge.className = enteredClassCount === classesList.length
            ? 'px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 tabular-nums'
            : 'px-2 py-0.5 text-[11px] font-bold rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums';
    }

    const dashTotal = document.getElementById('dash-total');
    const dashGenderSplit = document.getElementById('dash-gender-split');
    const dashPresent = document.getElementById('dash-present');
    const dashPresentBar = document.getElementById('dash-present-bar');
    const dashAbsent = document.getElementById('dash-absent');
    const dashAbsentBarMobile = document.getElementById('dash-absent-bar-mobile');
    const dashAbsentPct = document.getElementById('dash-absent-pct');
    const dashMaleAbsent = document.getElementById('dash-male-absent');
    const dashFemaleAbsent = document.getElementById('dash-female-absent');

    if (dashTotal) dashTotal.innerHTML = `${grandTotalStudents} <span class="text-[11px] sm:text-xs font-medium text-slate-400">คน</span>`;
    if (dashGenderSplit) dashGenderSplit.innerText = `ชาย ${grandTotalMale} คน • หญิง ${grandTotalFemale} คน`;
    if (dashPresent) dashPresent.innerHTML = `${grandPresent} <span class="text-[10px] sm:text-xs font-semibold text-emerald-500/80">(${totalPercentage}%)</span>`;
    if (dashPresentBar) dashPresentBar.style.width = `${Math.min(100, parseFloat(totalPercentage))}%`;
    if (dashAbsent) dashAbsent.innerHTML = `${grandAbsent} <span class="text-[10px] sm:text-xs font-semibold text-rose-500/80">(${absentPercentage}%)</span>`;
    if (dashAbsentBarMobile) dashAbsentBarMobile.style.width = `${Math.min(100, parseFloat(absentPercentage))}%`;
    if (dashAbsentPct) dashAbsentPct.innerText = `คิดเป็นร้อยละ ${absentPercentage}% ของทั้งหมด`;

    const maleAbsentPercent = grandTotalMale > 0 ? ((grandMaleAbsent / grandTotalMale) * 100).toFixed(2) : '0.00';
    const femaleAbsentPercent = grandTotalFemale > 0 ? ((grandFemaleAbsent / grandTotalFemale) * 100).toFixed(2) : '0.00';

    if (dashMaleAbsent) dashMaleAbsent.innerHTML = `${grandMaleAbsent} <span class="block sm:inline text-[9px] sm:text-[10px] font-medium text-slate-400">(${maleAbsentPercent}%)</span>`;
    if (dashFemaleAbsent) dashFemaleAbsent.innerHTML = `${grandFemaleAbsent} <span class="block sm:inline text-[9px] sm:text-[10px] font-medium text-slate-400">(${femaleAbsentPercent}%)</span>`;

    // Update Doughnut Center & Legends
    const chartCenterPct = document.getElementById('chart-center-pct');
    const legendPresent = document.getElementById('chart-legend-present');
    const legendAbsent = document.getElementById('chart-legend-absent');

    if (chartCenterPct) chartCenterPct.innerText = `${parseFloat(totalPercentage).toFixed(1)}%`;
    if (legendPresent) legendPresent.innerText = `${grandPresent} (${parseFloat(totalPercentage).toFixed(1)}%)`;
    if (legendAbsent) legendAbsent.innerText = `${grandAbsent} (${parseFloat(absentPercentage).toFixed(1)}%)`;

    updateDeltaBadge(parseFloat(totalPercentage), grandPresent > 0 || grandAbsent > 0);
    updatePieChart(grandPresent, grandAbsent);
    updateGradeBarChart(currentPerGradeStats);
}

function updateDeltaBadge(currentPct, hasData) {
    const deltaEl = document.getElementById('dash-present-delta');
    if (!deltaEl) return;

    if (!hasData || !previousRecordedSummary || previousRecordedSummary.percentage === undefined) {
        deltaEl.classList.add('hidden');
        return;
    }

    const diff = currentPct - parseFloat(previousRecordedSummary.percentage);
    const formatted = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%`;

    deltaEl.classList.remove('hidden');
    if (diff > 0.05) {
        deltaEl.className = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-emerald-500/12 text-emerald-700 dark:text-emerald-400';
        deltaEl.innerText = `↑ ${formatted}`;
    } else if (diff < -0.05) {
        deltaEl.className = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-rose-500/12 text-rose-700 dark:text-rose-400';
        deltaEl.innerText = `↓ ${formatted}`;
    } else {
        deltaEl.className = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-slate-500/10 text-slate-600 dark:text-slate-400';
        deltaEl.innerText = `= 0.0%`;
    }
}

// =========================================================
// 9. Interactive Charts (Doughnut, Grade Bar, Trend Area)
// =========================================================
function updatePieChart(present, absent) {
    const canvasElement = document.getElementById('attendanceChart');
    if (!canvasElement) return;

    const ctx = canvasElement.getContext('2d');
    const colors = getChartThemeColors();
    const totalSignals = present + absent;
    const dataValues = totalSignals === 0 ? [1, 0] : [present, absent];
    const bgColors = totalSignals === 0
        ? [colors.emptySlice, colors.emptySlice]
        : ['rgba(16, 185, 129, 0.88)', 'rgba(244, 63, 94, 0.88)'];

    if (attendancePieChart) {
        attendancePieChart.data.datasets[0].data = dataValues;
        attendancePieChart.data.datasets[0].backgroundColor = bgColors;
        attendancePieChart.data.datasets[0].borderColor = colors.surface;
        attendancePieChart.update();
    } else {
        attendancePieChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['มาเรียนจริง', 'ขาดเรียนรวม'],
                datasets: [{
                    data: dataValues,
                    backgroundColor: bgColors,
                    borderColor: colors.surface,
                    borderWidth: 3,
                    hoverOffset: 6,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '72%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: colors.tooltipBg,
                        titleColor: colors.tooltipTitle,
                        bodyColor: colors.tooltipBody,
                        borderColor: colors.tooltipBorder,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 10,
                        callbacks: {
                            label: function(context) {
                                if (totalSignals === 0) return ' ยังไม่มีข้อมูลประจำวันนี้';
                                const pct = ((context.raw / totalSignals) * 100).toFixed(1);
                                return ` ${context.label}: ${context.raw} คน (${pct}%)`;
                            }
                        }
                    }
                }
            }
        });
    }
}

function updateGradeBarChart(stats) {
    const canvas = document.getElementById('gradeBarChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const colors = getChartThemeColors();
    const labels = stats.map(s => s.cls);
    const presentData = stats.map(s => s.present);
    const absentData = stats.map(s => s.absent);

    if (gradeBarChart) {
        gradeBarChart.data.labels = labels;
        gradeBarChart.data.datasets[0].data = presentData;
        gradeBarChart.data.datasets[1].data = absentData;
        gradeBarChart.update();
    } else {
        gradeBarChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'มาเรียน',
                        data: presentData,
                        backgroundColor: 'rgba(14, 165, 233, 0.85)',
                        borderRadius: { topLeft: 4, topRight: 4 },
                        barPercentage: 0.65
                    },
                    {
                        label: 'ขาดเรียน',
                        data: absentData,
                        backgroundColor: 'rgba(244, 63, 94, 0.78)',
                        borderRadius: { topLeft: 4, topRight: 4 },
                        barPercentage: 0.65
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                onClick: (event, elements) => {
                    if (elements && elements.length > 0) {
                        const idx = elements[0].index;
                        if (classesList[idx]) highlightClass(classesList[idx]);
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        grid: { display: false },
                        ticks: { color: colors.text, font: { family: 'Noto Sans Thai', size: 11, weight: '600' } }
                    },
                    y: {
                        stacked: true,
                        beginAtZero: true,
                        grid: { color: colors.grid },
                        ticks: { color: colors.muted, precision: 0, font: { size: 10 } }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: colors.text,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            boxWidth: 7,
                            padding: 12,
                            font: { family: 'Noto Sans Thai', size: 11, weight: '500' }
                        }
                    },
                    tooltip: {
                        backgroundColor: colors.tooltipBg,
                        titleColor: colors.tooltipTitle,
                        bodyColor: colors.tooltipBody,
                        borderColor: colors.tooltipBorder,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 10,
                        callbacks: {
                            afterBody: (items) => {
                                if (!items.length) return '';
                                const idx = items[0].dataIndex;
                                const st = currentPerGradeStats[idx];
                                return st ? `\nทั้งหมด: ${st.total} คน • ร้อยละมาเรียน: ${st.percent.toFixed(1)}%` : '';
                            }
                        }
                    }
                }
            }
        });
    }
}

function setTrendRange(days) {
    currentTrendRange = days;
    [7, 14, 30].forEach(d => {
        const btn = document.getElementById(`trend-btn-${d}`);
        if (btn) btn.classList.toggle('active', d === days);
    });
    loadAttendanceTrend(days);
}

function loadAttendanceTrend(days = currentTrendRange) {
    if (!auth.currentUser) return;

    const anchorStr = document.getElementById('record-date')?.value || getLocalYYYYMMDD();
    const parts = anchorStr.split('-');
    const anchorDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));

    let startDateStr;
    let endDateStr = anchorStr;

    if (days === 30) {
        startDateStr = `${parts[0]}-${parts[1]}-01`;
        endDateStr = `${parts[0]}-${parts[1]}-31`;
    } else {
        const startDate = new Date(anchorDate);
        startDate.setDate(startDate.getDate() - (days * 2)); // Buffer for weekends/holidays
        startDateStr = getLocalYYYYMMDD(startDate);
    }

    db.collection('attendance')
        .where('date', '>=', startDateStr)
        .where('date', '<=', endDateStr)
        .get()
        .then((snapshot) => {
            const records = [];
            snapshot.forEach((doc) => {
                if (doc.id === 'master_setup') return;
                const d = doc.data();
                if (d && d.date && d.summary) {
                    records.push(d);
                }
            });

            records.sort((a, b) => a.date.localeCompare(b.date));

            // Save latest record strictly before current anchor date for delta comparison
            const priorRecords = records.filter(r => r.date < anchorStr);
            previousRecordedSummary = priorRecords.length > 0 ? priorRecords[priorRecords.length - 1].summary : null;
            const currentPctEl = document.getElementById('sum-percentage');
            if (currentPctEl) {
                const curPct = parseFloat(currentPctEl.innerText) || 0;
                const hasData = (parseInt(document.getElementById('sum-present')?.innerText, 10) || 0) > 0;
                updateDeltaBadge(curPct, hasData);
            }

            const sliced = days === 30 ? records : records.slice(-days);
            renderTrendChart(sliced);
        })
        .catch((err) => {
            console.warn('Trend fetch info:', err.message);
        });
}

function renderTrendChart(records) {
    const canvas = document.getElementById('trendChart');
    const emptyState = document.getElementById('trend-empty-state');
    const avgBadge = document.getElementById('trend-avg-badge');
    if (!canvas) return;

    if (!records || records.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        if (avgBadge) avgBadge.innerText = 'เฉลี่ย -%';
        if (attendanceTrendChart) {
            attendanceTrendChart.data.labels = [];
            attendanceTrendChart.data.datasets[0].data = [];
            attendanceTrendChart.update();
        }
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const labels = records.map(r => {
        const p = r.date.split('-');
        return `${parseInt(p[2], 10)} ${thaiMonthsShort[parseInt(p[1], 10) - 1]}`;
    });
    const values = records.map(r => parseFloat((r.summary?.percentage ?? 0).toFixed(2)));
    const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
    if (avgBadge) avgBadge.innerText = `เฉลี่ย ${avg.toFixed(1)}%`;

    const ctx = canvas.getContext('2d');
    const colors = getChartThemeColors();
    const gradient = ctx.createLinearGradient(0, 0, 0, 190);
    gradient.addColorStop(0, 'rgba(14, 165, 233, 0.28)');
    gradient.addColorStop(1, 'rgba(14, 165, 233, 0.0)');

    if (attendanceTrendChart) {
        attendanceTrendChart.data.labels = labels;
        attendanceTrendChart.data.datasets[0].data = values;
        attendanceTrendChart.data.datasets[0].backgroundColor = gradient;
        attendanceTrendChart.data.datasets[0].borderColor = colors.cyanLine;
        attendanceTrendChart.data.datasets[0].pointBackgroundColor = colors.cyanLine;
        attendanceTrendChart.data.datasets[0].pointBorderColor = colors.surface;
        attendanceTrendChart.update();
    } else {
        attendanceTrendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'ร้อยละมาเรียน',
                    data: values,
                    borderColor: colors.cyanLine,
                    backgroundColor: gradient,
                    borderWidth: 2.5,
                    tension: 0.36,
                    fill: true,
                    pointRadius: 3.5,
                    pointHoverRadius: 6,
                    pointBackgroundColor: colors.cyanLine,
                    pointBorderColor: colors.surface,
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: colors.muted, font: { family: 'Noto Sans Thai', size: 10 }, maxRotation: 0 }
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: colors.grid },
                        ticks: {
                            color: colors.muted,
                            font: { size: 10 },
                            callback: (val) => `${val}%`
                        }
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: colors.tooltipBg,
                        titleColor: colors.tooltipTitle,
                        bodyColor: colors.tooltipBody,
                        borderColor: colors.tooltipBorder,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 10,
                        callbacks: {
                            label: (ctxItem) => {
                                const rec = records[ctxItem.dataIndex];
                                const present = rec?.summary?.present ?? 0;
                                const total = rec?.summary?.totalStudents ?? 0;
                                return ` มาเรียน ${ctxItem.raw}% (${present}/${total} คน)`;
                            }
                        }
                    }
                }
            }
        });
    }
}

// =========================================================
// 10. Save Attendance Data + LINE Bot Webhook
// =========================================================
function setSaveButtonsLoading(isLoading) {
    ['btn-save-desktop', 'btn-save-footer'].forEach((id) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.disabled = isLoading;
        if (isLoading) {
            btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>กำลังบันทึก...</span>';
        } else {
            btn.innerHTML = id === 'btn-save-desktop'
                ? '<i class="fa-solid fa-cloud-arrow-up text-[11px]"></i> <span>บันทึกข้อมูล</span>'
                : '<i class="fa-solid fa-cloud-arrow-up"></i> <span>บันทึกข้อมูลลงระบบ</span>';
        }
    });
}

function saveAttendanceData() {
    if (!currentUserEmail) {
        showToast('error', 'ไม่สามารถบันทึกข้อมูลได้', 'สิทธิ์การล็อกอินหมดอายุหรือยังไม่ได้ลงชื่อเข้าใช้');
        return;
    }

    const targetDate = document.getElementById('record-date').value;
    if (!targetDate) {
        showToast('warning', 'กรุณาเลือกวันที่', 'เลือกวันที่ก่อนบันทึกข้อมูล');
        return;
    }

    const currentTime = Date.now();
    const lastSaveTimestamp = localStorage.getItem(`cooldown_save_date_${targetDate}`);
    const cooldownPeriod = 60 * 1000;

    if (lastSaveTimestamp) {
        const timeElapsed = currentTime - parseInt(lastSaveTimestamp, 10);
        if (timeElapsed < cooldownPeriod) {
            const secondsRemaining = Math.ceil((cooldownPeriod - timeElapsed) / 1000);
            showToast('warning', 'บันทึกข้อมูลไปแล้ว', `สามารถบันทึกซ้ำได้อีกครั้งในอีก ${secondsRemaining} วินาที`);
            return;
        }
    }

    const dailyNoteInput = document.getElementById('daily-note');
    const dailyNote = dailyNoteInput ? dailyNoteInput.value.trim() : '';

    if (!dailyNote) {
        showToast('warning', 'กรุณาระบุเมนูอาหารประจำวัน', 'จำเป็นต้องกรอกเมนูอาหารก่อนกดบันทึกข้อมูลลงระบบ');
        if (dailyNoteInput) {
            dailyNoteInput.focus();
            dailyNoteInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            dailyNoteInput.classList.add('ring-4', 'ring-rose-500/40', 'border-rose-500');
            setTimeout(() => {
                dailyNoteInput.classList.remove('ring-4', 'ring-rose-500/40', 'border-rose-500');
            }, 3500);
        }
        return;
    }

    const validationErrors = [];
    const checkRows = document.querySelectorAll('#table-body tr');
    checkRows.forEach((row) => {
        if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
        const className = row.querySelector('.class-name-td').innerText;
        const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
        const female = parseInt(row.querySelector('.female-input').value, 10) || 0;
        const mPresVal = row.querySelector('.male-present-input').value;
        const fPresVal = row.querySelector('.female-present-input').value;

        if (mPresVal !== '') {
            const mp = parseInt(mPresVal, 10) || 0;
            if (mp > male) {
                validationErrors.push(`- ชั้น ${className}: นักเรียนชายมา (${mp}) เกินยอดทั้งหมด (${male})`);
            }
            if (male === 0 && mp > 0) {
                validationErrors.push(`- ชั้น ${className}: ไม่มีนักเรียนชายในระบบ (0 คน)`);
            }
        }

        if (fPresVal !== '') {
            const fp = parseInt(fPresVal, 10) || 0;
            if (fp > female) {
                validationErrors.push(`- ชั้น ${className}: นักเรียนหญิงมา (${fp}) เกินยอดทั้งหมด (${female})`);
            }
            if (female === 0 && fp > 0) {
                validationErrors.push(`- ชั้น ${className}: ไม่มีนักเรียนหญิงในระบบ (0 คน)`);
            }
        }
    });

    if (validationErrors.length > 0) {
        showToast('error', 'พบข้อมูลการป้อนไม่ถูกต้อง', validationErrors.join('\n'), 6000);
        return;
    }

    const attendancePayload = {
        date: targetDate,
        submittedBy: currentUserEmail,
        dailyNote: dailyNote,
        classes: {},
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    let totalStudents = 0, present = 0, absent = 0;

    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach((row) => {
        if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
        const className = row.querySelector('.class-name-td').innerText;
        const male = parseInt(row.querySelector('.male-input').value, 10) || 0;
        const female = parseInt(row.querySelector('.female-input').value, 10) || 0;

        const malePresent = row.querySelector('.male-present-input').value !== ''
            ? parseInt(row.querySelector('.male-present-input').value, 10) || 0
            : '';
        const femalePresent = row.querySelector('.female-present-input').value !== ''
            ? parseInt(row.querySelector('.female-present-input').value, 10) || 0
            : '';

        const p = parseInt(row.querySelector('.present-input').value, 10) || 0;
        const ab = parseInt(row.querySelector('.absent-input').value, 10) || 0;

        totalStudents += (male + female);
        present += p;
        absent += ab;

        attendancePayload.classes[className] = {
            male,
            female,
            malePresent,
            femalePresent,
            present: p,
            absent: ab,
            leave: 0,
            late: 0
        };
    });

    attendancePayload.summary = {
        totalStudents,
        present,
        absent,
        leave: 0,
        late: 0,
        percentage: totalStudents > 0 ? parseFloat(((present / totalStudents) * 100).toFixed(2)) : 0
    };

    setSaveButtonsLoading(true);

    db.collection('attendance').doc(targetDate).set(attendancePayload)
        .then(() => {
            localStorage.setItem(`cooldown_save_date_${targetDate}`, Date.now().toString());
            setRecordStatusPill('saved', currentUserEmail);
            loadAttendanceTrend(currentTrendRange);

            const systemTodayStr = getLocalYYYYMMDD();
            if (targetDate === systemTodayStr) {
                showToast('success', 'บันทึกข้อมูลสำเร็จ', `อัปเดตข้อมูลวันที่ ${targetDate} และส่งแจ้งเตือนเข้า LINE Bot แล้ว`, 5000);
                const scriptUrl = 'https://script.google.com/macros/s/AKfycbzXyi2IWqgS5HwvsSKsPgcdrgAWD5N6i-1bjnt9cMP6IUX7EFteRTE47_RWmKuMgvv8Dg/exec';
                return fetch(scriptUrl, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(attendancePayload)
                });
            } else {
                showToast('success', 'บันทึกข้อมูลย้อนหลังสำเร็จ', `บันทึกข้อมูลวันที่ ${targetDate} เรียบร้อย (ไม่ส่งแจ้งเตือนซ้ำเข้า LINE)`, 5000);
                return null;
            }
        })
        .catch((error) => {
            console.error('Save Error:', error);
            showToast('error', 'บันทึกข้อมูลไม่สำเร็จ', 'กรุณาตรวจสอบสิทธิ์การเขียนอ่าน (Rules) บน Firebase Firestore');
        })
        .finally(() => {
            setSaveButtonsLoading(false);
        });
}

// =========================================================
// 11. Auto Load Attendance Data
// =========================================================
function loadAttendanceData() {
    const dateInput = document.getElementById('record-date');
    if (dateInput && !dateInput.value) {
        dateInput.value = getLocalYYYYMMDD();
        updateThaiDateDisplay(dateInput.value);
    }
    const targetDate = dateInput ? dateInput.value : '';
    if (!targetDate) return;

    setRecordStatusPill('loading');

    db.collection('attendance').doc(targetDate).get()
        .then((doc) => {
            const dailyNoteInput = document.getElementById('daily-note');
            if (doc.exists) {
                const savedData = doc.data();
                if (dailyNoteInput) dailyNoteInput.value = savedData.dailyNote || '';

                const rows = document.querySelectorAll('#table-body tr');
                rows.forEach((row) => {
                    if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
                    const className = row.querySelector('.class-name-td').innerText;
                    const classData = savedData.classes ? savedData.classes[className] : null;

                    if (classData) {
                        row.querySelector('.male-input').value = classData.male;
                        row.querySelector('.female-input').value = classData.female;

                        const mTotal = parseInt(classData.male, 10) || 0;
                        const fTotal = parseInt(classData.female, 10) || 0;
                        row.querySelector('.total-input').value = mTotal + fTotal;

                        const mPresent = classData.malePresent !== undefined ? classData.malePresent : '';
                        const fPresent = classData.femalePresent !== undefined ? classData.femalePresent : '';

                        row.querySelector('.male-present-input').value = mPresent;
                        row.querySelector('.female-present-input').value = fPresent;

                        row.querySelector('.male-absent-input').value = mPresent !== '' ? Math.max(0, mTotal - (parseInt(mPresent, 10) || 0)) : 0;
                        row.querySelector('.female-absent-input').value = fPresent !== '' ? Math.max(0, fTotal - (parseInt(fPresent, 10) || 0)) : 0;

                        row.querySelector('.present-input').value = classData.present;
                        row.querySelector('.absent-input').value = classData.absent;
                    }
                });

                setRecordStatusPill('saved', savedData.submittedBy || '');
            } else {
                if (dailyNoteInput) dailyNoteInput.value = '';
                const rows = document.querySelectorAll('#table-body tr');
                rows.forEach((row) => {
                    if (row.id === 'web-total-row' || row.id === 'print-extra-row') return;
                    const className = row.querySelector('.class-name-td').innerText;
                    const currentSetupData = defaultStudentsData[className] || { male: 0, female: 0 };

                    row.querySelector('.male-input').value = currentSetupData.male;
                    row.querySelector('.female-input').value = currentSetupData.female;
                    row.querySelector('.total-input').value = currentSetupData.male + currentSetupData.female;

                    row.querySelector('.male-present-input').value = '';
                    row.querySelector('.female-present-input').value = '';
                    row.querySelector('.male-absent-input').value = 0;
                    row.querySelector('.female-absent-input').value = 0;
                    row.querySelector('.present-input').value = '';
                    row.querySelector('.absent-input').value = 0;
                });

                setRecordStatusPill('unsaved');
            }

            updateCalculations();
            loadAttendanceTrend(currentTrendRange);
        })
        .catch((error) => {
            console.error('Load Attendance Error:', error);
            setRecordStatusPill('unsaved');
            showToast('error', 'ดึงข้อมูลไม่สำเร็จ', 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล');
        });
}

// =========================================================
// 12. Print Parity & Single-Day Print Hooks
// =========================================================
function printReport() {
    window.print();
}

window.onbeforeprint = function() {
    const virtualDeck = document.getElementById('batch-print-virtual-deck');
    if (virtualDeck && (!virtualDeck.classList.contains('hidden') || virtualDeck.children.length > 0)) {
        return;
    }

    document.querySelectorAll('.print-row-total').forEach(el => el.style.setProperty('display', 'table-cell', 'important'));

    const targetDateVal = document.getElementById('record-date').value || getLocalYYYYMMDD();
    document.title = 'รายงานสถิติการมาเรียน_' + targetDateVal;

    const tbody = document.getElementById('table-body');
    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach((row, index) => {
        if (index === 0 && !row.querySelector('.print-training-cell')) {
            const td = document.createElement('td');
            td.className = 'print-training-cell';
            td.setAttribute('rowspan', rows.length.toString());
            let dotsStr = '';
            for (let i = 0; i < 10; i++) {
                dotsStr += '........................................................................................................................<br>';
            }
            td.innerHTML = dotsStr;
            row.appendChild(td);
        }
    });

    const sumPctEl = document.getElementById('sum-percentage');
    const currentTotalPercent = sumPctEl ? sumPctEl.innerText : '0.00%';
    const noteValue = document.getElementById('daily-note')?.value || '';

    if (!document.getElementById('print-extra-row') && tbody) {
        const tr = document.createElement('tr');
        tr.id = 'print-extra-row';
        tr.innerHTML = `
            <td class="p-2 border font-bold text-left" colspan="4">ร้อยละของนักเรียนที่มาเรียน</td>
            <td class="p-1 border"></td><td class="p-1 border"></td>
            <td class="p-1 border font-bold text-center bg-slate-50">${currentTotalPercent}</td>
            <td class="p-1 border"></td><td class="p-1 border"></td><td class="p-1 border"></td>
            <td class="p-2 border print-training-cell" style="vertical-align: middle;">
                <strong>หมายเหตุ</strong> <span style="font-weight: bold; color: black !important;">${escapeHtml(noteValue)}</span>
            </td>
        `;
        tbody.appendChild(tr);
    }
};

window.onafterprint = function() {
    const virtualDeck = document.getElementById('batch-print-virtual-deck');
    if (virtualDeck) {
        virtualDeck.classList.add('hidden');
        virtualDeck.innerHTML = '';
    }

    const mainArea = document.getElementById('main-render-area');
    if (mainArea) {
        mainArea.classList.remove('hidden');
        mainArea.style.display = '';
    }

    document.querySelectorAll('.print-row-total').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.print-training-cell').forEach(el => el.remove());
    const extraRow = document.getElementById('print-extra-row');
    if (extraRow) extraRow.remove();

    document.title = 'สถิติการมาเรียน';
};

// =========================================================
// 13. Monthly Excel Export (.xls)
// =========================================================
function exportMonthlyReportToExcel() {
    const targetDate = document.getElementById('record-date').value;
    if (!targetDate) {
        showToast('warning', 'กรุณาเลือกวันที่', 'เลือกวันที่บนปฏิทินเพื่อระบุเดือนที่ต้องการส่งออก');
        return;
    }

    const dateParts = targetDate.split('-');
    const year = dateParts[0];
    const month = dateParts[1];
    const startOfMonth = `${year}-${month}-01`;
    const endOfMonth = `${year}-${month}-31`;

    showToast('info', 'กำลังเตรียมไฟล์ Excel', `กำลังดึงข้อมูลสถิติประจำเดือน ${month}/${year}...`, 2200);

    db.collection('attendance')
        .where('date', '>=', startOfMonth)
        .where('date', '<=', endOfMonth)
        .get()
        .then((querySnapshot) => {
            if (querySnapshot.empty) {
                showToast('warning', 'ไม่พบข้อมูลรายเดือน', `ไม่มีบันทึกสถิติในช่วงเดือน ${month}/${year} บนคลาวด์`);
                return;
            }

            const monthlyRecords = [];
            querySnapshot.forEach((doc) => {
                if (doc.id !== 'master_setup') monthlyRecords.push(doc.data());
            });
            monthlyRecords.sort((a, b) => a.date.localeCompare(b.date));

            let excelTemplate = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                <head>
                <meta charset="utf-8">
                <style>
                    body { font-family: 'TH Sarabun New', 'Angsana New', sans-serif; }
                    table { border-collapse: collapse; width: 100%; }
                    th { background-color: #f1f5f9; color: #1e293b; border: 1px solid #cbd5e1; padding: 10px; font-weight: bold; text-align: center; }
                    td { border: 1px solid #cbd5e1; padding: 8px; text-align: center; }
                    .header-title { font-size: 18px; font-weight: bold; text-align: center; padding: 15px 0; }
                    .sub-total { background-color: #f8fafc; font-weight: bold; }
                </style>
                </head>
                <body>
                <div class="header-title">รายงานสรุปข้อมูลสถิติการมาเรียน โรงเรียนบ้านกาหยี ประจำเดือน ${month}/${year}</div>
                <table>
                    <tr>
                        <th style="width: 140px;">วันที่บันทึก</th>
                        <th>นักเรียนทั้งหมด (คน)</th>
                        <th>มาเรียนรวม (คน)</th>
                        <th>ขาดเรียนรวม (คน)</th>
                        <th>ร้อยละการมาเรียนรวมประจำวัน</th>
                        <th style="width: 250px;">หมายเหตุ / บันทึกประจำวัน</th>
                    </tr>
            `;

            let totalStudentsAccum = 0;
            let grandPresentSum = 0;
            let grandAbsentSum = 0;
            const totalDaysCount = monthlyRecords.length;

            monthlyRecords.forEach((record) => {
                const sum = record.summary || { totalStudents: 0, present: 0, absent: 0, percentage: 0 };
                totalStudentsAccum += sum.totalStudents;
                grandPresentSum += sum.present;
                grandAbsentSum += sum.absent;

                excelTemplate += `
                    <tr>
                        <td style="mso-number-format:'\\@';">${record.date}</td>
                        <td>${sum.totalStudents}</td>
                        <td>${sum.present}</td>
                        <td>${sum.absent}</td>
                        <td style="color: #059669; font-weight: bold;">${sum.percentage}%</td>
                        <td style="text-align: left; mso-number-format:'\\@';">${escapeHtml(record.dailyNote || '-')}</td>
                    </tr>
                `;
            });

            const avgTotalStudents = totalDaysCount > 0 ? (totalStudentsAccum / totalDaysCount).toFixed(1) : 0;
            const avgPresent = totalDaysCount > 0 ? (grandPresentSum / totalDaysCount).toFixed(1) : 0;
            const avgAbsent = totalDaysCount > 0 ? (grandAbsentSum / totalDaysCount).toFixed(1) : 0;
            const totalPercentage = totalStudentsAccum > 0 ? ((grandPresentSum / totalStudentsAccum) * 100).toFixed(2) : '0.00';

            excelTemplate += `
                    <tr class="sub-total">
                        <td>ค่าเฉลี่ยประจำเดือน</td>
                        <td>${avgTotalStudents} คน/วัน (เฉลี่ย)</td>
                        <td>${avgPresent}</td>
                        <td>${avgAbsent}</td>
                        <td style="color: #059669;">${totalPercentage}%</td>
                        <td>สรุปข้อมูลจากคลาวด์รวม ${totalDaysCount} วันทำการ</td>
                    </tr>
                </table>
                </body>
                </html>
            `;

            const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
            const link = document.createElement('a');
            const fileName = `รายงานสถิติมาเรียน_${month}_${year}.xls`;

            if (navigator.msSaveBlob) {
                navigator.msSaveBlob(blob, fileName);
            } else {
                link.href = URL.createObjectURL(blob);
                link.style.visibility = 'hidden';
                link.download = fileName;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            showToast('success', 'ส่งออกไฟล์ Excel สำเร็จ', `ดาวน์โหลด ${fileName} เรียบร้อยแล้ว`);
        })
        .catch((error) => {
            console.error('Excel Export Error:', error);
            showToast('error', 'ส่งออกไฟล์ไม่สำเร็จ', 'ไม่สามารถดึงฐานข้อมูลเพื่อสร้างไฟล์ Excel ได้');
        });
}

// =========================================================
// 14. Student Master Setup Modal
// =========================================================
function openStudentMasterModal() {
    const container = document.getElementById('student-master-form-container');
    if (!container) return;
    container.innerHTML = '';

    classesList.forEach((cls) => {
        const currentData = defaultStudentsData[cls] || { male: 0, female: 0 };
        const div = document.createElement('div');
        div.className = 'p-3.5 bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 rounded-2xl space-y-2.5';
        div.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-xs font-extrabold text-sky-700 dark:text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded-lg">${cls}</span>
                <span class="text-[11px] font-semibold text-slate-400 tabular-nums">รวม ${currentData.male + currentData.female} คน</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
                <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">ชายทั้งหมด</label>
                    <input type="number" id="master-male-${cls}" value="${currentData.male}" min="0" required class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-1.5 px-2 text-center text-xs font-bold text-sky-600 dark:text-sky-400 outline-none focus:border-sky-500 tabular-nums">
                </div>
                <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">หญิงทั้งหมด</label>
                    <input type="number" id="master-female-${cls}" value="${currentData.female}" min="0" required class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-1.5 px-2 text-center text-xs font-bold text-pink-600 dark:text-pink-400 outline-none focus:border-pink-500 tabular-nums">
                </div>
            </div>
        `;
        container.appendChild(div);
    });

    document.getElementById('student-master-modal').classList.remove('hidden');
}

function closeStudentMasterModal() {
    document.getElementById('student-master-modal').classList.add('hidden');
}

function saveStudentMasterData(e) {
    e.preventDefault();
    if (!currentUserEmail) {
        showToast('error', 'กรุณาเข้าสู่ระบบก่อนดำเนินการ', '');
        return;
    }

    const updatedMasterData = {};
    classesList.forEach((cls) => {
        const m = parseInt(document.getElementById(`master-male-${cls}`).value, 10) || 0;
        const f = parseInt(document.getElementById(`master-female-${cls}`).value, 10) || 0;
        updatedMasterData[cls] = { male: m, female: f };
    });

    const btn = document.getElementById('btn-save-master');
    if (btn) btn.disabled = true;

    db.collection('attendance').doc('master_setup').set({
        defaultStudentsData: updatedMasterData,
        updatedBy: currentUserEmail,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    })
    .then(() => {
        Object.assign(defaultStudentsData, updatedMasterData);
        showToast('success', 'อัปเดตข้อมูลตั้งต้นสำเร็จ', 'นำไปใช้คำนวณในตารางและระบบเรียบร้อยแล้ว');
        closeStudentMasterModal();
        renderTable();
        loadAttendanceData();
    })
    .catch((err) => {
        console.error('Save Master Setup Error:', err);
        showToast('error', 'บันทึกไม่สำเร็จ', 'ตรวจสอบสิทธิ์การเข้าถึงบน Firestore');
    })
    .finally(() => {
        if (btn) btn.disabled = false;
    });
}

function loadStudentMasterDataFromServer() {
    if (!auth.currentUser) {
        renderTable();
        return;
    }

    db.collection('attendance').doc('master_setup').get()
        .then((doc) => {
            if (doc.exists) {
                const cloudMaster = doc.data().defaultStudentsData;
                if (cloudMaster) {
                    Object.assign(defaultStudentsData, cloudMaster);
                }
            }
            renderTable();
            loadAttendanceData();
        })
        .catch((err) => {
            console.error('Load Master Data Error:', err);
            renderTable();
            loadAttendanceData();
        });
}

// =========================================================
// 15. Batch Print PDF Report
// =========================================================
function openBatchPrintModal() {
    const modal = document.getElementById('batch-print-modal');
    if (!modal) return;
    const today = getLocalYYYYMMDD();
    const startDateInput = document.getElementById('print-start-date');
    const endDateInput = document.getElementById('print-end-date');
    if (startDateInput && !startDateInput.value) startDateInput.value = today;
    if (endDateInput && !endDateInput.value) endDateInput.value = today;
    modal.classList.remove('hidden');
}

function closeBatchPrintModal() {
    const modal = document.getElementById('batch-print-modal');
    if (modal) modal.classList.add('hidden');
}

function getThaiDateHeaderString(dateValue) {
    if (!dateValue) return 'วัน.......................ที่..............เดือน.........................................พ.ศ................';
    const parts = dateValue.split('-');
    if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const localDate = new Date(year, month, day);
        const daysName = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
        const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
        return `วัน ${daysName[localDate.getDay()]} ที่ ${day} เดือน ${thaiMonths[month]} พ.ศ. ${year + 543}`;
    }
    return '';
}

function buildBatchPrintPageHTML(record) {
    const dateStr = record.date;
    const thaiDateText = getThaiDateHeaderString(dateStr);
    const dailyNote = record.dailyNote || '';

    let sumMale = 0, sumFemale = 0, sumTotal = 0;
    let sumMalePresent = 0, sumFemalePresent = 0, sumPresent = 0;
    let sumMaleAbsent = 0, sumFemaleAbsent = 0, sumAbsent = 0;

    let classRowsHTML = '';

    classesList.forEach((cls, index) => {
        const classData = record.classes ? record.classes[cls] : null;
        const defaultData = defaultStudentsData[cls] || { male: 0, female: 0 };

        const male = classData ? (parseInt(classData.male, 10) || 0) : defaultData.male;
        const female = classData ? (parseInt(classData.female, 10) || 0) : defaultData.female;
        const total = male + female;

        const malePresentRaw = classData && classData.malePresent !== undefined ? classData.malePresent : '';
        const femalePresentRaw = classData && classData.femalePresent !== undefined ? classData.femalePresent : '';

        const malePresent = malePresentRaw !== '' ? parseInt(malePresentRaw, 10) || 0 : '';
        const femalePresent = femalePresentRaw !== '' ? parseInt(femalePresentRaw, 10) || 0 : '';

        const present = classData && classData.present !== undefined
            ? (parseInt(classData.present, 10) || 0)
            : ((malePresent !== '' || femalePresent !== '') ? ((parseInt(malePresent, 10) || 0) + (parseInt(femalePresent, 10) || 0)) : '');
        const maleAbsent = classData && malePresent !== '' ? Math.max(0, male - (parseInt(malePresent, 10) || 0)) : 0;
        const femaleAbsent = classData && femalePresent !== '' ? Math.max(0, female - (parseInt(femalePresent, 10) || 0)) : 0;
        const absent = classData && classData.absent !== undefined ? (parseInt(classData.absent, 10) || 0) : (maleAbsent + femaleAbsent);

        sumMale += male;
        sumFemale += female;
        sumTotal += total;
        sumMalePresent += (parseInt(malePresent, 10) || 0);
        sumFemalePresent += (parseInt(femalePresent, 10) || 0);
        sumPresent += (parseInt(present, 10) || 0);
        sumMaleAbsent += maleAbsent;
        sumFemaleAbsent += femaleAbsent;
        sumAbsent += absent;

        let extraTd = '';
        if (index === 0) {
            extraTd = `<td class="print-training-cell" rowspan="10" style="display: table-cell !important; text-align: left !important; vertical-align: top !important; padding: 8px 10px !important; font-size: 14px !important; line-height: 2.1 !important; color: #000 !important; border: 1px solid #000 !important;">
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................<br>
                ........................................................................................................................
            </td>`;
        }

        classRowsHTML += `
            <tr>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; font-weight: bold;">${cls}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${male}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${female}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; font-weight: bold;">${total}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${malePresent !== '' ? malePresent : '-'}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${femalePresent !== '' ? femalePresent : '-'}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; font-weight: bold;">${present !== '' ? present : '0'}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${maleAbsent}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${femaleAbsent}</td>
                <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; font-weight: bold;">${absent}</td>
                ${extraTd}
            </tr>
        `;
    });

    const totalPercent = sumTotal > 0 ? ((sumPresent / sumTotal) * 100).toFixed(2) + '%' : '0.00%';

    return `
        <div class="batch-print-page bg-white text-black mb-8" style="background: white !important; color: black !important; margin: 0 !important;">
            <div class="print-header-zone" style="display: block !important; text-align: center; margin-bottom: 15px; color: black;">
                <h2 style="font-size: 20px !important; font-weight: bold !important; margin: 0;">สถิตินักเรียนประจำวัน โรงเรียนบ้านกาหยี</h2>
                <p style="font-size: 15px !important; font-weight: bold !important; margin: 2px 0 0 0;">สำนักงานเขตพื้นที่การศึกษาประถมศึกษาปัตตานี เขต 1</p>
                <p style="font-size: 15px !important; font-weight: bold !important; margin-top: 2px;">${thaiDateText}</p>
            </div>

            <table class="w-full text-left border-collapse" style="border: 1px solid #000 !important; border-collapse: collapse !important; width: 100% !important;">
                <thead>
                    <tr style="background-color: #fff; color: #000; font-weight: bold; font-size: 12.5px; border-bottom: 1px solid #000;">
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 55px;" rowspan="2">ชั้น</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; white-space: nowrap; font-size: 12.5px;" colspan="3">จำนวนนักเรียนทั้งหมด</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; white-space: nowrap; font-size: 12.5px;" colspan="3">จำนวนนักเรียนที่มาเรียนวันนี้</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; white-space: nowrap; font-size: 12.5px;" colspan="3">จำนวนนักเรียนที่ขาดเรียนวันนี้</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 380px;" rowspan="2">อบรมนักเรียน</th>
                    </tr>
                    <tr style="background-color: #fff; color: #000; font-weight: bold; font-size: 14px; border-bottom: 1px solid #000;">
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">ชาย</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">หญิง</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">รวม</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">ชาย</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">หญิง</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">รวม</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">ชาย</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">หญิง</th>
                        <th style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; width: 52px;">รวม</th>
                    </tr>
                </thead>
                <tbody style="font-size: 14px; color: #000;">
                    ${classRowsHTML}
                    <tr style="font-weight: bold;">
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important; font-weight: bold;">รวม</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumMale}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumFemale}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumTotal}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumMalePresent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumFemalePresent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumPresent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumMaleAbsent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumFemaleAbsent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; text-align: center !important;">${sumAbsent}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; font-weight: bold; text-align: left;" colspan="4">ร้อยละของนักเรียนที่มาเรียน</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important;"></td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important;"></td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important; font-weight: bold; text-align: center;">${totalPercent}</td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important;"></td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important;"></td>
                        <td style="border: 1px solid #000 !important; padding: 4px 2px !important;"></td>
                        <td style="border: 1px solid #000 !important; padding: 8px 10px !important; text-align: left !important; vertical-align: middle !important; font-size: 14px !important; line-height: 1.5 !important;">
                            <strong>หมายเหตุ</strong> <span style="font-weight: bold; color: black !important;">${escapeHtml(dailyNote)}</span>
                        </td>
                    </tr>
                </tbody>
            </table>

            <div class="print-signatures-zone" style="display: block !important; margin-top: 30px !important; width: 100% !important;">
                <div style="display: flex !important; justify-content: space-between !important; width: 100% !important; font-size: 14px !important; color: black !important;">
                    <div style="width: 48% !important; display: flex !important; flex-direction: column !important; gap: 20px !important; text-align: left !important;">
                        <div>ลงชื่อ............................................................ครูเวร</div>
                        <div>ลงชื่อ............................................................ครูเวร</div>
                        <div>ลงชื่อ............................................................ครูเวร</div>
                    </div>
                    <div style="width: 48% !important; display: flex !important; flex-direction: column !important; gap: 15px !important; align-items: flex-start !important; padding-left: 30px !important;">
                        <div>ลงชื่อ............................................................ผู้บริหาร</div>
                        <div style="font-weight: bold; margin-top: 0px;">วันที่............เดือน.........................................พ.ศ................</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function printBatchReportPDF() {
    const startDateInput = document.getElementById('print-start-date');
    const endDateInput = document.getElementById('print-end-date');

    if (!startDateInput || !endDateInput) {
        showToast('error', 'ไม่พบฟอร์มเลือกช่วงวันที่', '');
        return;
    }

    const start = startDateInput.value;
    const end = endDateInput.value;

    if (!start || !end) {
        showToast('warning', 'ระบุวันที่ไม่ครบถ้วน', 'กรุณาเลือกวันที่เริ่มต้นและวันที่สิ้นสุด');
        return;
    }
    if (new Date(start) > new Date(end)) {
        showToast('warning', 'ช่วงวันที่ไม่ถูกต้อง', 'วันที่เริ่มต้นห้ามมากกว่าวันที่สิ้นสุด');
        return;
    }

    closeBatchPrintModal();
    showToast('info', 'กำลังเตรียมเอกสาร Batch Print', `กำลังดึงข้อมูลวันที่ ${start} ถึง ${end}...`, 2200);

    db.collection('attendance')
        .where('date', '>=', start)
        .where('date', '<=', end)
        .get()
        .then((querySnapshot) => {
            if (querySnapshot.empty) {
                showToast('info', 'ไม่พบข้อมูลในช่วงเวลาที่เลือก', `ไม่มีข้อมูลบันทึกในช่วงวันที่ ${start} ถึง ${end}`);
                return;
            }

            const records = [];
            querySnapshot.forEach((doc) => {
                if (doc.id === 'master_setup') return;
                const data = doc.data();
                if (!data || !data.date) return;

                const hasClasses = data.classes && Object.keys(data.classes).length > 0;
                const hasSubmittedBy = !!data.submittedBy;
                const hasDailyNote = data.dailyNote && data.dailyNote.trim() !== '';
                const hasPresentCounts = hasClasses && Object.values(data.classes).some(c =>
                    (c.malePresent !== '' && c.malePresent !== undefined && c.malePresent !== null) ||
                    (c.femalePresent !== '' && c.femalePresent !== undefined && c.femalePresent !== null) ||
                    (c.present > 0)
                );

                if (hasClasses && (hasSubmittedBy || hasDailyNote || hasPresentCounts)) {
                    records.push(data);
                }
            });

            records.sort((a, b) => a.date.localeCompare(b.date));

            if (records.length === 0) {
                showToast('info', 'ไม่พบวันที่มีการบันทึกข้อมูลจริง', `ระบบข้ามวันหยุดและวันที่ไม่มีข้อมูลในช่วง ${start} ถึง ${end}`);
                return;
            }

            const virtualDeck = document.getElementById('batch-print-virtual-deck');
            const mainArea = document.getElementById('main-render-area');
            if (!virtualDeck || !mainArea) return;

            let batchHTML = '';
            records.forEach((record) => {
                batchHTML += buildBatchPrintPageHTML(record);
            });

            virtualDeck.innerHTML = batchHTML;
            document.title = `รายงานสถิติการมาเรียน_ช่วงวันที่_${start}_ถึง_${end}`;

            mainArea.classList.add('hidden');
            virtualDeck.classList.remove('hidden');

            window.print();

            setTimeout(() => {
                if (typeof window.onafterprint === 'function') {
                    window.onafterprint();
                }
            }, 500);
        })
        .catch((error) => {
            console.error('Batch Print Failure:', error);
            showToast('error', 'ไม่สามารถพิมพ์รายงานช่วงวันที่ได้', 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อฐานข้อมูล');
        });
}

// =========================================================
// 16. PWA Service Worker & Install Prompt Support
// =========================================================
let deferredInstallPrompt = null;

function isIOSDevice() {
    if (typeof navigator === 'undefined' || !navigator.userAgent) return false;
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalonePWA() {
    if (typeof window === 'undefined') return false;
    return Boolean(
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        (typeof navigator !== 'undefined' && navigator.standalone === true)
    );
}

function showInstallButtons(visible) {
    const desktopBtn = document.getElementById('btn-install-pwa-desktop');
    const mobileBtn = document.getElementById('btn-install-pwa-mobile');

    if (desktopBtn) {
        if (visible) {
            desktopBtn.classList.remove('hidden');
            desktopBtn.classList.add('md:inline-flex');
        } else {
            desktopBtn.classList.add('hidden');
            desktopBtn.classList.remove('md:inline-flex');
        }
    }
    if (mobileBtn) {
        mobileBtn.classList.toggle('hidden', !visible);
    }
}

function promptInstallPWA() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice
            .then((choice) => {
                if (choice && choice.outcome === 'accepted') {
                    showToast('success', 'กำลังติดตั้งแอป', 'เพิ่มทางลัดสถิติการมาเรียนลงบนหน้าจอแล้ว');
                    showInstallButtons(false);
                }
                deferredInstallPrompt = null;
            })
            .catch(() => {});
        return;
    }

    if (isIOSDevice() && !isStandalonePWA()) {
        showToast('info', 'วิธีติดตั้งบน iPhone / iPad', 'แตะปุ่ม "แชร์" (Share) ด้านล่าง แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"', 7000);
        return;
    }

    showToast('info', 'การติดตั้งแอป / สร้างทางลัด', 'เปิดเมนูเบราว์เซอร์ (⋮) แล้วเลือก "ติดตั้งและสร้างทางลัด -> ติดตั้ง"', 6000);
}

function initPWA() {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location && window.location.protocol !== 'file:') {
        navigator.serviceWorker.register('./sw.js', { scope: './' })
            .then((reg) => console.log('PWA Service Worker registered:', reg.scope))
            .catch((err) => console.warn('Service Worker registration warning:', err));
    }

    if (isIOSDevice() && !isStandalonePWA()) {
        const mobileBtn = document.getElementById('btn-install-pwa-mobile');
        if (mobileBtn) mobileBtn.classList.remove('hidden');
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            showInstallButtons(true);
        });

        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            showInstallButtons(false);
            showToast('success', 'ติดตั้งแอปสำเร็จ', 'สามารถเปิดใช้งานจากไอคอนบนหน้าจอได้ทันที');
        });
    }
}

// =========================================================
// 17. Bootstrap & Global Event Listeners
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
    syncThemeIcons();
    initPWA();

    if (window.location && window.location.protocol === 'file:') {
        const protocolBanner = document.getElementById('protocol-warning-banner');
        if (protocolBanner) protocolBanner.classList.remove('hidden');
    }

    function updateLiveClock() {
        const timeEl = document.getElementById('live-time');
        const dateEl = document.getElementById('live-date');
        if (!timeEl || !dateEl) return;

        const now = new Date();
        timeEl.innerText = now.toLocaleTimeString('th-TH', { hour12: false });
        dateEl.innerText = now.toLocaleDateString('th-TH', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
    setInterval(updateLiveClock, 1000);
    updateLiveClock();

    const dateInput = document.getElementById('record-date');
    if (dateInput) {
        if (!dateInput.value) {
            dateInput.value = getLocalYYYYMMDD();
        }
        updateThaiDateDisplay(dateInput.value);
    }

    renderTable();

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeStudentMasterModal();
            closeBatchPrintModal();
            closeMobileToolsModal();
        }
    });
});
