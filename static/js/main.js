const css = getComputedStyle(document.documentElement);
const COL = {
  text: css.getPropertyValue('--text-dim').trim(),
  grid: css.getPropertyValue('--grid-line').trim(),
  ch1: css.getPropertyValue('--ch1').trim(),
  ch2: css.getPropertyValue('--ch2').trim(),
  ch3: css.getPropertyValue('--ch3').trim(),
  good: css.getPropertyValue('--good').trim(),
};

Chart.defaults.font.family = "'IBM Plex Mono', monospace";
Chart.defaults.font.size = 10.5;
Chart.defaults.color = COL.text;

/* ---------------- Tabs ---------------- */
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.view).classList.add('active');
  });
});

/* ---------------- Chart helpers ---------------- */
function stemConfig(labels, values, color) {
  return {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: color,
        barThickness: 4,
        borderRadius: 1,
      }]
    },
    options: {
      animation: { duration: 200 },
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: COL.grid },
          ticks: { maxTicksLimit: 12, color: COL.text },
          title: { display: true, text: 'n', color: COL.text }
        },
        y: {
          grid: { color: COL.grid },
          ticks: { color: COL.text }
        }
      }
    }
  };
}

function lineConfig(labels, datasets) {
  return {
    type: 'line',
    data: {
      labels,
      datasets: datasets.map(d => ({
        data: d.data,
        borderColor: d.color,
        backgroundColor: 'transparent',
        borderWidth: 1.6,
        pointRadius: 0,
        borderDash: d.dash || [],
        label: d.label || '',
      }))
    },
    options: {
      animation: { duration: 200 },
      plugins: {
        legend: { display: datasets.length > 1, labels: { boxWidth: 12, color: COL.text } }
      },
      scales: {
        x: {
          grid: { color: COL.grid },
          ticks: { maxTicksLimit: 8, color: COL.text },
          title: { display: true, text: 'f (cyc/sample)', color: COL.text }
        },
        y: { grid: { color: COL.grid }, ticks: { color: COL.text } }
      }
    }
  };
}

function upsert(chartRef, canvasId, config) {
  if (chartRef.chart) chartRef.chart.destroy();
  chartRef.chart = new Chart(document.getElementById(canvasId).getContext('2d'), config);
}

/* ================= VIEW 1: SIGNAL EXPLORER ================= */
const sigChart = {};

function toggleParamFields(prefix, type) {
  const nField = document.getElementById(`${prefix}-N-field`);
  const fField = document.getElementById(`${prefix}-freq-field`);
  if (nField) nField.style.display = (type === 'rect') ? '' : 'none';
  if (fField) fField.style.display = (type === 'sine' || type === 'cosine') ? '' : 'none';
}

async function fetchSignal(spec) {
  const res = await fetch('/api/signal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(spec)
  });
  return res.json();
}

function readSigSpec() {
  return {
    type: document.getElementById('sig-type').value,
    A: parseFloat(document.getElementById('sig-A').value),
    n0: parseInt(document.getElementById('sig-n0').value),
    N: parseInt(document.getElementById('sig-N').value),
    frequency: parseFloat(document.getElementById('sig-freq').value),
  };
}

async function updateSignalView() {
  const spec = readSigSpec();
  toggleParamFields('sig', spec.type);
  document.getElementById('sig-A-val').textContent = spec.A.toFixed(1);
  document.getElementById('sig-n0-val').textContent = spec.n0;
  document.getElementById('sig-N-val').textContent = spec.N;
  document.getElementById('sig-freq-val').textContent = spec.frequency.toFixed(2);

  const data = await fetchSignal(spec);
  document.getElementById('sig-expr').textContent = data.expression;
  document.getElementById('sig-range-label').textContent = `n = [${data.n[0]}, ${data.n[data.n.length - 1]}]`;
  upsert(sigChart, 'sig-chart', stemConfig(data.n, data.values, COL.ch1));
}

['sig-type', 'sig-A', 'sig-n0', 'sig-N', 'sig-freq'].forEach(id => {
  document.getElementById(id).addEventListener('input', updateSignalView);
});

/* ================= VIEW 2: SYSTEM LAB ================= */
const xChart = {}, hChart = {}, yChart = {}, XChart = {}, HChart = {}, YChart = {};

function readChannelSpec(prefix) {
  return {
    type: document.getElementById(`${prefix}-type`).value,
    A: parseFloat(document.getElementById(`${prefix}-A`).value),
    n0: parseInt(document.getElementById(`${prefix}-n0`).value),
    N: parseInt(document.getElementById(`${prefix}-N`).value),
    frequency: parseFloat(document.getElementById(`${prefix}-freq`).value),
  };
}

function syncChannelFields(prefix) {
  const type = document.getElementById(`${prefix}-type`).value;
  toggleParamFields(prefix, type);
}

['x', 'h'].forEach(prefix => {
  document.getElementById(`${prefix}-type`).addEventListener('change', () => syncChannelFields(prefix));
  syncChannelFields(prefix);
});

async function runSystem() {
  const payload = { x: readChannelSpec('x'), h: readChannelSpec('h') };
  const res = await fetch('/api/system', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  document.getElementById('x-expr').textContent = data.x_expr;
  document.getElementById('h-expr').textContent = data.h_expr;

  upsert(xChart, 'x-chart', stemConfig(data.n, data.x, COL.ch1));
  upsert(hChart, 'h-chart', stemConfig(data.n, data.h, COL.ch2));
  upsert(yChart, 'y-chart', stemConfig(data.ny, data.y, COL.ch3));

  upsert(XChart, 'X-chart', lineConfig(data.f, [{ data: data.X_mag, color: COL.ch1 }]));
  upsert(HChart, 'H-chart', lineConfig(data.f, [{ data: data.H_mag, color: COL.ch2 }]));
  upsert(YChart, 'Y-chart', lineConfig(data.f, [
    { data: data.Y_mag, color: COL.ch3, label: '|Y(f)|' },
    { data: data.product_mag, color: COL.good, dash: [4, 3], label: '|X(f)H(f)|' },
  ]));

  document.getElementById('max-error').textContent = data.max_error.toExponential(3);
}

document.getElementById('run-btn').addEventListener('click', runSystem);

/* ---------------- Init ---------------- */
updateSignalView();
runSystem();
