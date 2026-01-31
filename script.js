// ===================================
// WFO Tracker - Year Overview Edition
// ===================================

// Global State
const CURRENT_YEAR = 2026;
const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

let currentMonth = null;
let selectedDay = null;
let allMonthsData = {};

// ===================================
// Date Utilities
// ===================================

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function getWeekends(year, month) {
    const weekends = [];
    const daysInMonth = getDaysInMonth(year, month);

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dayOfWeek = date.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            weekends.push(day);
        }
    }

    return weekends;
}

function getWorkingDays(year, month) {
    const totalDays = getDaysInMonth(year, month);
    const weekends = getWeekends(year, month);
    return totalDays - weekends.length;
}

function isWeekend(year, month, day) {
    const date = new Date(year, month, day);
    const dayOfWeek = date.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
}

function isToday(year, month, day) {
    const today = new Date();
    return today.getFullYear() === year &&
        today.getMonth() === month &&
        today.getDate() === day;
}

function formatDate(year, month, day) {
    const date = new Date(year, month, day);
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function getMonthKey(year, month) {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
}

// ===================================
// LocalStorage Management
// ===================================

function saveMonthData(monthKey, data) {
    const key = `wfo-tracker-${monthKey}`;
    localStorage.setItem(key, JSON.stringify(data));
    allMonthsData[monthKey] = data;
}

function loadMonthData(monthKey) {
    const key = `wfo-tracker-${monthKey}`;
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
}

function loadAllMonthsData() {
    allMonthsData = {};
    for (let month = 0; month < 12; month++) {
        const monthKey = getMonthKey(CURRENT_YEAR, month);
        const data = loadMonthData(monthKey);
        if (data) {
            allMonthsData[monthKey] = data;
        }
    }
}

// ===================================
// Calculation Engine
// ===================================

function calculateInitialWFO(workingDays, wfhQuota) {
    return Math.max(0, workingDays - wfhQuota);
}

function calculateLeavesCount(days) {
    let count = 0;
    for (const dayKey in days) {
        const status = days[dayKey].status;
        if (status === 'half-leave' || status === 'full-leave') {
            count++;
        }
    }
    return count;
}

function calculateAdjustedWFO(initialWFO, leavesCount) {
    return Math.max(0, initialWFO - leavesCount);
}

function calculateWFODone(days) {
    let count = 0;
    for (const dayKey in days) {
        if (days[dayKey].status === 'wfo') {
            count++;
        }
    }
    return count;
}

function calculateRemainingWFO(adjustedWFO, wfoDone) {
    return Math.max(0, adjustedWFO - wfoDone);
}

function getMetrics(monthData) {
    if (!monthData) return null;

    const leavesCount = calculateLeavesCount(monthData.days);
    const adjustedWFO = calculateAdjustedWFO(monthData.initialWFO, leavesCount);
    const wfoDone = calculateWFODone(monthData.days);
    const remainingWFO = calculateRemainingWFO(adjustedWFO, wfoDone);

    return {
        initialWFO: monthData.initialWFO,
        leavesCount,
        adjustedWFO,
        wfoDone,
        remainingWFO
    };
}

function calculateYearTotals() {
    let totalRemaining = 0;
    let configuredCount = 0;

    for (const monthKey in allMonthsData) {
        configuredCount++;
        const metrics = getMetrics(allMonthsData[monthKey]);
        if (metrics) {
            totalRemaining += metrics.remainingWFO;
        }
    }

    return {
        totalRemaining,
        configuredCount
    };
}

// ===================================
// Year Overview Rendering
// ===================================

function renderYearOverview() {
    loadAllMonthsData();

    const grid = document.getElementById('monthsGrid');
    grid.innerHTML = '';

    for (let month = 0; month < 12; month++) {
        const monthKey = getMonthKey(CURRENT_YEAR, month);
        const monthData = allMonthsData[monthKey];

        const card = document.createElement('div');
        card.className = 'month-card';

        if (monthData) {
            card.classList.add('configured');
            const metrics = getMetrics(monthData);
            const progress = metrics.adjustedWFO > 0
                ? ((metrics.adjustedWFO - metrics.remainingWFO) / metrics.adjustedWFO * 100)
                : 100;

            card.innerHTML = `
                <div class="month-name">${MONTHS[month]}</div>
                <div class="month-status">Configured</div>
                <div class="month-stats">
                    <div class="month-stat-row">
                        <span class="stat-key">Target</span>
                        <span class="stat-val">${metrics.adjustedWFO}</span>
                    </div>
                    <div class="month-stat-row">
                        <span class="stat-key">Done</span>
                        <span class="stat-val">${metrics.wfoDone}</span>
                    </div>
                    <div class="month-stat-row">
                        <span class="stat-key">Remaining</span>
                        <span class="stat-val highlight">${metrics.remainingWFO}</span>
                    </div>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress}%"></div>
                </div>
            `;
        } else {
            card.innerHTML = `
                <div class="month-name">${MONTHS[month]}</div>
                <div class="month-status">Not Set Up</div>
                <div class="month-stats">
                    <div class="month-stat-row">
                        <span class="stat-key">Click to configure</span>
                    </div>
                </div>
            `;
        }

        card.addEventListener('click', () => openMonth(month));
        grid.appendChild(card);
    }

    // Update year stats
    const yearTotals = calculateYearTotals();
    document.getElementById('totalWFORemaining').textContent = yearTotals.totalRemaining;
    document.getElementById('monthsConfigured').textContent = `${yearTotals.configuredCount}/12`;

    // Show year overview
    showScreen('yearOverview');
}

function openMonth(month) {
    const monthKey = getMonthKey(CURRENT_YEAR, month);
    const monthData = loadMonthData(monthKey);

    if (!monthData) {
        // Show setup screen
        currentMonth = { year: CURRENT_YEAR, month };
        showSetup();
    } else {
        // Show calendar view
        currentMonth = { year: CURRENT_YEAR, month, data: monthData };
        renderCalendar();
        renderSummary();
        showScreen('appContainer');
    }
}

// ===================================
// Setup Screen
// ===================================

function showSetup() {
    const monthName = MONTHS[currentMonth.month];
    document.getElementById('setupMonth').textContent = `${monthName} ${CURRENT_YEAR}`;
    updateSetupPreview();
    showScreen('setupScreen');
}

function updateSetupPreview() {
    const wfhQuota = parseInt(document.getElementById('wfhQuota').value) || 0;
    const totalDays = getDaysInMonth(CURRENT_YEAR, currentMonth.month);
    const weekends = getWeekends(CURRENT_YEAR, currentMonth.month);
    const workingDays = totalDays - weekends.length;
    const initialWFO = calculateInitialWFO(workingDays, wfhQuota);

    document.getElementById('previewTotal').textContent = totalDays;
    document.getElementById('previewWeekends').textContent = weekends.length;
    document.getElementById('previewWorking').textContent = workingDays;
    document.getElementById('previewWFO').textContent = initialWFO;
}

function submitSetup(e) {
    e.preventDefault();

    const wfhQuota = parseInt(document.getElementById('wfhQuota').value);

    if (isNaN(wfhQuota) || wfhQuota < 0) {
        alert('Please enter a valid WFH quota');
        return;
    }

    const workingDays = getWorkingDays(CURRENT_YEAR, currentMonth.month);
    const initialWFO = calculateInitialWFO(workingDays, wfhQuota);

    const monthKey = getMonthKey(CURRENT_YEAR, currentMonth.month);
    const monthData = {
        month: monthKey,
        wfhQuota,
        initialWFO,
        days: {}
    };

    // Auto-mark weekends
    const weekends = getWeekends(CURRENT_YEAR, currentMonth.month);
    weekends.forEach(day => {
        const dayKey = `${CURRENT_YEAR}-${String(currentMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        monthData.days[dayKey] = { status: 'weekend' };
    });

    saveMonthData(monthKey, monthData);
    currentMonth.data = monthData;

    document.getElementById('wfhQuota').value = '';

    renderCalendar();
    renderSummary();
    showScreen('appContainer');
}

// ===================================
// Calendar Rendering
// ===================================

function renderCalendar() {
    const { year, month, data: monthData } = currentMonth;
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = new Date(year, month, 1).getDay();

    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';

    // Add empty cells
    for (let i = 0; i < firstDay; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'day-tile empty';
        emptyCell.style.opacity = '0';
        emptyCell.style.pointerEvents = 'none';
        grid.appendChild(emptyCell);
    }

    // Add day tiles
    for (let day = 1; day <= daysInMonth; day++) {
        const tile = document.createElement('div');
        tile.className = 'day-tile';
        tile.textContent = day;
        tile.dataset.day = day;

        if (isToday(year, month, day)) {
            tile.classList.add('today');
        }

        if (isWeekend(year, month, day)) {
            tile.classList.add('weekend');
        } else {
            tile.addEventListener('click', () => openDaySelector(day));
        }

        // Apply status
        if (monthData) {
            const dayKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayInfo = monthData.days[dayKey];
            if (dayInfo && dayInfo.status) {
                tile.classList.add(dayInfo.status);
            }
        }

        grid.appendChild(tile);
    }

    document.getElementById('currentMonth').textContent = `${MONTHS[month]} ${year}`;
}

function renderSummary() {
    const metrics = getMetrics(currentMonth.data);

    if (metrics) {
        document.getElementById('summaryInitialWFO').textContent = metrics.initialWFO;
        document.getElementById('summaryLeaves').textContent = metrics.leavesCount;
        document.getElementById('summaryAdjustedWFO').textContent = metrics.adjustedWFO;
        document.getElementById('summaryWFODone').textContent = metrics.wfoDone;
        document.getElementById('summaryRemaining').textContent = metrics.remainingWFO;
    }
}

// ===================================
// Modal Management
// ===================================

function openDaySelector(day) {
    selectedDay = day;
    const { year, month } = currentMonth;

    document.getElementById('modalDate').textContent = formatDate(year, month, day);
    document.getElementById('dayModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeDaySelector() {
    document.getElementById('dayModal').classList.add('hidden');
    document.body.style.overflow = '';
    selectedDay = null;
}

function updateDayStatus(status) {
    if (!selectedDay || !currentMonth.data) return;

    const { year, month } = currentMonth;
    const monthKey = getMonthKey(year, month);
    const dayKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`;

    if (status === 'clear') {
        if (currentMonth.data.days[dayKey]) {
            delete currentMonth.data.days[dayKey];
        }
    } else {
        currentMonth.data.days[dayKey] = { status };
    }

    saveMonthData(monthKey, currentMonth.data);
    closeDaySelector();
    renderCalendar();
    renderSummary();
}

// ===================================
// Screen Navigation
// ===================================

function showScreen(screenId) {
    const screens = ['yearOverview', 'setupScreen', 'appContainer'];
    screens.forEach(id => {
        document.getElementById(id).classList.add('hidden');
    });
    document.getElementById(screenId).classList.remove('hidden');
}

// ===================================
// Event Listeners
// ===================================

function initEventListeners() {
    // Setup form
    document.getElementById('setupForm').addEventListener('submit', submitSetup);
    document.getElementById('wfhQuota').addEventListener('input', updateSetupPreview);

    // Back buttons
    document.getElementById('backToOverviewFromSetup').addEventListener('click', () => {
        renderYearOverview();
    });

    document.getElementById('backToOverview').addEventListener('click', () => {
        renderYearOverview();
    });

    // Edit month button
    document.getElementById('editMonth').addEventListener('click', () => {
        showSetup();
    });

    // Modal controls
    document.getElementById('closeModal').addEventListener('click', closeDaySelector);
    document.getElementById('dayModal').addEventListener('click', (e) => {
        if (e.target.id === 'dayModal') {
            closeDaySelector();
        }
    });

    // Status options
    document.querySelectorAll('.status-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const status = btn.dataset.status;
            updateDayStatus(status);
        });
    });
}

// ===================================
// Initialization
// ===================================

function init() {
    initEventListeners();
    renderYearOverview();
}

// Start the app
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
