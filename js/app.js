import { html, render, useState, useEffect } from '../vendor/preact-htm.js';
import * as store from './core/store.js';
import * as sync from './core/sync.js';
import * as auth from './core/auth.js';
import * as day from './core/day.js';
import { needsSetup } from './seed.js';
import { Icon, Toaster } from './ui/common.js';
import { TodayView } from './ui/today.js';
import { WorkoutView, RestBar } from './ui/workout.js';
import { StatsView } from './ui/stats.js';
import { EditView } from './ui/edit.js';
import { LoginView, WelcomeView } from './ui/login.js';

const TABS = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'workout', label: 'Workout', icon: 'workout' },
  { id: 'stats', label: 'Stats', icon: 'stats' },
  { id: 'edit', label: 'Edit', icon: 'pen' },
];

function Main({ onSignOut }) {
  const [, setVersion] = useState(0);
  const [tab, setTab] = useState(sessionStorage.getItem('lifelog.tab') || 'today');
  const [date, setDate] = useState(day.today());
  const [syncState, setSyncState] = useState(sync.state);

  useEffect(() => store.subscribe(() => setVersion((v) => v + 1)), []);
  useEffect(() => sync.onStatus(setSyncState), []);
  useEffect(() => {
    // Roll over to the new day at 3 am if you were looking at "today".
    let shown = day.today();
    const check = () => {
      const t = day.today();
      if (t !== shown) {
        setDate((d) => (d === shown ? t : d));
        shown = t;
      }
    };
    const iv = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const pick = (id) => {
    setTab(id);
    sessionStorage.setItem('lifelog.tab', id);
    window.scrollTo(0, 0);
  };

  return html`<div class="app">
    ${tab === 'today' && html`<${TodayView} date=${date} setDate=${setDate} syncState=${syncState} />`}
    ${tab === 'workout' && html`<${WorkoutView} date=${date} setDate=${setDate} />`}
    ${tab === 'stats' && html`<${StatsView} />`}
    ${tab === 'edit' && html`<${EditView} syncState=${syncState} onSignOut=${onSignOut} />`}
    <${RestBar} />
    <nav class="tabbar" aria-label="Tabs">
      ${TABS.map((t) => html`<button class=${tab === t.id ? 'on' : ''} aria-current=${tab === t.id ? 'page' : null} onClick=${() => pick(t.id)}><${Icon} name=${t.icon} size=${22} />${t.label}</button>`)}
    </nav>
  </div>`;
}

function UpdateBanner() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const on = () => setReady(true);
    window.addEventListener('app-update', on);
    return () => window.removeEventListener('app-update', on);
  }, []);
  if (!ready) return null;
  return html`<button class="banner" style="position:fixed;top:calc(var(--safe-top) + 8px);left:50%;transform:translateX(-50%);width:calc(min(520px,100vw) - 32px);z-index:90;border:0;text-align:left;cursor:pointer" onClick=${() => location.reload()}>
    <${Icon} name="download" size=${18} /><span class="grow"><b>Update ready.</b> Tap to load the new version.</span>
  </button>`;
}

function Root() {
  const [phase, setPhase] = useState('loading');
  const [session, setSession] = useState(auth.current());
  const [notice, setNotice] = useState('');

  async function open(s) {
    setPhase('loading');
    await store.init(`lifelog_${s.userId}`);
    // Pull your data before deciding whether this is a brand-new account.
    if (!sync.lastPull()) await sync.syncNow();
    if (!auth.current()) return; // signed out during the pull
    sync.start();
    setPhase(needsSetup() ? 'welcome' : 'app');
  }

  useEffect(() => {
    sync.whenSignedOut(() => {
      setSession(null);
      setNotice('Your session ended (maybe the password was changed). Please sign in again.');
      setPhase('login');
    });
    if (session) open(session).catch((e) => { setNotice(e.message); setPhase('login'); });
    else setPhase('login');
    document.getElementById('boot')?.remove();
  }, []);

  async function signOut(eraseDevice) {
    if (eraseDevice) await store.destroy();
    await auth.logout();
    setSession(null);
    setNotice('');
    setPhase('login');
    window.scrollTo(0, 0);
  }

  let body;
  if (phase === 'login') body = html`<${LoginView} notice=${notice} onSignedIn=${(s) => { setSession(s); setNotice(''); open(s); }} />`;
  else if (phase === 'welcome') body = html`<${WelcomeView} username=${session?.username} onDone=${() => setPhase('app')} />`;
  else if (phase === 'app') body = html`<${Main} key=${session?.userId} onSignOut=${signOut} />`;
  else body = html`<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#71717A">Loading…</div>`;
  return html`${body}<${UpdateBanner} /><${Toaster} />`;
}

render(html`<${Root} />`, document.getElementById('root'));

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && hadController) window.dispatchEvent(new Event('app-update'));
      });
    });
    // Check for a new version whenever the app comes back to the front.
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
  }).catch(() => {});
}
