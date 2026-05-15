const API = 'https://aoeliya-fake-news-api.hf.space';
let batchCount = 0;

/* ── UTILS ── */
function $(id){ return document.getElementById(id); }

function toast(msg, dur=3200){
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(()=> t.classList.remove('show'), dur);
}

function updateCharCount(inputId, countId){
  const len = $(inputId).value.length;
  $(countId).textContent = len.toLocaleString() + ' chars';
}

function fmtPct(v){ return (v*100).toFixed(1)+'%'; }

function setLoading(btnId, loading, defaultContent){
  const btn = $(btnId);
  if(loading){
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Analyzing…';
  } else {
    btn.disabled = false;
    btn.innerHTML = defaultContent;
  }
}

/* ── TABS ── */
function switchTab(name, el){
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.seg-btn').forEach(b => {
    b.classList.remove('active');
    b.setAttribute('aria-selected','false');
  });
  $('panel-'+name).classList.add('active');
  el.classList.add('active');
  el.setAttribute('aria-selected','true');
  if(name === 'dashboard') { loadMetrics(); loadModelInfo(); loadHealth(); }
}

/* ── HEALTH ── */
async function checkHealth(){
  const dot  = $('status-dot');
  const text = $('status-text');
  dot.className = 'status-dot loading';
  text.textContent = 'Connecting…';
  try {
    const r = await fetch(`${API}/health`);
    const d = await r.json();
    const ok = r.ok && (d.model_loaded ?? d.status === 'ok');
    dot.className = 'status-dot ' + (ok ? 'online' : 'offline');
    text.textContent = ok ? 'API Online' : 'Model Not Loaded';
  } catch(e){
    dot.className = 'status-dot offline';
    text.textContent = 'API Offline';
  }
}

async function loadHealth(){
  const banner = $('health-banner');
  try {
    const r = await fetch(`${API}/health`);
    const d = await r.json();
    const ok = r.ok && (d.model_loaded ?? true);
    banner.className = 'health-banner visible ' + (ok ? 'ok' : 'fail');
    $('hb-dot').className = 'status-dot ' + (ok ? 'online' : 'offline');
    $('hb-title').textContent = ok ? 'API is Online & Model Loaded' : 'API Offline or Model Not Ready';
    $('hb-sub').textContent = d.message || d.status || '';
  } catch(e){
    banner.className = 'health-banner visible fail';
    $('hb-dot').className = 'status-dot offline';
    $('hb-title').textContent = 'Cannot reach API';
    $('hb-sub').textContent = `Make sure Flask is running at ${API}`;
  }
}

/* ── SINGLE PREDICT ── */
async function predictSingle(){
  const title = $('s-title').value.trim();
  const text  = $('s-text').value.trim();
  if(!title && !text){ toast('⚠️ Please enter a title or article text.'); return; }

  setLoading('predict-btn', true, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Analyze Article');

  const result = $('single-result');
  result.classList.remove('visible','fake','real');

  try {
    const t0 = performance.now();
    const res = await fetch(`${API}/api/v1/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, text })
    });

    if(!res.ok){
      const err = await res.json().catch(()=>({}));
      toast('❌ ' + (err.error || 'Prediction failed — check API.'));
      return;
    }

    const d = await res.json();
    const isFake = d.prediction === 'Fake' || d.label === 0;
    const conf   = d.confidence ?? 0;
    const pFake  = d.probabilities?.Fake ?? (isFake ? conf : 1-conf);
    const pReal  = d.probabilities?.True ?? d.probabilities?.Real ?? (isFake ? 1-conf : conf);
    const ms     = d.processing_time_ms ?? (performance.now()-t0).toFixed(1);

    const cls = isFake ? 'fake' : 'real';
    result.className = `result visible ${cls}`;

    $('result-badge').className = `result-badge ${cls}`;
    $('result-badge').innerHTML = `<span class="result-badge-dot"></span>${isFake ? '⚠️  Likely Fake News' : '✅  Likely Real News'}`;
    $('result-headline').textContent = isFake ? 'This appears to be fake.' : 'This appears to be real.';
    $('result-sub').textContent = `The model classified this article with ${fmtPct(conf)} confidence based on linguistic patterns learned from 44,898 labeled articles.`;

    $('conf-pct').textContent = fmtPct(conf);
    const fill = $('conf-fill');
    fill.className = `conf-fill ${cls}-fill`;
    setTimeout(()=> fill.style.width = fmtPct(conf), 50);

    $('prob-fake').textContent = fmtPct(pFake);
    $('prob-real').textContent = fmtPct(pReal);

    $('meta-time').textContent = `${parseFloat(ms).toFixed(1)} ms`;
    $('meta-len').textContent  = `${(d.input_received?.text_length ?? text.length).toLocaleString()} chars`;

    result.scrollIntoView({ behavior:'smooth', block:'nearest' });

  } catch(e){
    toast('❌ Network error — is Flask running at ' + API + '?');
  } finally {
    setLoading('predict-btn', false, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Analyze Article');
  }
}

function clearSingle(){
  $('s-title').value = '';
  $('s-text').value  = '';
  $('s-title-count').textContent = '0 chars';
  $('s-text-count').textContent  = '0 chars';
  const r = $('single-result');
  r.classList.remove('visible','fake','real');
  $('conf-fill').style.width = '0%';
}

function loadExample(){
  const examples = [
    {
      title: "NASA Discovers Water Ice at Mars' South Pole Using New Radar Data",
      text: "Scientists at NASA's Jet Propulsion Laboratory announced Monday the discovery of a vast lake of liquid water beneath the south polar ice cap of Mars. The finding, published in the journal Science, is based on radar data gathered by the European Space Agency's Mars Express spacecraft over a period of 12 years. Researchers analyzed more than 29 radar profiles and detected a bright reflection underneath the 1.5-kilometer-thick layer of ice, consistent with the presence of liquid water. The lake is estimated to be about 20 kilometers wide."
    },
    {
      title: "Government Secretly Implanting Microchips in COVID Vaccines, Whistleblower Claims",
      text: "A so-called whistleblower with no verifiable credentials has claimed without evidence that government agencies around the world are using COVID-19 vaccination programs as a cover to implant tracking microchips into the population. The individual, who refused to provide their name or any documentation, appeared in an anonymous video that has been shared millions of times on social media platforms. Health experts and fact-checkers have unanimously debunked these claims, noting that vaccine syringes are far too small to contain any electronic device and that the ingredients in all approved vaccines are fully disclosed and independently verified."
    }
  ];
  const ex = examples[Math.floor(Math.random()*examples.length)];
  $('s-title').value = ex.title;
  $('s-text').value  = ex.text;
  updateCharCount('s-title','s-title-count');
  updateCharCount('s-text','s-text-count');
  toast('Example article loaded — click Analyze!');
}

/* ── BATCH ── */
function addBatchItem(){
  batchCount++;
  const n = batchCount;
  const div = document.createElement('div');
  div.className = 'batch-item';
  div.id = `batch-item-${n}`;
  div.innerHTML = `
    <div class="batch-item-header">
      <span class="batch-item-num">Article ${n}</span>
      <button class="batch-item-remove" onclick="removeBatchItem(${n})" aria-label="Remove article ${n}">×</button>
    </div>
    <div class="form-group" style="margin-bottom:10px;">
      <input class="form-input" type="text" id="bt-${n}-title" placeholder="Headline" />
    </div>
    <div class="form-group" style="margin-bottom:0;">
      <textarea class="form-textarea" id="bt-${n}-text" rows="3" placeholder="Article body"></textarea>
    </div>
  `;
  $('batch-list').appendChild(div);
}

function removeBatchItem(n){
  const el = $(`batch-item-${n}`);
  if(el) el.remove();
}

function clearBatch(){
  $('batch-list').innerHTML = '';
  $('batch-results').innerHTML = '';
  batchCount = 0;
}

async function predictBatch(){
  const items = $('batch-list').querySelectorAll('.batch-item');
  if(!items.length){ toast('⚠️ Add at least one article first.'); return; }

  const articles = [];
  items.forEach(item => {
    const n = item.id.replace('batch-item-','');
    const title = document.getElementById(`bt-${n}-title`)?.value.trim() || '';
    const text  = document.getElementById(`bt-${n}-text`)?.value.trim()  || '';
    articles.push({ title, text });
  });

  setLoading('batch-btn', true, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Run Batch');

  $('batch-results').innerHTML = '';

  try {
    const res = await fetch(`${API}/api/v1/predict/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articles })
    });

    if(!res.ok){
      const err = await res.json().catch(()=>({}));
      toast('❌ ' + (err.error || 'Batch prediction failed.'));
      return;
    }

    const d = await res.json();
    const resultsEl = $('batch-results');
    resultsEl.innerHTML = `<div style="font-size:12px;color:var(--label-tertiary);margin-bottom:8px;">${d.processed}/${d.total} articles · ${parseFloat(d.processing_time_ms).toFixed(1)} ms total</div>`;

    d.results.forEach((r, i) => {
      const isFake = r.prediction === 'Fake' || r.label === 0;
      const conf   = r.confidence ?? 0;
      const artTitle = articles[i]?.title || `Article ${i+1}`;
      const div = document.createElement('div');
      div.className = 'batch-result-item';
      div.innerHTML = `
        <div class="batch-result-info">
          <div class="batch-result-title" title="${artTitle}">#${i+1} — ${artTitle || '(no title)'}</div>
          <div class="batch-result-conf">Confidence: ${fmtPct(conf)}</div>
        </div>
        <span class="batch-badge ${isFake ? 'fake' : 'real'}">${isFake ? 'Fake' : 'Real'}</span>
      `;
      resultsEl.appendChild(div);
    });

    const fakeCount = d.results.filter(r => r.prediction === 'Fake' || r.label === 0).length;
    toast(`✅ Done — ${fakeCount} fake, ${d.results.length - fakeCount} real detected.`);

  } catch(e){
    toast('❌ Network error — is Flask running at ' + API + '?');
  } finally {
    setLoading('batch-btn', false, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Run Batch');
  }
}

/* ── METRICS ── */
async function loadMetrics(){
  const ids = ['m-acc','m-prec','m-rec','m-f1','m-cv'];
  ids.forEach(id => $(id).textContent = '—');
  try {
    const res = await fetch(`${API}/api/v1/metrics`);
    if(!res.ok) throw new Error();
    const d = await res.json();
    const fmt = v => v != null ? (v*100).toFixed(1)+'%' : '—';
    $('m-acc').textContent  = fmt(d.test_accuracy  ?? d.accuracy);
    $('m-prec').textContent = fmt(d.test_precision ?? d.precision);
    $('m-rec').textContent  = fmt(d.test_recall    ?? d.recall);
    $('m-f1').textContent   = fmt(d.test_f1        ?? d.test_f1_score ?? d.f1_score ?? d.f1);
    $('m-cv').textContent   = fmt(d.cv_mean_accuracy ?? d.cv_accuracy);

    // also update hero stats
    if(d.test_accuracy ?? d.accuracy){
      $('stat-acc').textContent = fmt(d.test_accuracy ?? d.accuracy);
      $('stat-f1').textContent  = fmt(d.test_f1 ?? d.test_f1_score ?? d.f1_score ?? d.f1);
    }
    toast('Metrics loaded from API.');
  } catch(e){
    toast('⚠️ Could not fetch metrics — using default values.');
  }
}

/* ── SWAGGER ── */
function openSwagger(){
  window.open(`${API}/apidocs`, '_blank');
}

/* ── INIT ── */
(function init(){
  checkHealth();
  // Pre-populate one batch item
  addBatchItem();
})();
