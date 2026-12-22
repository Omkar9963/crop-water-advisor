// FAO-56 dual crop coefficient daily balance. JavaScript port of engine/balance.py.
// Topsoil balance (De) gives Ke; root-zone balance (Dr) gives Ks and the advice.
window.Engine = (() => {
  const SOILS = {
    map:    { label: 'Not sure', fcT: .32, wpT: .219, fcR: .3254, wpR: .2380, rew: 9,   cn: 75, color: '#8a5a35' },
    black:  { label: 'Black soil',    fcT: .36, wpT: .22,  fcR: .36,   wpR: .22,   rew: 10,  cn: 89, tew: 25.5, color: '#4a3a33' },
    shallow:{ label: 'Black soil, shallow', fcT: .36, wpT: .22, fcR: .36, wpR: .22, rew: 10, cn: 89, tew: 25.5, zr: .5, color: '#5a463c' },
    red:    { label: 'Red loam',      fcT: .25, wpT: .12,  fcR: .25,   wpR: .12,   rew: 9,   cn: 85, tew: 19,   color: '#a84f2c' },
    sandy:  { label: 'Red sandy',     fcT: .23, wpT: .11,  fcR: .23,   wpR: .11,   rew: 8,   cn: 78, tew: 17.5, color: '#c27a48' }
  };
  const soilOf = s => typeof s === 'string' ? SOILS[s] : s;
  const P = .50, ZE = .10, HMAX = 2;
  // stage-wise Ky for maize; day limits are FAO-56 stage lengths used by the project
  const STAGES = [
    { name: 'Growing',       from: 0,  to: 55,  ky: .40 },
    { name: 'Flowering',     from: 55, to: 75,  ky: 1.30 },
    { name: 'Grain filling', from: 75, to: 95,  ky: .50 },
    { name: 'Ripening',      from: 95, to: 136, ky: .20 }
  ];
  const runoff = (p, cn) => { const s = 25400 / cn - 254, ia = .2 * s; return p > ia ? (p - ia) * (p - ia) / (p + .8 * s) : 0; };

  // one day: state in, irrigation (net mm) in, state and fluxes out
  function step(S, i, st, irr, o) {
    const soil = soilOf(o.soil), fw = o.fw || 1, eto = S.eto[i], kcb = S.kcb[i];
    const fc = Math.min(.99, S.fc[i]), taw = 1000 * (soil.fcR - soil.wpR) * S.zr[i], raw = P * taw;
    const tew = soil.tew || 1000 * (soil.fcT - .5 * soil.wpT) * ZE, rew = soil.rew;
    const h = HMAX * S.fc[i] / S.fcMax;
    const kcx = Math.max(1.2 + (.04 * (S.u[i] - 2) - .004 * (S.rh[i] - 45)) * Math.pow(h / 3, .3), kcb + .05);
    const few = Math.max(.01, Math.min(1 - fc, fw)), ro = runoff(S.p[i], soil.cn);
    let des = st.de - ((S.p[i] >= .2 * eto ? S.p[i] - ro : 0) + irr / fw);
    des = Math.max(0, des);
    const kr = des <= rew ? 1 : Math.max(0, (tew - des) / (tew - rew));
    let ke = Math.min(kr * (kcx - kcb), few * kcx) * (1 - .5 * o.mulch), e = ke * eto;
    const de = Math.min(tew, des + e / few);
    const drs = Math.max(0, st.dr - irr);
    const ks = drs <= raw ? 1 : Math.max(0, (taw - drs) / ((1 - P) * taw));
    let eta = (ks * kcb + ke) * eto, dr = drs - (S.p[i] - ro) + eta;
    if (dr > taw) { const cut = Math.min(dr - taw, e); e -= cut; eta -= cut; ke = e / eto; dr = Math.min(taw, dr - cut); }
    return { de, dr: Math.max(0, dr), dp: Math.max(0, -dr), taw, raw, ks, ke, kcb, eto, e, eta, need: eta + (1 - ks) * kcb * eto, irr, p: S.p[i], ro };
  }

  // whole season. auto(i): is the crop watered back to full when advice says so that day?
  // o.a0 = how full the soil below the young roots was at sowing (1 = full, as in balance.py).
  // The dry part of that deeper soil joins the root-zone deficit as the roots reach it.
  function season(S, o) {
    S.fcMax = S.fcMax || Math.max(...S.fc);
    const q = soilOf(o.soil), w = 1000 * (q.fcR - q.wpR), zm = Math.max(...S.zr); let st = { de: 0, dr: 0 }, last = -1e6, deep = (1 - (o.a0 ?? 1)) * w * (zm - S.zr[0]); const out = [];
    for (let i = 0; i < S.n; i++) {
      if (i && zm > S.zr[i - 1]) { const add = deep * (S.zr[i] - S.zr[i - 1]) / (zm - S.zr[i - 1]); st.dr += add; deep -= add; }
      const taw = w * S.zr[i], am = Math.min(st.dr, taw), g = o.log && o.log[i];
      let irr = g != null ? (g === 'full' ? am : Math.min(g, am)) : 0;
      if (g == null && o.auto(i) && am >= P * taw && i - last >= (o.interval || 0)) irr = am;
      if (irr > 0) last = i;
      const r = step(S, i, { de: st.de, dr: am }, irr, o);
      r.am = am; r.avail = 100 * (1 - am / taw); r.after = 100 * (1 - (am - irr) / taw);
      if (g > am) deep = Math.max(0, deep - (g - am)); deep = Math.max(0, deep - r.dp);
      out.push(r); st = { de: r.de, dr: r.dr };
    }
    return out;
  }

  // FAO-33 by stage. A stage only partly covered by the record counts by the share of its days.
  function yieldLoss(rows, upTo) {
    let y = 1;
    for (const s of STAGES) {
      let a = 0, n = 0;
      for (let i = s.from; i < Math.min(s.to, rows.length, upTo ?? 1e9); i++) { a += rows[i].eta; n += rows[i].need; }
      const seen = Math.min(s.to, rows.length, upTo ?? 1e9) - s.from; if (n) y *= Math.max(0, 1 - s.ky * (1 - a / n) * Math.min(1, seen / (Math.min(s.to, 126) - s.from)));
    }
    return 100 * (1 - y);
  }
  const hours = (mm, area, flow, eff) => mm * area / (eff * flow * 3600);
  const netmm = (h, area, flow, eff) => h * flow * 3600 * eff / area;
  return { SOILS, soilOf, STAGES, P, season, yieldLoss, hours, netmm };
})();
