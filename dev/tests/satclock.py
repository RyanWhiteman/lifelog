# Shift the browser's clock to Saturday 2026-12-19 12:00 local (a pull day), keeping it ticking.
SAT = """(() => { const target = new Date(2026, 11, 19, 12, 0, 0).getTime(); const off = target - Date.now();
  const R = Date; class D extends R { constructor(...a) { if (!a.length) super(R.now() + off); else super(...a); } static now() { return R.now() + off; } }
  globalThis.Date = D; })();"""
