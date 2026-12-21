SUN = """(() => { const target = new Date(2026, 11, 20, 12, 0, 0).getTime(); const off = target - Date.now();
  const R = Date; class D extends R { constructor(...a) { if (!a.length) super(R.now() + off); else super(...a); } static now() { return R.now() + off; } }
  globalThis.Date = D; })();"""
