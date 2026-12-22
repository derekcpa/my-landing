/* US_TAX: service worker registration, "add to home screen" guide, update and offline notices */
(() => {
  const base = new URL('./', document.currentScript.src);
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mobile = ios || /Android/i.test(ua);
  const inApp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua);
  const installed = navigator.standalone === true || ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode: ${m})`).matches);
  const KEY = 'ustax_install_seen';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return '1'; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const ko = () => document.documentElement.lang === 'ko' || /^ko/i.test(navigator.language || '');
  const t = (k, e) => ko() ? k : e;
  let prompt = null, card = null, note = null;

  const css = document.createElement('style');
  css.textContent = `
.pwa-card,.pwa-note{position:fixed;z-index:90;left:calc(12px + env(safe-area-inset-left,0px));right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(var(--bar,0px) + env(safe-area-inset-bottom,0px) + 12px);max-width:440px;margin-inline:auto;box-sizing:border-box;color:#0f172a;font-size:14px;line-height:1.5;word-break:keep-all}
.pwa-card{background:#fff;border:1px solid #dbe2ea;border-radius:18px;box-shadow:0 14px 40px rgba(15,23,42,.24);padding:14px;display:grid;grid-template-columns:48px minmax(0,1fr) 40px;gap:4px 12px;align-items:center;animation:pwa-in .32s ease-out}
.pwa-card img{width:48px;height:48px;display:block}
.pwa-card b{display:block;font-size:15.5px}
.pwa-card p{margin:0;color:#475569;font-size:13.5px}
.pwa-card ol{grid-column:1/-1;margin:8px 0 0;padding:0;list-style:none;counter-reset:s;display:grid;gap:8px}
.pwa-card li{counter-increment:s;display:flex;gap:10px;align-items:center}
.pwa-card li::before{content:counter(s);flex:none;width:24px;height:24px;border-radius:50%;background:#e0e9ff;color:#16307a;font-weight:800;display:grid;place-items:center;font-size:13px}
.pwa-card svg{width:20px;height:20px;vertical-align:-4px;margin-inline:2px}
.pwa-card .x{align-self:start;width:40px;height:40px;margin:-6px -6px 0 0;border:0;background:none;color:#64748b;font-size:22px;line-height:1;cursor:pointer}
.pwa-go{grid-column:1/-1;margin-top:10px;min-height:46px;border:0;border-radius:12px;background:#1d4ed8;color:#fff;font:inherit;font-weight:800;font-size:15px;cursor:pointer}
.pwa-note{background:#0f172a;color:#fff;border-radius:14px;padding:10px 10px 10px 16px;min-height:52px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 10px 30px rgba(15,23,42,.3)}
.pwa-note button{min-height:40px;padding:0 14px;border:0;border-radius:10px;background:#fff;color:#0f172a;font:inherit;font-weight:800;cursor:pointer;white-space:nowrap}
.pwa-inst{min-height:40px;padding:0 14px;border:1px solid rgba(255,255,255,.45);border-radius:10px;background:none;color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
@keyframes pwa-in{from{transform:translateY(16px);opacity:0}}
@media (prefers-reduced-motion:reduce){.pwa-card{animation:none}}`;
  document.head.append(css);

  const share = '<svg viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';

  function close() { if (card) { card.remove(); card = null; } }
  function show() {
    close(); ls.set(KEY, '1');
    let body;
    if (inApp) body = `<ol><li><span>${t('앱 안의 메뉴에서 <b style="display:inline">다른 브라우저로 열기</b>를 누르세요', 'Open the menu and choose <b style="display:inline">Open in browser</b>')}</span></li><li><span>${ios ? 'Safari' : 'Chrome'}${t('에서 홈 화면에 추가할 수 있어요', ' lets you add it to your home screen')}</span></li></ol>`;
    else if (prompt) body = `<button type="button" class="pwa-go">${t('홈 화면에 추가', 'Add to home screen')}</button>`;
    else if (ios) body = `<ol><li><span>${t('브라우저의 공유 버튼', 'Tap the Share button')} ${share} ${t('을 누르세요 (안 보이면 ⋯ 메뉴 안에 있어요)', '(it may be inside the ⋯ menu)')}</span></li><li><span>${t('<b style="display:inline">홈 화면에 추가</b>', 'Choose <b style="display:inline">Add to Home Screen</b>')} ${plus} ${t('를 고르세요', '')}</span></li></ol>`;
    else body = `<ol><li><span>${t('브라우저 메뉴 ⋮ 를 여세요', 'Open the browser menu ⋮')}</span></li><li><span>${t('<b style="display:inline">홈 화면에 추가</b> 또는 <b style="display:inline">앱 설치</b>를 고르세요', 'Choose <b style="display:inline">Add to Home screen</b> or <b style="display:inline">Install app</b>')}</span></li></ol>`;
    card = document.createElement('div'); card.className = 'pwa-card'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', t('홈 화면에 추가 안내', 'Add to home screen'));
    card.innerHTML = `<img src="${new URL('icons/icon.svg', base)}" alt=""><div><b>${t('US_TAX를 앱처럼 쓰기', 'Use US_TAX like an app')}</b><p>${t('전체 화면으로 열리고 오프라인에서도 볼 수 있어요', 'Opens full screen and works offline')}</p></div><button type="button" class="x" aria-label="${t('닫기', 'Close')}">×</button>${body}`;
    card.addEventListener('click', async e => {
      e.stopPropagation();
      if (e.target.closest('.x')) return close();
      if (e.target.closest('.pwa-go') && prompt) { const p = prompt; prompt = null; p.prompt(); await p.userChoice; close(); }
    });
    document.body.append(card);
  }
  function notice(text, btn, fn, ms) {
    if (note) note.remove();
    const n = note = document.createElement('div'); n.className = 'pwa-note'; n.setAttribute('role', 'status');
    const s = document.createElement('span'); s.textContent = text; n.append(s);
    if (btn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = btn; b.onclick = e => { e.stopPropagation(); fn(); }; n.append(b); }
    document.body.append(n); if (ms) setTimeout(() => n.remove(), ms);
  }

  if (mobile && !installed) {
    const bar = document.querySelector('[data-install-slot]');
    let btn;
    if (bar) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pwa-inst'; btn.textContent = t('앱으로 추가', 'Get the app'); btn.onclick = e => { e.stopPropagation(); card ? close() : show(); }; bar.append(btn); }
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (card) show(); });
    addEventListener('appinstalled', () => { close(); if (btn) btn.remove(); });
    if (!ls.get(KEY)) addEventListener('load', () => setTimeout(() => { if (!card && !ls.get(KEY)) show(); }, 2500));
  }

  addEventListener('offline', () => notice(t('오프라인이에요. 저장된 내용을 보여드려요.', 'You are offline. Showing the saved copy.'), '', null, 4000));

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'updated') notice(t('새 버전이 있어요', 'A new version is ready'), t('새로고침', 'Refresh'), () => location.reload());
    });
    navigator.serviceWorker.startMessages();
    const reg = () => navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname }).catch(() => {});
    document.readyState === 'complete' ? reg() : addEventListener('load', reg);
  }
})();
