const $ = (id) => document.getElementById(id);

const els = {
  input: $('input'),
  typeCast: $('typeCast'),
  duplicate: $('duplicate'),
  autoConvert: $('autoConvert'),
  outJson: $('outJson'),
  outEnv: $('outEnv'),
  outTable: $('outTable'),
  tableBody: $('tableBody'),
  statTotal: $('statTotal'),
  statEmpty: $('statEmpty'),
  statDup: $('statDup'),
  status: $('status'),
  warnings: $('warnings'),
  toast: $('toast'),
};

let activeTab = 'json';
let lastResult = null;

const SAMPLE = `app:
  profile: \${ APP_PROFILE | development }
  name: \${ APP_NAME | IconPay BSI VA Integrator }
  version: \${ APP_VERSION | 1.0.0 }
  otel:
    enable: \${ APP_OTEL_ENABLE | false }
    otlp-endpoint: \${ APP_OTEL_OTLP | alloy.monitoring.svc.cluster.local:4317 }
  data-source:
    postgres:
      enable: \${ APP_POSTGRES_ENABLE | true }
      url: \${ APP_POSTGRES_URL | }
    redis:
      mode: \${ APP_REDIS_MODE | standalone } # standalone, cluster, sentinel
      prefix-key: \${ APP_REDIS_PREFIX | iconpay-bsi }
  server:
    fiber:
      port: \${ APP_FIBER_PORT | 3000 }
mariadb:
  icpay:
    max-open-conns: \${ APP_MARIADB_MAX_OPEN_CONNS | 20 }
    conn-max-lifetime: \${ APP_MARIADB_CONN_MAX_LIFETIME | 10m }`;

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function highlightJson(json) {
  return escapeHtml(json).replace(
    /(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g,
    (m, str, colon, bool, num) => {
      if (str) return colon ? `<span class="text-sky-300">${str}</span>${colon}` : `<span class="text-emerald-300">${str}</span>`;
      if (bool) return `<span class="text-violet-300">${bool}</span>`;
      if (num) return `<span class="text-amber-300">${num}</span>`;
      return m;
    }
  );
}

function render(result) {
  lastResult = result;
  const jsonText = JSON.stringify(result.json, null, 2);
  els.outJson.innerHTML = highlightJson(jsonText);
  els.outEnv.textContent = result.env;

  els.tableBody.innerHTML = result.entries
    .map(
      (e) => `<tr class="border-b border-slate-800/60 hover:bg-slate-800/40">
        <td class="px-3 py-1.5 text-slate-500">${e.line}</td>
        <td class="px-3 py-1.5 text-sky-300">${escapeHtml(e.name)}</td>
        <td class="px-3 py-1.5 ${e.value === '' ? 'text-slate-600 italic' : 'text-emerald-300'}">${e.value === '' ? '(kosong)' : escapeHtml(e.value)}</td>
        <td class="px-3 py-1.5 text-slate-400">${escapeHtml(e.path)}</td>
      </tr>`
    )
    .join('');

  els.statTotal.textContent = result.stats.total;
  els.statEmpty.textContent = result.stats.empty;
  els.statDup.textContent = result.stats.duplicates;

  if (result.warnings.length) {
    els.warnings.innerHTML = result.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    els.warnings.classList.remove('hidden');
  } else {
    els.warnings.classList.add('hidden');
  }
}

async function convert() {
  const text = els.input.value;
  els.status.textContent = 'Memproses…';
  try {
    const res = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        options: { typeCast: els.typeCast.checked, duplicate: els.duplicate.value },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal convert');
    render(data);
    els.status.textContent = '';
  } catch (err) {
    els.status.innerHTML = `<span class="text-rose-400">${escapeHtml(err.message)}</span>`;
  }
}

let debounce;
function scheduleConvert() {
  if (!els.autoConvert.checked) return;
  clearTimeout(debounce);
  debounce = setTimeout(convert, 300);
}

function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('tab-active', b.dataset.tab === tab));
  els.outJson.classList.toggle('hidden', tab !== 'json');
  els.outEnv.classList.toggle('hidden', tab !== 'env');
  els.outTable.classList.toggle('hidden', tab !== 'table');
}

function currentOutput() {
  if (!lastResult) return { text: '', name: 'output.json', type: 'application/json' };
  if (activeTab === 'env') return { text: lastResult.env + '\n', name: '.env', type: 'text/plain' };
  if (activeTab === 'table') {
    const rows = [['line', 'name', 'value', 'path'], ...lastResult.entries.map((e) => [e.line, e.name, e.value, e.path])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    return { text: csv, name: 'variables.csv', type: 'text/csv' };
  }
  return { text: JSON.stringify(lastResult.json, null, 2), name: 'output.json', type: 'application/json' };
}

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('opacity-0');
  setTimeout(() => els.toast.classList.add('opacity-0'), 1500);
}

// Events
els.input.addEventListener('input', scheduleConvert);
els.typeCast.addEventListener('change', convert);
els.duplicate.addEventListener('change', convert);
$('convertBtn').addEventListener('click', convert);
$('sampleBtn').addEventListener('click', () => { els.input.value = SAMPLE; convert(); });
$('clearBtn').addEventListener('click', () => { els.input.value = ''; convert(); });
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

$('copyBtn').addEventListener('click', async () => {
  const { text } = currentOutput();
  try {
    await navigator.clipboard.writeText(text);
    toast('Tersalin ke clipboard');
  } catch {
    toast('Gagal menyalin');
  }
});

$('downloadBtn').addEventListener('click', () => {
  const { text, name, type } = currentOutput();
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
});

$('fileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  els.input.value = await file.text();
  e.target.value = '';
  convert();
});

// Tab key di textarea -> 2 spasi
els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const { selectionStart: s, selectionEnd: t, value } = els.input;
    els.input.value = value.slice(0, s) + '  ' + value.slice(t);
    els.input.selectionStart = els.input.selectionEnd = s + 2;
  }
});

convert();
