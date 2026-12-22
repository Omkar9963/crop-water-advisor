// Live data for one field, straight from free public services. No key and no server.
//   Satellite: Sentinel-2 L2A, Microsoft Planetary Computer. Weather: Open-Meteo.
//   Soil: ISRIC SoilGrids. Photo map: Esri World Imagery. Place search: OpenStreetMap Nominatim.
// The rules follow engine/ndvi.py, engine/kc.py, engine/openmeteo.py and engine/field.py.
window.Live = (() => {
  const PC = 'https://planetarycomputer.microsoft.com/api', DAY = 864e5, FORECAST = 15;
  const iso = t => new Date(t).toISOString().slice(0, 10), num = s => Date.parse(s + 'T00:00Z'), today = () => iso(Date.now() + 5.5 * 36e5), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const add = (s, d) => iso(num(s) + d * DAY), between = (a, b) => Math.round((num(b) - num(a)) / DAY);

  /* fetch with a phone-side copy: fresh copies are reused, old ones are the fallback without signal */
  async function get(url, hours, opt, key = url) {
    let c = null; try { c = await caches.open('cwa-data'); } catch { } const k = 'https://cache.local/?' + encodeURIComponent(key), old = c && await c.match(k);
    if (old && Date.now() - +old.headers.get('x-t') < hours * 36e5) return old;
    try {
      let r; for (let i = 0; i < 3; i++) { r = await fetch(url, { ...opt, signal: AbortSignal.timeout(45000) }); if (r.status !== 429 && r.status < 500) break; await new Promise(q => setTimeout(q, 900 * (i + 1))); }
      if (!r.ok) throw Error(`${new URL(url).host} answered ${r.status}`);
      const b = await r.blob(), h = { 'content-type': b.type, 'x-t': String(Date.now()) }; if (c) c.put(k, new Response(b, { headers: h })).catch(() => { }); return new Response(b, { headers: h });
    } catch (e) { if (old) return old; throw e; }
  }

  /* 10 m grid around the field; x and y are in cells from the north-west corner */
  function grid(ring) {
    const X = ring.map(p => p[0]), Y = ring.map(p => p[1]), lon = (Math.min(...X) + Math.max(...X)) / 2, lat = (Math.min(...Y) + Math.max(...Y)) / 2, kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110600;
    const w = clamp(Math.ceil((Math.max(...X) - Math.min(...X)) * kx / 10) + 6, 16, 120), h = clamp(Math.ceil((Math.max(...Y) - Math.min(...Y)) * ky / 10) + 6, 16, 120), x0 = lon - w * 5 / kx, y1 = lat + h * 5 / ky;
    return { w, h, lon, lat, kx, ky, bbox: [x0, y1 - h * 10 / ky, x0 + w * 10 / kx, y1].map(v => +v.toFixed(6)), px: ring.map(p => [(p[0] - x0) * kx / 10, (y1 - p[1]) * ky / 10]) };
  }
  const area = q => Math.abs(q.reduce((a, p, i) => { const z = q[(i + 1) % q.length]; return a + p[0] * z[1] - z[0] * p[1]; }, 0)) / 2;
  const inside = (x, y, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  const edge = (x, y, q) => Math.min(...q.map((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));
  const ringArea = ring => { const g = grid(ring); return area(g.px) * 100; };

  /* satellite */
  async function pixels(url, w, h) { const b = await (await get(url, 1e6)).blob(), im = await createImageBitmap(b), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h).data; }
  const item = (g, id, w, h, q) => `${PC}/data/v1/item/bbox/${g.bbox.join()}/${w}x${h}.png?collection=sentinel-2-l2a&item=${id}&${q}`;
  async function scenes(g, from, to) {
    const body = JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: g.bbox, datetime: `${from}T00:00:00Z/${to}T23:59:59Z`, query: { 'eo:cloud_cover': { lt: 92 } }, limit: 250, fields: { include: ['id', 'properties.datetime'], exclude: ['assets', 'links', 'geometry'] } });
    const j = await (await get(PC + '/stac/v1/search', 3, { method: 'POST', headers: { 'content-type': 'application/json' }, body }, 'stac' + body)).json(), tiles = {}, by = {};
    const L = j.features.map(f => ({ id: f.id, d: f.properties.datetime.slice(0, 10), tile: f.id.split('_')[4] })); L.forEach(x => tiles[x.tile] = (tiles[x.tile] || 0) + 1); L.forEach(x => { const o = by[x.d]; if (!o || tiles[x.tile] > tiles[o.tile] || (x.tile === o.tile && x.id > o.id) || (tiles[x.tile] === tiles[o.tile] && x.tile > o.tile)) by[x.d] = x; });
    return Object.values(by).sort((a, b) => a.d < b.d ? -1 : 1);
  }
  const NQ = `expression=${encodeURIComponent('(B08-B04)/(B08+B04-2000)')}&asset_as_band=true&rescale=0,1`, GOOD = new Set([4, 5, 6, 7]);
  async function satellite(g, cells, core, from, to, tell) {
    const L = await scenes(g, from, to), out = []; let k = 0, done = 0;
    const one = async () => { while (k < L.length) { const s = L[k++]; try { const m = await pixels(item(g, s.id, g.w, g.h, 'assets=SCL&rescale=0,255&resampling=nearest'), g.w, g.h), ok = cells.map(c => { const i = (c[1] * g.w + c[0]) * 4; return m[i + 3] > 0 && GOOD.has(m[i]); }), idx = core.filter(i => ok[i]); if (idx.length >= .75 * core.length) { const n = await pixels(item(g, s.id, g.w, g.h, NQ), g.w, g.h), v = cells.map((c, i) => ok[i] ? n[(c[1] * g.w + c[0]) * 4] / 255 : null); out.push({ d: s.d, id: s.id, v, m: idx.reduce((a, i) => a + v[i], 0) / idx.length }); } } catch (e) { out.err = e; } tell(++done, L.length); } };
    await Promise.all(Array.from({ length: 6 }, one)); if (!out.length && out.err) throw out.err; return out.sort((a, b) => a.d < b.d ? -1 : 1);
  }
  const dropDips = c => c.filter((x, i) => !(i && i < c.length - 1 && x.m < c[i - 1].m - .08 && x.m < c[i + 1].m - .08));
  function savgol(y, win = 31) { // order 2, ends from the fit of the first and last window, as scipy mode="interp"
    const n = y.length; win = Math.min(win, n % 2 ? n : n - 1); if (win < 5) return y.slice(); const h = win >> 1; let s2 = 0, s4 = 0; for (let j = -h; j <= h; j++) { s2 += j * j; s4 += j ** 4; } const D = win * s4 - s2 * s2;
    const fit = c => { let a = 0, b = 0, q = 0; for (let j = -h; j <= h; j++) { const v = y[c + j]; a += v; b += j * v; q += j * j * v; } return [(s4 * a - s2 * q) / D, b / s2, (win * q - s2 * a) / D]; };
    return y.map((_, i) => { const c = clamp(i, h, n - 1 - h), f = fit(c), t = i - c; return f[0] + f[1] * t + f[2] * t * t; });
  }
  const lerpDays = (xs, ys, n) => Array.from({ length: n }, (_, i) => { let k = xs.findIndex(x => x >= i); if (k < 0) return ys[ys.length - 1]; if (!k) return ys[0]; return ys[k - 1] + (ys[k] - ys[k - 1]) * (i - xs[k - 1]) / (xs[k] - xs[k - 1]); });

  /* crop: data/crop_params.csv; Kcb from NDVI, then the FAO-56 curve scaled to the field */
  let C = { ini: .15, mid: 1.15, end: .15, l: [20, 35, 40, 30], nmax: .88 };
  const fao = t => { const [a, b, c, d] = C.l, x = [0, a, a + b, a + b + c, a + b + c + d], y = [C.ini, C.ini, C.mid, C.mid, C.end]; if (t <= 0) return y[0]; for (let i = 1; i < 5; i++) if (t <= x[i]) return y[i - 1] + (y[i] - y[i - 1]) * (t - x[i - 1]) / (x[i] - x[i - 1]); return C.end; };
  function crop(clear, sow, n) {
    const bare = clear.filter(x => x.d < sow && x.m < .2).map(x => x.m).sort((a, b) => a - b), nmin = bare.length ? (bare[(bare.length - 1) >> 1] + bare[bare.length >> 1]) / 2 : .142, kept = dropDips(clear);
    let nd; if (kept.length) { const d0 = kept[0].d, len = between(d0, kept[kept.length - 1].d) + 1, sm = savgol(lerpDays(kept.map(x => between(d0, x.d)), kept.map(x => x.m), len)); nd = Array.from({ length: n }, (_, i) => sm[clamp(between(d0, sow) + i, 0, len - 1)]); } else nd = Array(n).fill(nmin);
    const g = nd.map(v => (v - nmin) / (C.nmax - nmin)), kcb = g.map(v => clamp(C.mid * v, C.ini, C.mid)), fc = g.map(v => clamp(v, 0, .99)), last = kept.length ? between(sow, kept[kept.length - 1].d) : -1, at = clamp(last, 0, n - 1);
    const obs = kcb[at], span = fao(at) - C.ini, r = span >= .05 ? clamp((obs - C.ini) / span, 0, 1) : 1, res = obs - (C.ini + r * span), f0 = fc[at];
    for (let i = Math.max(0, last + 1); i < n; i++) { kcb[i] = clamp(C.ini + r * (fao(i) - C.ini) + res * clamp(1 - (i - at) / 20, 0, 1), C.ini, C.mid); fc[i] = clamp(f0 + (kcb[i] - obs) / C.mid, 0, .99); nd[i] = nmin + fc[i] * (C.nmax - nmin); }
    return { nd, kcb, fc, nmin, last, kept, bare: bare.length };
  }

  /* weather; ET0 of the forecast service scaled to ERA5-Land, data/et0_bias_monthly.csv */
  const RATIO = [.926, .891, .917, .919, .971, .956, .898, .919, .945, .938, .942, .921], V = 'et0_fao_evapotranspiration,precipitation_sum,wind_speed_10m_mean,relative_humidity_2m_min,temperature_2m_max';
  async function weather(lat, lon, sow, n, T) {
    const at = `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=${V}&timezone=Asia%2FKolkata`, now = today(), back = between(sow, now), m = {}, near = Math.hypot(lat - 15.8, lon - 78.3) <= .5;
    const put = (j, scale) => j.daily.time.forEach((d, i) => { const e = j.daily.et0_fao_evapotranspiration[i]; if (e != null) m[d] = [e * (scale ? RATIO[+d.slice(5, 7) - 1] : 1), j.daily.precipitation_sum[i] ?? 0, (j.daily.wind_speed_10m_mean[i] ?? 7) / 3.6 * 4.87 / Math.log(67.8 * 10 - 5.42), j.daily.relative_humidity_2m_min[i] ?? 45, j.daily.temperature_2m_max?.[i] ?? null]; });
    if (back > 90) put(await (await get(`https://archive-api.open-meteo.com/v1/archive?${at}&models=era5_land&start_date=${sow}&end_date=${add(now, -88)}`, 240)).json(), false);
    put(await (await get(`https://api.open-meteo.com/v1/forecast?${at}&past_days=${clamp(back + 1, 1, 90)}&forecast_days=16`, 2)).json(), near);
    let days = 0; while (days < n && m[add(sow, days)]) days++; if (days <= T) throw Error('Weather is missing for ' + add(sow, days)); const a = Array.from({ length: days }, (_, i) => m[add(sow, i)]); return { n: days, eto: a.map(x => x[0]), p: a.map(x => x[1]), u: a.map(x => x[2]), rh: a.map(x => x[3]), tx: a.map(x => x[4]), scaled: near };
  }

  /* hours of the next days, for field work */
  async function hours(lat, lon) { const j = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code&timezone=Asia%2FKolkata&forecast_days=7`, 2)).json(); return { h: j.hourly, d: j.daily }; }

  /* soil map */
  async function soil(lat, lon) {
    const D = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm'], j = await (await get(`https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${lon.toFixed(4)}&lat=${lat.toFixed(4)}&property=wv0033&property=wv1500&${D.map(d => 'depth=' + d).join('&')}&value=mean`, 1e5)).json();
    const v = k => { const l = j.properties.layers.find(x => x.name === k); return D.map(d => l.depths.find(x => x.label === d).values.mean / 1000); }, f = v('wv0033'), w = v('wv1500'); if (![...f, ...w].every(x => x > .01)) throw Error('No soil data here'); const top = a => (a[0] + a[1]) / 2, all = a => (a[0] * 5 + a[1] * 10 + a[2] * 15 + a[3] * 30 + a[4] * 30) / 90;
    return { label: 'Soil map', fcT: top(f), wpT: top(w), fcR: all(f), wpR: all(w), rew: 9, cn: 80, color: '#8a5a35' };
  }

  /* sharp photo of the land, 960 m wide */
  async function land(lon, lat, metres = 960) {
    const z = innerWidth > 860 ? 18 : 17, N = 256 * 2 ** z, X = (lon + 180) / 360 * N, s = Math.sin(lat * Math.PI / 180), Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N, half = metres / 2 / (156543.034 * Math.cos(lat * Math.PI / 180) / 2 ** z), c = document.createElement('canvas'); c.width = c.height = Math.round(half * 2); const x = c.getContext('2d'), jobs = []; let bad = 0;
    for (let ty = Math.floor((Y - half) / 256); ty <= (Y + half) / 256; ty++) for (let tx = Math.floor((X - half) / 256); tx <= (X + half) / 256; tx++) jobs.push(new Promise(done => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { x.drawImage(i, Math.round(tx * 256 - X + half), Math.round(ty * 256 - Y + half)); done(); }; i.onerror = () => { bad++; done(); }; i.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`; }));
    await Promise.all(jobs); if (bad > jobs.length / 2) throw Error('map photo'); return c;
  }

  async function build(f, tell = () => { }) {
    const cr = window.Engine.blend(f.crop, f.inter), SEASON = cr.l.reduce((a, b) => a + b, 0), full = cr.l[0] + cr.l[1]; C = { ini: .15, mid: cr.mid, end: cr.end, l: cr.l, nmax: .88 };
    const g = grid(f.ring), now = today(), sow = f.sow, over = between(sow, now) > SEASON, T = Math.min(between(sow, now), SEASON), n0 = Math.min(T + (over ? 1 : FORECAST + 1), SEASON + 1), cells = []; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (inside(x + .5, y + .5, g.px)) cells.push([x, y]);
    const a = area(g.px) * 100; let core = cells.map((_, i) => i); if (a > 1500) { const q = core.filter(i => edge(cells[i][0] + .5, cells[i][1] + .5, g.px) >= .5); if (q.length > 3) core = q; } const notes = [];
    tell('Getting the weather'); const W = weather(g.lat, g.lon, sow, n0, T); W.catch(() => { }); const G = land(g.lon, g.lat).catch(() => null), HW = hours(g.lat, g.lon).catch(() => null), Q = f.soil === 'map' ? soil(g.lat, g.lon).catch(() => null) : null; let late = null;
    const clear = await satellite(g, cells, core, add(sow, -45), over ? add(sow, SEASON) : now, (i, m) => tell(`Reading satellite photos, ${i} of ${m}`)); const w = await W; tell('Working out the water'); const n = w.n, c = crop(clear, sow, n), sm = Q && await Promise.race([Q, new Promise(r => setTimeout(r, 4000))]), sl = Q ? sm || window.Engine.SOILS.red : window.Engine.SOILS[f.soil], zm = Math.max(.3, Math.min(cr.zr, sl.zr || .9));
    // The free soil service can be slow: go on with red loam and correct it when the answer comes.
    if (Q && !sm) { late = Q; notes.push('The soil map has not answered yet, so red loam is used for now. You can choose your soil in My fields.'); }
    if (!c.kept.length) notes.push('No clear satellite photo yet, so the normal curve for this crop is used.'); else if (T - c.last > 15) notes.push(`The last clear satellite photo is ${T - c.last} days old, so growth after it is estimated.`);
    if (c.kept.length && c.last >= 25 && c.last < SEASON - 25 && c.kept[c.kept.length - 1].m < .3) notes.push(`The satellite sees almost no crop on this field ${c.last} days after sowing. Check the sowing date and the field corners.`);
    const S = { start: sow, n, eto: w.eto, p: w.p, u: w.u, rh: w.rh, nd: c.nd, kcb: c.kcb, fc: c.fc, zr: Array.from({ length: n }, (_, i) => .3 + (zm - .3) * clamp(i / full, 0, 1)) }, K = c.kept, xs = K.map(x => between(sow, x.d));
    const cellND = cells.map((_, i) => { if (!K.length) return c.nd; const dv = lerpDays(xs, K.map(x => x.v[i] == null ? 0 : x.v[i] - x.m), n); return c.nd.map((v, d) => clamp(v + dv[d], .02, .95)); });
    const cellS = cellND.map(nd => { const q = nd.map(v => (v - c.nmin) / (C.nmax - c.nmin)); return { ...S, nd, kcb: q.map(v => clamp(C.mid * v, C.ini, C.mid)), fc: q.map(v => clamp(v, .001, .99)) }; });
    return { S, T, over, crop: cr, end: SEASON, tx: w.tx, cells, cellS, poly: g.px, area: a, soil: sl, notes, nmin: c.nmin, bare: c.bare, scaled: w.scaled, last: K.length ? K[K.length - 1].d : null, sat: K.map(x => between(sow, x.d)), film: K.slice(-14).map(x => ({ d: x.d, i: between(sow, x.d), url: item(g, x.id, 96, Math.round(96 * g.h / g.w), 'assets=visual&asset_bidx=' + encodeURIComponent('visual|1,2,3')) })), gw: g.w, gh: g.h, ground: { x: g.w / 2 - 48, y: g.h / 2 - 48, w: 96 }, photo: await G, late, wx: await HW };
  }
  const search = async q => (await (await get('https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&q=' + encodeURIComponent(q), 720)).json()).map(r => ({ name: r.display_name.split(', ').slice(0, 3).join(', '), lat: +r.lat, lon: +r.lon }));
  return { build, search, ringArea, today, add, between };
})();
