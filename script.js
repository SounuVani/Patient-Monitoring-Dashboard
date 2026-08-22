'use strict';

/* ===== DOM Elements ===== */
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const menuToggle = document.getElementById('menuToggle');
const themeToggle = document.getElementById('themeToggle');
const searchInput = document.getElementById('searchInput');
const liveClock = document.getElementById('liveClock');
const profileDropdown = document.getElementById('profileDropdown');
const profileTrigger = document.getElementById('profileTrigger');
const ecgCanvas = document.getElementById('ecgCanvas');
const ecgTimer = document.getElementById('ecgTimer');
const lastUpdated = document.getElementById('lastUpdated');
const startMonitoringBtn = document.getElementById('startMonitoring');
const pauseMonitoringBtn = document.getElementById('pauseMonitoring');
const alertsList = document.getElementById('alertsList');
const alertCount = document.getElementById('alertCount');
const tableFilter = document.getElementById('tableFilter');
const statusFilter = document.getElementById('statusFilter');
const historyTableBody = document.getElementById('historyTableBody');
const navLinks = document.querySelectorAll('.nav-link[data-section]');

/* ===== State ===== */
let ecgRunning = false;
let ecgStartTime = null;
let ecgElapsed = 0;
let ecgAnimationId = null;
let ecgTimerInterval = null;
let ecgOffset = 0;

/* ===== Sidebar Toggle ===== */
function toggleSidebar() {
  sidebar.classList.toggle('open');
  sidebarOverlay.classList.toggle('active');
}

menuToggle.addEventListener('click', toggleSidebar);
sidebarOverlay.addEventListener('click', toggleSidebar);

/* ===== Dark / Light Mode ===== */
function initTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  redrawCharts();
});

initTheme();

/* ===== Live Digital Clock ===== */
function updateClock() {
  const now = new Date();
  liveClock.textContent = now.toLocaleTimeString('en-US', { hour12: false });
}

setInterval(updateClock, 1000);
updateClock();

/* ===== Profile Dropdown ===== */
profileTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  profileDropdown.classList.toggle('open');
});

document.addEventListener('click', (e) => {
  if (!profileDropdown.contains(e.target)) {
    profileDropdown.classList.remove('open');
  }
});

/* ===== Sidebar Active Navigation ===== */
function setActiveNav(sectionId) {
  navLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.section === sectionId);
  });
}

navLinks.forEach((link) => {
  link.addEventListener('click', function (e) {
    e.preventDefault();
    const targetId = this.getAttribute('href');
    const target = document.querySelector(targetId);

    if (target) {
      const header = document.querySelector('.topbar');
      const headerHeight = header ? header.offsetHeight : 0;
      const targetPosition = target.getBoundingClientRect().top + (window.pageYOffset || window.scrollY) - headerHeight - 15;

      window.scrollTo({
        top: targetPosition,
        behavior: 'smooth'
      });

      setActiveNav(this.dataset.section);
    }

    if (sidebar.classList.contains('open')) {
      toggleSidebar();
    }
  });
});

const sections = document.querySelectorAll('main section[id]');
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        setActiveNav(entry.target.id);
      }
    });
  },
  { rootMargin: '-90px 0px -40% 0px', threshold: 0.25 }
);

sections.forEach((section) => {
  sectionObserver.observe(section);
});

/* ===== Animated Counters ===== */
function animateCounters() {
  document.querySelectorAll('.stat-value[data-target]').forEach((el) => {
    const target = parseInt(el.dataset.target, 10);
    const duration = 2000;
    const start = performance.now();

    function step(timestamp) {
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.floor(eased * target);
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = target;
    }

    requestAnimationFrame(step);
  });
}

const statsSection = document.getElementById('dashboard');
const counterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCounters();
        counterObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.3 }
);
counterObserver.observe(statsSection);

/* ===== Search Functionality ===== */
searchInput.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase().trim();
  document.querySelectorAll('.search-highlight').forEach((el) => el.classList.remove('search-highlight'));

  if (!query) return;

  const searchable = document.querySelectorAll(
    '.patient-card, .vital-card, .stat-card, .alert-item, #historyTable tbody tr, .panel-header h3'
  );

  let found = false;
  searchable.forEach((el) => {
    if (el.textContent.toLowerCase().includes(query)) {
      el.classList.add('search-highlight');
      if (!found) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        found = true;
      }
    }
  });
});

/* ===== Mini Charts for Vital Cards ===== */
function drawMiniChart(canvasId, data, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  data.forEach((val, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((val - min) / range) * (h - 8) - 4;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, color + '33');
  grad.addColorStop(1, 'transparent');
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}

function generateTrendData(base, variance, count) {
  return Array.from({ length: count }, () => base + (Math.random() - 0.5) * variance);
}

function updateMiniCharts() {
  drawMiniChart('hrMiniChart', generateTrendData(78, 10, 20), '#ef4444');
  drawMiniChart('bpMiniChart', generateTrendData(125, 15, 20), '#3b82f6');
  drawMiniChart('spo2MiniChart', generateTrendData(98, 3, 20), '#22c55e');
  drawMiniChart('tempMiniChart', generateTrendData(98.6, 1.5, 20), '#f59e0b');
}

updateMiniCharts();
setInterval(updateMiniCharts, 5000);

/* ===== Live Vital Updates ===== */
function updateVitals() {
  const hr = 72 + Math.floor(Math.random() * 12);
  const sys = 118 + Math.floor(Math.random() * 14);
  const dia = 75 + Math.floor(Math.random() * 10);
  const spo2 = 95 + Math.floor(Math.random() * 5);
  const temp = (97.8 + Math.random() * 1.6).toFixed(1);

  document.getElementById('heartRateValue').textContent = hr;
  document.getElementById('bpValue').textContent = `${sys}/${dia}`;
  document.getElementById('spo2Value').textContent = spo2;
  document.getElementById('tempValue').textContent = temp;

  const progressBar = document.getElementById('spo2Progress');
  progressBar.style.width = `${spo2}%`;
}

setInterval(updateVitals, 4000);

/* ===== ECG Animation ===== */
function resizeEcgCanvas() {
  const display = ecgCanvas.parentElement;
  ecgCanvas.width = display.clientWidth;
  ecgCanvas.height = display.clientHeight;
}

function generateEcgPoint(x, offset) {
  const cycle = (x + offset) % 120;
  if (cycle < 10) return 0;
  if (cycle < 15) return -0.3;
  if (cycle < 18) return 1.0;
  if (cycle < 22) return -0.5;
  if (cycle < 30) return 0.15;
  if (cycle < 40) return -0.1;
  if (cycle < 50) return 0.4;
  if (cycle < 55) return -0.2;
  return 0;
}

function drawEcg() {
  const ctx = ecgCanvas.getContext('2d');
  const w = ecgCanvas.width;
  const h = ecgCanvas.height;
  const midY = h / 2;

  ctx.fillStyle = 'rgba(10, 22, 40, 0.3)';
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 8;

  for (let x = 0; x < w; x++) {
    const y = midY - generateEcgPoint(x, ecgOffset) * (h * 0.35);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (ecgRunning) {
    ecgOffset += 2;
    ecgAnimationId = requestAnimationFrame(drawEcg);
  }
}

function formatEcgTime(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function updateEcgTimer() {
  if (!ecgRunning || !ecgStartTime) return;
  const elapsed = ecgElapsed + Math.floor((Date.now() - ecgStartTime) / 1000);
  ecgTimer.textContent = formatEcgTime(elapsed);
}

function updateLastUpdated() {
  lastUpdated.textContent = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

startMonitoringBtn.addEventListener('click', () => {
  if (ecgRunning) return;
  ecgRunning = true;
  ecgStartTime = Date.now();
  pauseMonitoringBtn.classList.remove('active-pause');
  resizeEcgCanvas();
  drawEcg();
  ecgTimerInterval = setInterval(updateEcgTimer, 1000);
  updateLastUpdated();
  startMonitoringBtn.style.opacity = '0.6';
  pauseMonitoringBtn.style.opacity = '1';
});

pauseMonitoringBtn.addEventListener('click', () => {
  if (!ecgRunning) return;
  ecgRunning = false;
  ecgElapsed += Math.floor((Date.now() - ecgStartTime) / 1000);
  ecgStartTime = null;
  cancelAnimationFrame(ecgAnimationId);
  clearInterval(ecgTimerInterval);
  pauseMonitoringBtn.classList.add('active-pause');
  startMonitoringBtn.style.opacity = '1';
});

window.addEventListener('resize', () => {
  resizeEcgCanvas();
  if (ecgRunning) drawEcg();
  redrawCharts();
});

resizeEcgCanvas();
drawEcg();

/* ===== Live Alert Generation ===== */
const alertTemplates = [
  { type: 'critical', icon: '🚨', message: 'Emergency Alert — Code Blue activated in Ward B' },
  { type: 'critical', icon: '❤️', message: 'Critical Heart Rate — Patient HR exceeded 120 BPM' },
  { type: 'warning', icon: '⚠️', message: 'High Blood Pressure — Reading: {bp} mmHg detected' },
  { type: 'warning', icon: '🫁', message: 'Low Oxygen Level — SpO₂ dropped to {spo2}%' },
  { type: 'warning', icon: '🌡', message: 'High Temperature — Reading: {temp}°F detected' },
  { type: 'normal', icon: '✅', message: 'Vitals Normalized — All readings within acceptable range' },
  { type: 'normal', icon: '💊', message: 'Medication Administered — Dosage confirmed and logged' },
];

function getCurrentTime() {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function createAlert(template) {
  const bp = `${130 + Math.floor(Math.random() * 20)}/${85 + Math.floor(Math.random() * 15)}`;
  const spo2 = 88 + Math.floor(Math.random() * 5);
  const temp = (100 + Math.random() * 1.5).toFixed(1);

  const message = template.message
    .replace('{bp}', bp)
    .replace('{spo2}', spo2)
    .replace('{temp}', temp);

  const alertEl = document.createElement('div');
  alertEl.className = `alert-item ${template.type}`;
  alertEl.innerHTML = `
    <div class="alert-icon">${template.icon}</div>
    <div class="alert-content">
      <span class="alert-time">${getCurrentTime()}</span>
      <p class="alert-message">${message}</p>
    </div>
  `;

  alertsList.insertBefore(alertEl, alertsList.firstChild);

  const items = alertsList.querySelectorAll('.alert-item');
  if (items.length > 8) items[items.length - 1].remove();

  const activeAlerts = alertsList.querySelectorAll('.alert-item.critical, .alert-item.warning').length;
  alertCount.textContent = `${activeAlerts} Active`;

  const badge = document.getElementById('notifBadge');
  badge.textContent = parseInt(badge.textContent, 10) + 1;
}

setInterval(() => {
  const template = alertTemplates[Math.floor(Math.random() * alertTemplates.length)];
  createAlert(template);
}, 6000);

/* ===== Patient History Table ===== */
const historyData = [
  { date: 'Jul 20, 2026 11:30 PM', hr: '78 BPM', bp: '125/80', o2: '98%', temp: '98.6°F', status: 'normal' },
  { date: 'Jul 20, 2026 09:15 PM', hr: '82 BPM', bp: '130/85', o2: '97%', temp: '98.4°F', status: 'stable' },
  { date: 'Jul 20, 2026 06:00 PM', hr: '95 BPM', bp: '145/92', o2: '94%', temp: '99.8°F', status: 'critical' },
  { date: 'Jul 20, 2026 02:30 PM', hr: '76 BPM', bp: '122/78', o2: '99%', temp: '98.2°F', status: 'normal' },
  { date: 'Jul 19, 2026 11:45 PM', hr: '80 BPM', bp: '128/82', o2: '96%', temp: '98.8°F', status: 'stable' },
  { date: 'Jul 19, 2026 08:00 PM', hr: '88 BPM', bp: '135/88', o2: '95%', temp: '99.2°F', status: 'stable' },
  { date: 'Jul 19, 2026 03:15 PM', hr: '102 BPM', bp: '150/98', o2: '91%', temp: '101.2°F', status: 'critical' },
  { date: 'Jul 19, 2026 10:00 AM', hr: '74 BPM', bp: '120/76', o2: '98%', temp: '98.0°F', status: 'normal' },
  { date: 'Jul 18, 2026 09:30 PM', hr: '79 BPM', bp: '124/79', o2: '97%', temp: '98.5°F', status: 'normal' },
  { date: 'Jul 18, 2026 02:00 PM', hr: '86 BPM', bp: '132/84', o2: '96%', temp: '99.0°F', status: 'stable' },
];

function renderHistoryTable(data) {
  historyTableBody.innerHTML = data
    .map(
      (row) => `
    <tr data-status="${row.status}">
      <td>${row.date}</td>
      <td>${row.hr}</td>
      <td>${row.bp}</td>
      <td>${row.o2}</td>
      <td>${row.temp}</td>
      <td><span class="status-badge ${row.status}">${row.status}</span></td>
    </tr>
  `
    )
    .join('');
}

function filterTable() {
  const textQuery = tableFilter.value.toLowerCase();
  const statusQuery = statusFilter.value;

  document.querySelectorAll('#historyTable tbody tr').forEach((row) => {
    const status = row.dataset.status;
    const text = row.textContent.toLowerCase();
    const statusMatch = statusQuery === 'all' || status === statusQuery;
    const textMatch = !textQuery || text.includes(textQuery);
    row.classList.toggle('hidden', !(statusMatch && textMatch));
  });
}

tableFilter.addEventListener('input', filterTable);
statusFilter.addEventListener('change', filterTable);
renderHistoryTable(historyData);

/* ===== Canvas Charts (No Chart.js) ===== */
function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    grid: isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(148, 163, 184, 0.2)',
    text: isDark ? '#94a3b8' : '#64748b',
  };
}

function drawLineChart(canvasId, datasets, labels) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const parent = canvas.parentElement;
  canvas.width = parent.clientWidth - 48;
  canvas.height = 260;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartW = w - padding.left - padding.right;
  const chartH = h - padding.top - padding.bottom;
  const colors = getChartColors();

  ctx.clearRect(0, 0, w, h);

  const allValues = datasets.flatMap((d) => d.data);
  const maxVal = Math.max(...allValues) * 1.1;
  const minVal = Math.min(...allValues) * 0.9;
  const range = maxVal - minVal || 1;

  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  const gridLines = 5;
  for (let i = 0; i <= gridLines; i++) {
    const y = padding.top + (chartH / gridLines) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(w - padding.right, y);
    ctx.stroke();

    const val = maxVal - (range / gridLines) * i;
    ctx.fillStyle = colors.text;
    ctx.font = '11px Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(val), padding.left - 8, y + 4);
  }

  labels.forEach((label, i) => {
    if (i % 3 !== 0 && i !== labels.length - 1) return;
    const x = padding.left + (i / (labels.length - 1)) * chartW;
    ctx.fillStyle = colors.text;
    ctx.font = '10px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, h - 10);
  });

  datasets.forEach((dataset) => {
    ctx.beginPath();
    ctx.strokeStyle = dataset.color;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';

    dataset.data.forEach((val, i) => {
      const x = padding.left + (i / (dataset.data.length - 1)) * chartW;
      const y = padding.top + chartH - ((val - minVal) / range) * chartH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();

    const grad = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartH);
    grad.addColorStop(0, dataset.color + '26');
    grad.addColorStop(1, 'transparent');

    ctx.lineTo(padding.left + chartW, padding.top + chartH);
    ctx.lineTo(padding.left, padding.top + chartH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    dataset.data.forEach((val, i) => {
      const x = padding.left + (i / (dataset.data.length - 1)) * chartW;
      const y = padding.top + chartH - ((val - minVal) / range) * chartH;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = dataset.color;
      ctx.fill();
    });
  });
}

function generateHourLabels() {
  const labels = [];
  for (let i = 23; i >= 0; i--) {
    const hour = (new Date().getHours() - i + 24) % 24;
    labels.push(`${hour}:00`);
  }
  return labels;
}

function generateHeartRateData() {
  return Array.from({ length: 24 }, () => 65 + Math.floor(Math.random() * 30));
}

function generateBPData() {
  return {
    systolic: Array.from({ length: 24 }, () => 115 + Math.floor(Math.random() * 25)),
    diastolic: Array.from({ length: 24 }, () => 72 + Math.floor(Math.random() * 18)),
  };
}

function redrawCharts() {
  const labels = generateHourLabels();
  const hrData = generateHeartRateData();
  const bpData = generateBPData();

  drawLineChart('heartRateChart', [{ data: hrData, color: '#ef4444' }], labels);
  drawLineChart(
    'bpChart',
    [
      { data: bpData.systolic, color: '#3b82f6' },
      { data: bpData.diastolic, color: '#8b5cf6' },
    ],
    labels
  );
}

redrawCharts();
setInterval(redrawCharts, 30000);

/* ===== Logout ===== */
document.getElementById('logoutBtn').addEventListener('click', (e) => {
  e.preventDefault();
  if (confirm('Are you sure you want to logout?')) {
    document.body.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:Segoe UI,sans-serif;background:#f0f4f8;color:#1e293b;flex-direction:column;gap:12px"><h2>Logged Out Successfully</h2><p>Thank you for using MediCare Pro</p><button onclick="location.reload()" style="padding:10px 24px;background:#3b82f6;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px">Login Again</button></div>';
  }
});

/* ===== Initialize ===== */
updateLastUpdated();
setInterval(updateLastUpdated, 30000);
