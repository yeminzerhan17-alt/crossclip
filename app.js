(() => {
  'use strict';

  const API = 'https://api.github.com';
  const KEY = 'crossclip.v1';
  const FILE = 'crossclip.json';
  const POLL_MS = 4000;

  const $ = (id) => document.getElementById(id);

  const els = {
    setup: $('setup'), board: $('board'), settings: $('settings'),
    inToken: $('inToken'), inDevice: $('inDevice'), inGist: $('inGist'), btnConnect: $('btnConnect'),
    deviceBadge: $('deviceBadge'),
    clipText: $('clipText'), clipMeta: $('clipMeta'),
    btnCopy: $('btnCopy'), btnSend: $('btnSend'), btnRefresh: $('btnRefresh'), btnSettings: $('btnSettings'),
    syncState: $('syncState'),
    outGist: $('outGist'), outDevice: $('outDevice'), outGistLink: $('outGistLink'),
    btnCopyCode: $('btnCopyCode'), btnCopyLink: $('btnCopyLink'), btnForget: $('btnForget'),
    toast: $('toast'),
  };

  let cfg = load();
  let lastClip = null;
  let timer = null;
  let busy = false;
  let toastTimer = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  }

  function store() {
    localStorage.setItem(KEY, JSON.stringify(cfg));
  }

  function defaultDevice() {
    const ua = navigator.userAgent || '';
    if (/android|iphone|ipad|ipod/i.test(ua)) return 'Phone';
    return 'Laptop';
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
  }

  async function gh(method, path, body) {
    const res = await fetch(API + path, {
      method,
      headers: {
        'Authorization': 'Bearer ' + cfg.token,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = res.status + ' ' + res.statusText;
      try {
        const j = await res.json();
        if (j && j.message) msg = res.status + ': ' + j.message;
      } catch {}
      throw new Error(msg);
    }
    return res.status === 204 ? null : res.json();
  }

  function fileBody(clip) {
    return { files: { [FILE]: { content: JSON.stringify(clip) } } };
  }

  function unpack(raw) {
    try {
      const c = JSON.parse(raw);
      if (c && typeof c.text === 'string') return c;
    } catch {}
    return null;
  }

  async function readGist() {
    const g = await gh('GET', '/gists/' + cfg.gistId);
    const f = g && g.files && g.files[FILE];
    if (!f) throw new Error('404: sync code has no clipboard file');
    if (f.truncated && f.raw_url) {
      const r = await fetch(f.raw_url, { headers: { 'Authorization': 'Bearer ' + cfg.token } });
      return r.text();
    }
    return f.content;
  }

  async function writeGist(clip) {
    await gh('PATCH', '/gists/' + cfg.gistId, fileBody(clip));
  }

  async function findOrCreateGist() {
    const list = await gh('GET', '/gists?per_page=100');
    const found = Array.isArray(list) && list.find(
      (g) => g.files && g.files[FILE] && /crossclip/i.test(g.description || '')
    );
    if (found) return found.id;
    const empty = { text: '', time: '1970-01-01T00:00:00.000Z', device: '' };
    const g = await gh('POST', '/gists', {
      description: 'CrossClip clipboard sync',
      public: false,
      ...fileBody(empty),
    });
    return g.id;
  }

  function syncLink() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('gist', cfg.gistId);
    return u.toString();
  }

  function timeAgo(iso) {
    const t = Date.parse(iso);
    if (!t) return '';
    const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 45) return 'ഇപ്പോൾ';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' മിനിറ്റ് മുൻപ്';
    const h = Math.floor(m / 60);
    if (h < 24) return h + ' മണിക്കൂർ മുൻപ്';
    return Math.floor(h / 24) + ' ദിവസം മുൻപ്';
  }

  function renderClip() {
    const has = !!(lastClip && lastClip.text);
    els.clipText.textContent = has ? lastClip.text : 'ഇതുവരെ ഒന്നുമില്ല';
    els.clipText.classList.toggle('empty', !has);
    els.btnCopy.disabled = !has;
    els.clipMeta.textContent = has
      ? (lastClip.device || 'അജ്ഞാതം') + ' · ' + timeAgo(lastClip.time)
      : '';
  }

  function setSync(text, isError) {
    els.syncState.textContent = text;
    els.syncState.classList.toggle('err', !!isError);
  }

  async function pull() {
    const clip = unpack(await readGist());
    const prevTime = lastClip ? lastClip.time : null;
    if (clip) {
      lastClip = clip;
      if (prevTime !== null && clip.text && clip.time && clip.time > prevTime) {
        toast('പുതിയ ക്ലിപ്പ് വന്നു');
      }
    }
    renderClip();
    setSync('സിങ്ക് ആയി ✓');
  }

  async function send() {
    if (busy) return;
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      toast('ബ്രൗസർ ക്ലിപ്പ്ബോർഡ് വായിക്കാൻ അനുവാദം ചോദിക്കും. വീണ്ടും ടാപ്പ് ചെയ്യുക.');
      return;
    }
    if (!text) {
      toast('ക്ലിപ്പ്ബോർഡ് ശൂന്യമാണ്');
      return;
    }
    busy = true;
    els.btnSend.disabled = true;
    try {
      const clip = { text, time: new Date().toISOString(), device: cfg.device };
      await writeGist(clip);
      lastClip = clip;
      renderClip();
      setSync('സിങ്ക് ആയി ✓');
      toast('അയച്ചു ✓');
    } catch (e) {
      setSync('എറർ: ' + e.message, true);
      toast('അയക്കാൻ പറ്റിയില്ല: ' + e.message);
    } finally {
      busy = false;
      els.btnSend.disabled = false;
    }
  }

  async function copyLatest() {
    if (!lastClip || !lastClip.text) return;
    try {
      await navigator.clipboard.writeText(lastClip.text);
      toast('കോപ്പിയായി ✓ ഇനി പേസ്റ്റ് ചെയ്യാം');
    } catch {
      toast('കോപ്പി ചെയ്യാൻ പറ്റിയില്ല. ബ്രൗസർ അനുവാദം വേണം.');
    }
  }

  function showSetup() {
    els.setup.classList.remove('hidden');
    els.board.classList.add('hidden');
    els.settings.classList.add('hidden');
    els.deviceBadge.textContent = '';
    els.inDevice.placeholder = defaultDevice();
    const q = new URL(location.href).searchParams.get('gist');
    if (q && !els.inGist.value) els.inGist.value = q;
  }

  function showBoard() {
    els.setup.classList.add('hidden');
    els.board.classList.remove('hidden');
    els.deviceBadge.textContent = cfg.device;
    els.outGist.textContent = cfg.gistId;
    els.outDevice.textContent = cfg.device;
    els.outGistLink.href = 'https://gist.github.com/' + cfg.gistId;
    renderClip();
  }

  async function connect() {
    const token = els.inToken.value.trim();
    const device = els.inDevice.value.trim() || defaultDevice();
    let gistId = els.inGist.value.trim();
    const m = gistId.match(/gist\.github\.com\/[^/]+\/([a-f0-9]+)/i);
    if (m) gistId = m[1];
    if (!token) {
      toast('GitHub ടോക്കൺ നൽകുക');
      return;
    }

    els.btnConnect.disabled = true;
    setSync('കണക്ട് ചെയ്യുന്നു…');
    try {
      cfg = { token, device, gistId: gistId || null };
      if (!cfg.gistId) cfg.gistId = await findOrCreateGist();
      const clip = unpack(await readGist());
      if (clip) lastClip = clip;
      store();
      start();
      showBoard();
      setSync('സിങ്ക് ആയി ✓');
      toast('കണക്ട് ആയി ✓');
    } catch (e) {
      const msg = String(e.message || e);
      let hint = msg;
      if (/401|Bad credentials/i.test(msg)) hint = 'ടോക്കൺ തെറ്റാണ്';
      else if (/403/i.test(msg)) hint = 'ടോക്കണിന് gist അനുവാദം ഇല്ല';
      else if (/404/i.test(msg)) hint = 'സിങ്ക് കോഡ് തെറ്റാണ്';
      else if (/Failed to fetch|NetworkError/i.test(msg)) hint = 'ഇന്റർനെറ്റ് കണക്ഷൻ നോക്കുക';
      toast('കണക്ട് ആയില്ല: ' + hint);
      cfg = load();
    } finally {
      els.btnConnect.disabled = false;
    }
  }

  function start() {
    stop();
    timer = setInterval(() => {
      if (document.visibilityState === 'visible' && cfg && cfg.gistId && !busy) {
        pull().catch((e) => setSync('ഓഫ്ലൈൻ — ' + e.message, true));
      }
    }, POLL_MS);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function forget() {
    stop();
    localStorage.removeItem(KEY);
    cfg = null;
    lastClip = null;
    els.inToken.value = '';
    els.inGist.value = '';
    showSetup();
    toast('ഡിസ്കണക്ട് ആയി');
  }

  els.btnConnect.addEventListener('click', connect);
  els.btnSend.addEventListener('click', send);
  els.btnCopy.addEventListener('click', copyLatest);
  els.btnRefresh.addEventListener('click', () => {
    if (!cfg) return;
    setSync('റിഫ്രെഷ് ചെയ്യുന്നു…');
    pull().catch((e) => setSync('എറർ: ' + e.message, true));
  });
  els.btnSettings.addEventListener('click', () => {
    els.settings.classList.toggle('hidden');
  });
  els.btnCopyCode.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(cfg.gistId);
      toast('സിങ്ക് കോഡ് കോപ്പിയായി');
    } catch {
      toast('കോപ്പി ചെയ്യാൻ പറ്റിയില്ല');
    }
  });
  els.btnCopyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(syncLink());
      toast('സിങ്ക് ലിങ്ക് കോപ്പിയായി');
    } catch {
      toast('കോപ്പി ചെയ്യാൻ പറ്റിയില്ല');
    }
  });
  els.btnForget.addEventListener('click', forget);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cfg && cfg.gistId && !busy) {
      pull().catch(() => {});
    }
  });

  if (cfg && cfg.token && cfg.gistId) {
    showBoard();
    start();
    pull().catch((e) => setSync('ഓഫ്ലൈൻ — ' + e.message, true));
  } else {
    showSetup();
  }
})();
