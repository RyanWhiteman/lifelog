import { html, useState } from '../../vendor/preact-htm.js';
import * as auth from '../core/auth.js';
import { SERVER_URL } from '../config.js';
import { seedExample, seedEmpty, canUseOwnerRoutine } from '../seed.js';
import { Icon, Segmented, haptic } from './common.js';

export function LoginView({ onSignedIn, notice }) {
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ username: '', password: '', confirm: '', invite: '' });
  const [err, setErr] = useState(notice || '');
  const [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(!SERVER_URL);
  const [server, setServer] = useState(auth.serverUrl());
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (mode === 'up' && f.password !== f.confirm) {
      haptic('warn');
      return setErr("The two passwords don't match");
    }
    auth.setServerUrl(server.trim());
    setBusy(true);
    try {
      const s = mode === 'in' ? await auth.login(f.username, f.password) : await auth.signup(f.username, f.password, f.invite);
      haptic('success');
      onSignedIn(s);
    } catch (e2) {
      haptic('warn');
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="view anim-fade" style="max-width:420px;margin:0 auto;padding-top:calc(var(--safe-top) + 56px)">
    <div class="stack" style="align-items:center;gap:10px;margin-bottom:8px">
      <img src="icons/icon-192.png" alt="" width="84" height="84" style="border-radius:20px;box-shadow:0 12px 30px color-mix(in srgb, var(--green) 18%, transparent);animation:pop .6s var(--spring)" />
      <h1 style="font-size:34px;font-weight:700">LifeLog</h1>
      <p class="muted small">${mode === 'in' ? 'Sign in to your account' : 'Create your account'}</p>
    </div>
    <${Segmented} options=${[{ value: 'in', label: 'Sign in' }, { value: 'up', label: 'Create account' }]} value=${mode} onChange=${(m) => { setMode(m); setErr(''); }} label="Sign in or create account" />
    <form class="card" onSubmit=${submit}>
      <label class="field"><span>Username</span><input class="input" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value=${f.username} onInput=${set('username')} required /></label>
      <label class="field"><span>Password</span><input class="input" type="password" autocomplete=${mode === 'in' ? 'current-password' : 'new-password'} value=${f.password} onInput=${set('password')} required minlength="6" /></label>
      ${mode === 'up' && html`
        <label class="field"><span>Password again</span><input class="input" type="password" autocomplete="new-password" value=${f.confirm} onInput=${set('confirm')} required /></label>
        <label class="field"><span>Invite code</span><input class="input" autocapitalize="none" autocorrect="off" value=${f.invite} onInput=${set('invite')} required /></label>
        <p class="small muted">Ask the owner for the invite code. Usernames are 3–30 letters or numbers; passwords need at least 6 characters.</p>`}
      ${err && html`<p class="small anim-fade" style="color:var(--red-text)" role="alert">${err}</p>`}
      <button class="btn block" type="submit" disabled=${busy}>${busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
    </form>
    <button class="btn sm" style="background:transparent;color:var(--faint);align-self:center" onClick=${() => setAdv(!adv)}>${adv ? 'Hide' : 'Server settings'}</button>
    ${adv && html`<label class="field"><span>Server URL (Apps Script web app)</span><input class="input" value=${server} onInput=${(e) => setServer(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" /></label>`}
  </div>`;
}

export function WelcomeView({ username, onDone }) {
  const [busy, setBusy] = useState(false);
  const owner = canUseOwnerRoutine();
  async function pick(example) {
    setBusy(true);
    if (example && owner) await seedExample();
    else await seedEmpty();
    onDone();
  }
  return html`<div class="view anim-fade" style="max-width:420px;margin:0 auto;padding-top:calc(var(--safe-top) + 56px)">
    <div class="stack" style="gap:6px">
      <h1 style="font-size:34px;font-weight:700">Welcome, ${username}</h1>
      <p class="muted">${owner ? 'How do you want to start? You can change everything later in the Edit tab.' : 'Your account starts empty. Add your habits, exercises and weekly schedule in the Edit tab.'}</p>
    </div>
    ${owner && html`<button class="nav-row" disabled=${busy} onClick=${() => { haptic('success'); pick(true); }} style="padding:18px">
      <span class="ico-tile lg" style="background:#30D158"><${Icon} name="workout" size=${22} stroke="#04150A" /></span>
      <span class="grow"><span class="t" style="display:block">My routine</span><span class="small muted">Your push / pull / legs plan, climbing and finger training, runs, and habits</span></span>
    </button>`}
    <button class="nav-row" disabled=${busy} onClick=${() => { haptic('success'); pick(false); }} style="padding:18px">
      <span class="ico-tile lg" style="background:var(--card3)"><${Icon} name="plus" size=${22} stroke="var(--text)" /></span>
      <span class="grow"><span class="t" style="display:block">${owner ? 'Start empty' : 'Get started'}</span><span class="small muted">Add your own habits, exercises and weekly schedule</span></span>
    </button>
  </div>`;
}
