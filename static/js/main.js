// ── SPA Router ────────────────────────────────────────────────────
const pages = document.querySelectorAll('.page');
const navBtns = document.querySelectorAll('.nav-btn');

function showPage(name) {
  pages.forEach(p => p.classList.toggle('active', p.id === `page-${name}`));
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.page === name));
  if (name === 'metrics') loadMetricsPage();
  if (name === 'history') loadHistoryPage();
}

navBtns.forEach(btn => btn.addEventListener('click', () => showPage(btn.dataset.page)));

// ── Home Page: Load Metrics ────────────────────────────────────────
async function loadHomeMetrics() {
  try {
    const res = await fetch('/metrics');
    const m = await res.json();
    const tiles = document.querySelectorAll('#home-metrics .metric-tile');
    const labels = ['Precision','Recall','mAP@50','mAP@50-95','Box Loss','Class Loss','DFL Loss'];
    const keys   = ['precision','recall','map50','map50_95','box_loss','cls_loss','dfl_loss'];
    tiles.forEach((t, i) => {
      t.querySelector('.metric-label').textContent = labels[i];
      t.querySelector('.metric-value').textContent = m[keys[i]];
      t.classList.remove('loading');
    });
  } catch(e) { console.error('Failed to load metrics', e); }
}
loadHomeMetrics();

// ── Predict Page ───────────────────────────────────────────────────
const uploadZone  = document.getElementById('upload-zone');
const fileInput   = document.getElementById('file-input');
const uploadBtn   = document.getElementById('upload-btn');
const previewCard = document.getElementById('preview-card');
const previewImg  = document.getElementById('preview-img');
const analyzeBtn  = document.getElementById('analyze-btn');
const analyzeText = document.getElementById('analyze-text');
const analyzeSpinner = document.getElementById('analyze-spinner');
const resultsSection = document.getElementById('results-section');
const resetBtn    = document.getElementById('reset-btn');

let selectedFile = null;

// drag-and-drop
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault(); uploadZone.classList.remove('drag-over');
  const f = e.dataTransfer.files[0];
  if (f) handleFile(f);
});
uploadZone.addEventListener('click', () => fileInput.click());
uploadBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });

function handleFile(file) {
  selectedFile = file;
  const url = URL.createObjectURL(file);
  previewImg.src = url;
  uploadZone.classList.add('hidden');
  previewCard.classList.remove('hidden');
  resultsSection.classList.add('hidden');
}

analyzeBtn.addEventListener('click', async () => {
  if (!selectedFile) return;
  // Show spinner
  analyzeText.textContent = 'Analyzing…';
  analyzeSpinner.classList.remove('hidden');
  analyzeBtn.disabled = true;

  try {
    const formData = new FormData();
    formData.append('image', selectedFile);
    const res = await fetch('/predict', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Server error: ' + res.status);
    const data = await res.json();
    displayResults(data);
  } catch(err) {
    alert('Prediction failed: ' + err.message);
  } finally {
    analyzeText.textContent = 'Analyze Image';
    analyzeSpinner.classList.add('hidden');
    analyzeBtn.disabled = false;
  }
});

function displayResults(data) {
  // Annotated image
  const annotated = document.getElementById('annotated-img');
  annotated.src = `data:image/jpeg;base64,${data.image_b64}`;

  // Badge
  const badge = document.getElementById('result-badge');
  badge.textContent = data.status;
  badge.className = 'result-badge ' + (data.status === 'Healthy' ? 'healthy' : '');

  // Stats
  document.getElementById('stat-total').textContent    = data.stats.total;
  document.getElementById('stat-infected').textContent = data.stats.infected;
  document.getElementById('stat-healthy').textContent  = data.stats.healthy;

  // Class distribution
  const clsDist = document.getElementById('class-dist');
  clsDist.innerHTML = '';
  const INFECTED_CLS = new Set(['trophozoite','schizont','ring','gametocyte']);
  for (const [cls, count] of Object.entries(data.class_distribution)) {
    const isInf = INFECTED_CLS.has(cls.toLowerCase());
    clsDist.innerHTML += `
      <div class="cls-row">
        <span>${cls}</span>
        <div style="display:flex;align-items:center;gap:10px">
          <span>${count}</span>
          <span class="cls-badge ${isInf ? 'infected-cls' : ''}">${isInf ? 'Infected' : 'Healthy'}</span>
        </div>
      </div>`;
  }
  if (Object.keys(data.class_distribution).length === 0) {
    clsDist.innerHTML = '<p class="no-predictions">No cells detected.</p>';
  }

  // Detections list
  const detList = document.getElementById('detections-list');
  detList.innerHTML = '';
  if (data.detections.length === 0) {
    detList.innerHTML = '<p class="no-predictions">No detections found.</p>';
  } else {
    data.detections.slice(0, 30).forEach(det => {
      const isInf = det.status === 'Infected';
      detList.innerHTML += `
        <div class="detection-item ${isInf ? 'infected-det' : ''}">
          <div class="det-row">
            <span class="det-label">Class</span>
            <span class="det-val">${det.class}</span>
          </div>
          <div class="det-row">
            <span class="det-label">Confidence</span>
            <span class="det-val">${det.confidence}%</span>
          </div>
          <div class="det-row">
            <span class="det-label">Status</span>
            <span class="det-status ${isInf ? 'infected' : 'healthy'}">${det.status}</span>
          </div>
        </div>`;
    });
    if (data.detections.length > 30) {
      detList.innerHTML += `<p class="no-predictions">… and ${data.detections.length - 30} more detections</p>`;
    }
  }

  resultsSection.classList.remove('hidden');
  // Scroll to results
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

resetBtn.addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';
  previewImg.src = '';
  uploadZone.classList.remove('hidden');
  previewCard.classList.add('hidden');
  resultsSection.classList.add('hidden');
});

// ── Metrics Page ───────────────────────────────────────────────────
let metricsChartInst = null;
let lossChartInst = null;
let metricsLoaded = false;

async function loadMetricsPage() {
  if (metricsLoaded) return;
  try {
    const res = await fetch('/metrics');
    const m = await res.json();

    // Performance chart
    const perfCtx = document.getElementById('metrics-chart').getContext('2d');
    if (metricsChartInst) metricsChartInst.destroy();
    metricsChartInst = new Chart(perfCtx, {
      type: 'bar',
      data: {
        labels: ['Precision', 'Recall', 'mAP@50', 'mAP@50-95'],
        datasets: [{
          label: 'Score',
          data: [m.precision, m.recall, m.map50, m.map50_95],
          backgroundColor: ['#1976D2','#1E88E5','#2196F3','#42A5F5'],
          borderRadius: 8,
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, max: 1, grid: { color: '#E0E7EF' } },
          x: { grid: { display: false } }
        },
        animation: { duration: 900, easing: 'easeOutQuart' }
      }
    });

    // Loss chart
    const lossCtx = document.getElementById('loss-chart').getContext('2d');
    if (lossChartInst) lossChartInst.destroy();
    lossChartInst = new Chart(lossCtx, {
      type: 'bar',
      data: {
        labels: ['Box Loss', 'Class Loss', 'DFL Loss'],
        datasets: [{
          label: 'Loss',
          data: [m.box_loss, m.cls_loss, m.dfl_loss],
          backgroundColor: ['#FF7043','#EF5350','#EC407A'],
          borderRadius: 8,
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, grid: { color: '#E0E7EF' } },
          x: { grid: { display: false } }
        },
        animation: { duration: 900, easing: 'easeOutQuart' }
      }
    });

    // Metric tiles
    const tilesContainer = document.getElementById('metrics-tiles');
    const defs = [
      { label:'Precision', key:'precision' }, { label:'Recall', key:'recall' },
      { label:'mAP@50', key:'map50' }, { label:'mAP@50-95', key:'map50_95' },
      { label:'Box Loss', key:'box_loss' }, { label:'Class Loss', key:'cls_loss' },
      { label:'DFL Loss', key:'dfl_loss' },
    ];
    tilesContainer.innerHTML = defs.map(d => `
      <div class="metric-tile">
        <span class="metric-label">${d.label}</span>
        <span class="metric-value">${m[d.key]}</span>
      </div>`).join('');

    metricsLoaded = true;
  } catch(e) { console.error('Failed to load metrics', e); }
}

// ── History Page ───────────────────────────────────────────────────
async function loadHistoryPage() {
  const list = document.getElementById('history-list');
  list.innerHTML = '<p style="text-align:center;padding:24px;color:#546E7A">Loading…</p>';
  try {
    const res = await fetch('/history');
    const history = await res.json();
    if (history.length === 0) {
      list.innerHTML = `
        <div class="history-empty">
          <span class="empty-icon">🔬</span>
          <p>No analyses yet.<br>Go to <strong>Predict</strong> to get started.</p>
        </div>`;
      return;
    }
    list.innerHTML = history.map(h => {
      const dt = new Date(h.timestamp);
      const timeStr = dt.toLocaleString();
      const isInf = h.status === 'Infected';
      return `
        <div class="history-item">
          <div class="hist-info">
            <div class="hist-filename">${h.filename}</div>
            <div class="hist-time">${timeStr}</div>
            <div class="hist-stats">Cells: ${h.stats.total} · Infected: ${h.stats.infected} · Healthy: ${h.stats.healthy}</div>
          </div>
          <span class="hist-badge ${isInf ? 'infected' : 'healthy'}">${h.status}</span>
        </div>`;
    }).join('');
  } catch(e) {
    list.innerHTML = '<p style="text-align:center;padding:24px;color:#D32F2F">Failed to load history.</p>';
  }
}
