// ══ Chart.js global defaults ══════════════════════════════════════
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.07)';
Chart.defaults.font.family = "'Inter', sans-serif";

// ══ Toast Notifications ════════════════════════════════════════════
function showToast(msg, type = 'info', duration = 3200) {
  const tc = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  tc.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(20px)'; t.style.transition = 'all .3s'; setTimeout(() => t.remove(), 300); }, duration);
}

// ══ SPA Router ════════════════════════════════════════════════════
const pages   = document.querySelectorAll('.page');
const navLinks = document.querySelectorAll('.nav-link');

function showPage(name) {
  pages.forEach(p => p.classList.toggle('active', p.id === `page-${name}`));
  navLinks.forEach(l => l.classList.toggle('active', l.dataset.page === name));
  if (name === 'metrics') loadMetricsPage();
  if (name === 'history') loadHistoryPage();
}

navLinks.forEach(l => l.addEventListener('click', e => {
  e.preventDefault();
  showPage(l.dataset.page);
}));

// Hero CTA → Predict page
document.getElementById('hero-cta').addEventListener('click', () => showPage('predict'));

// ══ Home: Load KPI Metrics ════════════════════════════════════════
async function loadHomeMetrics() {
  try {
    const m = await fetch('/metrics').then(r => r.json());
    const vals = {
      'kpi-precision': pct(m.precision),
      'kpi-recall':    pct(m.recall),
      'kpi-map50':     pct(m.map50),
      'kpi-map5095':   pct(m.map50_95),
    };
    for (const [id, val] of Object.entries(vals)) {
      const el = document.getElementById(id);
      if (el) { animateCount(el, parseFloat(val)); }
    }
    document.querySelectorAll('#home-metrics .kpi-card').forEach(c => c.classList.remove('loading'));
  } catch(e) { console.error('metrics load failed', e); }
}

function pct(v) { return (v * 100).toFixed(1) + '%'; }

function animateCount(el, target) {
  let current = 0;
  const step = target / 40;
  const id = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = current.toFixed(1) + '%';
    if (current >= target) clearInterval(id);
  }, 20);
}

loadHomeMetrics();

// ══ Predict Page ══════════════════════════════════════════════════
const uploadZone    = document.getElementById('upload-zone');
const fileInput     = document.getElementById('file-input');
const uploadBtn     = document.getElementById('upload-btn');
const previewCard   = document.getElementById('preview-card');
const previewImg    = document.getElementById('preview-img');
const previewMeta   = document.getElementById('preview-meta');
const analyzeBtn    = document.getElementById('analyze-btn');
const analyzeText   = document.getElementById('analyze-text');
const analyzeSpinner= document.getElementById('analyze-spinner');
const resultsContent= document.getElementById('results-content');
const placeholder   = document.getElementById('results-placeholder');
const resetBtn      = document.getElementById('reset-btn');
const changeImgBtn  = document.getElementById('change-img-btn');

let selectedFile  = null;
let donutInst     = null;

// Drag-and-drop
uploadZone.addEventListener('dragover',  e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop',      e => { e.preventDefault(); uploadZone.classList.remove('drag-over'); const f = e.dataTransfer.files[0]; if (f) handleFile(f); });
uploadZone.addEventListener('click',     () => fileInput.click());
uploadBtn.addEventListener('click',      e => { e.stopPropagation(); fileInput.click(); });
fileInput.addEventListener('change',     () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
changeImgBtn.addEventListener('click',   () => fileInput.click());

function handleFile(file) {
  selectedFile = file;
  previewImg.src = URL.createObjectURL(file);
  const kb = (file.size / 1024).toFixed(1);
  previewMeta.textContent = `${file.name} · ${kb} KB`;
  uploadZone.classList.add('hidden');
  previewCard.classList.remove('hidden');
  resultsContent.classList.add('hidden');
  placeholder.classList.remove('hidden');
}

analyzeBtn.addEventListener('click', async () => {
  if (!selectedFile) return;
  analyzeText.textContent = 'Analyzing…';
  analyzeSpinner.classList.remove('hidden');
  analyzeBtn.disabled = true;

  try {
    const fd = new FormData();
    fd.append('image', selectedFile);
    const res = await fetch('/predict', { method: 'POST', body: fd });
    if (!res.ok) throw new Error('Server error ' + res.status);
    const data = await res.json();
    displayResults(data);
    showToast('✓ Detection complete', 'success');
  } catch(err) {
    showToast('Detection failed: ' + err.message, 'error');
  } finally {
    analyzeText.textContent = 'Run Detection';
    analyzeSpinner.classList.add('hidden');
    analyzeBtn.disabled = false;
  }
});

function displayResults(data) {
  // Annotated image
  const annotImg = document.getElementById('annotated-img');
  annotImg.src = `data:image/jpeg;base64,${data.image_b64}`;

  // Download link
  const dl = document.getElementById('download-link');
  dl.href = `data:image/jpeg;base64,${data.image_b64}`;

  // Badge
  const badge = document.getElementById('result-badge');
  badge.textContent = data.status;
  badge.className = 'result-badge ' + (data.status === 'Healthy' ? 'healthy' : '');

  // Stats
  document.getElementById('stat-total').textContent    = data.stats.total;
  document.getElementById('stat-infected').textContent = data.stats.infected;
  document.getElementById('stat-healthy').textContent  = data.stats.healthy;

  // Donut chart
  buildDonutChart(data);

  // Detections list
  buildDetections(data.detections);

  // Toggle visibility
  placeholder.classList.add('hidden');
  resultsContent.classList.remove('hidden');
  resultsContent.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const INFECTED_CLS = new Set(['trophozoite','schizont','ring','gametocyte']);

function buildDonutChart(data) {
  const dist = data.class_distribution;
  const labels = Object.keys(dist);
  const values = Object.values(dist);
  const colors = labels.map(l => INFECTED_CLS.has(l.toLowerCase()) ? '#ef4444' : '#22c55e');

  if (donutInst) donutInst.destroy();
  const ctx = document.getElementById('donut-chart').getContext('2d');
  donutInst = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderColor: 'transparent', borderWidth: 0, hoverOffset: 6 }] },
    options: {
      cutout: '68%',
      plugins: { legend: { display: false }, tooltip: { callbacks: {
        label: i => ` ${i.label}: ${i.raw}`
      }}},
      animation: { duration: 900, easing: 'easeOutQuart' }
    }
  });

  // Donut center text
  const center = document.getElementById('donut-center');
  center.innerHTML = `<span class="dc-val">${data.stats.total}</span><span class="dc-lbl">Cells</span>`;

  // Class list
  const list = document.getElementById('class-dist-list');
  list.innerHTML = '';
  if (labels.length === 0) {
    list.innerHTML = '<p class="no-det">No cells detected.</p>';
    return;
  }
  for (const [cls, cnt] of Object.entries(dist)) {
    const isInf = INFECTED_CLS.has(cls.toLowerCase());
    list.innerHTML += `<div class="cls-row-d">
      <span class="cls-name">${cls}</span>
      <div style="display:flex;align-items:center;gap:8px">
        <span style="width:8px;height:8px;border-radius:50%;background:${isInf?'#ef4444':'#22c55e'};display:inline-block;flex-shrink:0"></span>
        <span class="cls-count">${cnt}</span>
      </div>
    </div>`;
  }
}

function buildDetections(dets) {
  const list = document.getElementById('detections-list');
  const badge = document.getElementById('det-count-badge');
  badge.textContent = dets.length;
  list.innerHTML = '';

  if (dets.length === 0) {
    list.innerHTML = '<p class="no-det">No detections found.</p>';
    return;
  }

  dets.slice(0, 40).forEach(det => {
    const isInf = det.status === 'Infected';
    const barColor = isInf ? '#ef4444' : '#22c55e';
    list.innerHTML += `
      <div class="det-item ${isInf ? 'infected-det' : ''}">
        <div>
          <div class="det-label">Class</div>
          <div class="det-val">${det.class}</div>
        </div>
        <div>
          <div class="det-label">Confidence</div>
          <div class="det-val">${det.confidence}%</div>
          <div class="conf-bar-wrap" style="margin-top:5px">
            <div class="conf-bar" style="width:${det.confidence}%;background:${barColor}"></div>
          </div>
        </div>
        <div>
          <div class="det-label">BBox</div>
          <div class="det-val" style="font-size:11px">[${det.bbox.slice(0,2).map(v=>v.toFixed(0)).join(',')}]</div>
        </div>
        <span class="det-status-badge ${isInf ? 'infected' : 'healthy'}">${det.status}</span>
      </div>`;
  });

  if (dets.length > 40) {
    list.innerHTML += `<p class="no-det">…and ${dets.length - 40} more</p>`;
  }
}

resetBtn.addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';
  previewImg.src = '';
  uploadZone.classList.remove('hidden');
  previewCard.classList.add('hidden');
  resultsContent.classList.add('hidden');
  placeholder.classList.remove('hidden');
  if (donutInst) { donutInst.destroy(); donutInst = null; }
});

// ══ Metrics Page ══════════════════════════════════════════════════
let metricsLoaded = false;
let radarInst = null, lossInst = null;

async function loadMetricsPage() {
  if (metricsLoaded) return;
  try {
    const m = await fetch('/metrics').then(r => r.json());

    // KPI row
    const kpiDefs = [
      { label:'Precision', key:'precision', icon_cls:'kpi-blue' },
      { label:'Recall',    key:'recall',    icon_cls:'kpi-violet' },
      { label:'mAP@50',   key:'map50',     icon_cls:'kpi-cyan' },
      { label:'mAP@50-95',key:'map50_95',  icon_cls:'kpi-green' },
    ];
    const kpiRow = document.getElementById('metrics-tiles');
    kpiRow.innerHTML = kpiDefs.map(d => `
      <div class="kpi-card">
        <div class="kpi-body">
          <span class="kpi-label">${d.label}</span>
          <span class="kpi-value">${(m[d.key]*100).toFixed(1)}%</span>
        </div>
        <div class="kpi-trend" style="color:var(--text-dim)">Training result</div>
      </div>`).join('');

    // Radar chart
    if (radarInst) radarInst.destroy();
    radarInst = new Chart(document.getElementById('radar-chart').getContext('2d'), {
      type: 'radar',
      data: {
        labels: ['Precision','Recall','mAP@50','mAP@50-95'],
        datasets: [{
          label: 'Score',
          data: [m.precision, m.recall, m.map50, m.map50_95],
          backgroundColor: 'rgba(99,102,241,0.15)',
          borderColor: '#6366f1',
          pointBackgroundColor: '#6366f1',
          pointRadius: 4,
          borderWidth: 2,
        }]
      },
      options: {
        scales: { r: { min: 0, max: 1, ticks: { stepSize: 0.25, backdropColor: 'transparent' }, grid: { color: 'rgba(255,255,255,0.07)' }, angleLines: { color: 'rgba(255,255,255,0.07)' } } },
        plugins: { legend: { display: false } },
        animation: { duration: 900, easing: 'easeOutQuart' }
      }
    });

    // Loss chart — horizontal bar
    if (lossInst) lossInst.destroy();
    lossInst = new Chart(document.getElementById('loss-chart').getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['Box Loss','Class Loss','DFL Loss'],
        datasets: [{
          label: 'Loss',
          data: [m.box_loss, m.cls_loss, m.dfl_loss],
          backgroundColor: ['rgba(239,68,68,0.7)','rgba(249,115,22,0.7)','rgba(245,158,11,0.7)'],
          borderRadius: 6,
          barThickness: 28,
        }]
      },
      options: {
        indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: {
          x: { min: 0, grid: { color: 'rgba(255,255,255,0.07)' } },
          y: { grid: { display: false } }
        },
        animation: { duration: 900, easing: 'easeOutQuart' }
      }
    });

    // Metrics table
    const tbody = document.querySelector('#metrics-table tbody');
    const rows = [
      { name:'Precision', key:'precision', cat:'Performance' },
      { name:'Recall',    key:'recall',    cat:'Performance' },
      { name:'mAP@50',   key:'map50',     cat:'Performance' },
      { name:'mAP@50-95',key:'map50_95',  cat:'Performance' },
      { name:'Box Loss',  key:'box_loss',  cat:'Loss' },
      { name:'Class Loss',key:'cls_loss',  cat:'Loss' },
      { name:'DFL Loss',  key:'dfl_loss',  cat:'Loss' },
    ];
    tbody.innerHTML = rows.map(r => {
      const v = m[r.key];
      const isLoss = r.cat === 'Loss';
      const barPct = isLoss ? Math.min(v * 200, 100) : v * 100;
      const barColor = isLoss ? '#ef4444' : '#6366f1';
      return `<tr>
        <td><strong>${r.name}</strong></td>
        <td><code style="color:var(--text)">${v}</code></td>
        <td><span class="tbl-badge ${isLoss?'loss':'perf'}">${r.cat}</span></td>
        <td><span class="tbl-bar-wrap"><span class="tbl-bar" style="width:${barPct}%;background:${barColor}"></span></span></td>
      </tr>`;
    }).join('');

    metricsLoaded = true;
  } catch(e) { console.error('metrics page failed', e); }
}

// ══ History Page ══════════════════════════════════════════════════
async function loadHistoryPage() {
  const container = document.getElementById('history-container');
  container.innerHTML = '<p class="loading-text">Loading…</p>';
  try {
    const history = await fetch('/history').then(r => r.json());
    if (history.length === 0) {
      container.innerHTML = `<div class="history-empty">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 3a9 9 0 00-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7a6.97 6.97 0 01-4.94-2.06l-1.42 1.42A8.95 8.95 0 0013 21a9 9 0 000-18zm-1 5v5l4.28 2.54.72-1.21L13.5 14V8H12z"/></svg>
        <p>No analyses yet. Go to <strong>Analyze</strong> to get started.</p>
      </div>`;
      return;
    }
    container.innerHTML = `<table class="history-table">
      <thead><tr><th>#</th><th>Filename</th><th>Date & Time</th><th>Cells</th><th>Infected</th><th>Healthy</th><th>Status</th></tr></thead>
      <tbody>${history.map((h, i) => {
        const dt  = new Date(h.timestamp).toLocaleString();
        const isI = h.status === 'Infected';
        return `<tr>
          <td style="color:var(--text-dim)">${i+1}</td>
          <td><span class="hist-filename">${h.filename}</span><div class="hist-time">${dt}</div></td>
          <td style="color:var(--text-muted)">${dt}</td>
          <td>${h.stats.total}</td>
          <td class="hist-inf">${h.stats.infected}</td>
          <td class="hist-hlt">${h.stats.healthy}</td>
          <td><span class="hist-badge ${isI?'infected':'healthy'}">${h.status}</span></td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;
  } catch(e) {
    container.innerHTML = '<p class="loading-text" style="color:var(--danger)">Failed to load history.</p>';
  }
}

document.getElementById('clear-history-btn').addEventListener('click', async () => {
  if (!confirm('Clear all analysis history? This cannot be undone.')) return;
  try {
    await fetch('/history/clear', { method: 'POST' });
    showToast('History cleared', 'success');
    loadHistoryPage();
  } catch(e) {
    showToast('Failed to clear history', 'error');
  }
});
