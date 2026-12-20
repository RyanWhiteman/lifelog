import { html, useState } from '../../vendor/preact-htm.js';
import * as auth from '../core/auth.js';
import { SERVER_URL } from '../config.js';
import { seedExample, seedEmpty } from '../seed.js';
import { Icon } from './common.js';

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
    if (mode === 'up' && f.password !== f.confirm) return setErr("The two passwords don't match");
    auth.setServerUrl(server.trim());
    setBusy(true);
    try {
      const s = mode === 'in' ? await auth.login(f.username, f.password) : await auth.signup(f.username, f.password, f.invite);
      onSignedIn(s);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="view" style="max-width:420px;margin:0 auto;padding-top:calc(var(--safe-top) + 48px)">
    <div class="stack" style="align-items:center;gap:10px;margin-bottom:8px">
      <img src="icons/icon-192.png" alt="" width="72" height="72" style="border-radius:18px" />
      <h1 style="font-size:28px;font-weight:800">LifeLog</h1>
      <p class="muted small">${mode === 'in' ? 'Sign in to your account' : 'Create your account'}</p>
    </div>
    <div class="seg" style="grid-template-columns:1fr 1fr">
      <button class=${mode === 'in' ? 'on' : ''} onClick=${() => { setMode('in'); setErr(''); }}>Sign in</button>
      <button class=${mode === 'up' ? 'on' : ''} onClick=${() => { setMode('up'); setErr(''); }}>Create account</button>
    </div>
    <form class="card" onSubmit=${submit}>
      <label class="field"><span>Username</span><input class="input" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value=${f.username} onInput=${set('username')} required /></label>
      <label class="field"><span>Password</span><input class="input" type="password" autocomplete=${mode === 'in' ? 'current-password' : 'new-password'} value=${f.password} onInput=${set('password')} required minlength="6" /></label>
      ${mode === 'up' && html`
        <label class="field"><span>Password again</span><input class="input" type="password" autocomplete="new-password" value=${f.confirm} onInput=${set('confirm')} required /></label>
        <label class="field"><span>Invite code</span><input class="input" autocapitalize="none" autocorrect="off" value=${f.invite} onInput=${set('invite')} required /></label>
        <p class="small muted">Ask the owner for the invite code. Usernames are 3–30 letters or numbers; passwords need at least 6 characters.</p>`}
      ${err && html`<p class="small" style="color:#FCA5A5" role="alert">${err}</p>`}
      <button class="btn block" type="submit" disabled=${busy}>${busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
    </form>
    <button class="btn ghost sm" style="border:0;color:var(--faint);align-self:center" onClick=${() => setAdv(!adv)}>${adv ? 'Hide' : 'Server settings'}</button>
    ${adv && html`<label class="field"><span>Server URL (Apps Script web app)</span><input class="input" value=${server} onInput=${(e) => setServer(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" /></label>`}
  </div>`;
}

export function WelcomeView({ username, onDone }) {
  const [busy, setBusy] = useState(false);
  async function pick(example) {
    setBusy(true);
    if (example) await seedExample();
    else await seedEmpty();
    onDone();
  }
  return html`<div class="view" style="max-width:420px;margin:0 auto;padding-top:calc(var(--safe-top) + 48px)">
    <div class="stack" style="gap:6px">
      <h1 style="font-size:28px;font-weight:800">Welcome, ${username}</h1>
      <p class="muted">How do you want to start? You can change everything later in the Edit tab.</p>
    </div>
    <button class="nav-row" disabled=${busy} onClick=${() => pick(true)} style="padding:18px">
      <span class="ico-tile" style="background:rgba(52,211,153,0.18);width:44px;height:44px"><${Icon} name="workout" size=${22} stroke="#34D399" /></span>
      <span class="grow"><span class="t" style="display:block">Example setup</span><span class="small muted">Push / pull / legs, climbing and finger training, runs, and habits (water, teeth, protein…)</span></span>
    </button>
    <button class="nav-row" disabled=${busy} onClick=${() => pick(false)} style="padding:18px">
      <span class="ico-tile" style="background:rgba(161,161,170,0.18);width:44px;height:44px"><${Icon} name="plus" size=${22} stroke="#E4E4E7" /></span>
      <span class="grow"><span class="t" style="display:block">Start empty</span><span class="small muted">Add your own habits, exercises and weekly schedule</span></span>
    </button>
  </div>`;
}
