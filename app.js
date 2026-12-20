{
  const data = (window.INVITATION_DATA && typeof window.INVITATION_DATA === "object") ? window.INVITATION_DATA : {};
  const eng = data.engagement || {};
  const bday = data.birthday || {};
  const txt = (v) => (typeof v === "string" ? v.trim() : "");
  const $ = (id) => document.getElementById(id);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Text from invitation-data.js (always as text, never markup) ---------- */
  const couple = txt(eng.bride) && txt(eng.groom) ? `${txt(eng.bride)} & ${txt(eng.groom)}` : "";
  const fill = {
    couple,
    baby: txt(bday.fullName) || txt(bday.name),
    babyFull: txt(bday.fullName) || txt(bday.name),
    date: txt(data.date),
    hosts: txt(data.hosts)
  };
  document.querySelectorAll("[data-bind]").forEach((el) => {
    if (el.dataset.bind === "couple" && couple) {
      const and = document.createElement("span");
      and.className = "and";
      and.textContent = "&";
      el.replaceChildren(document.createTextNode(txt(eng.bride) + " "), and, document.createTextNode(" " + txt(eng.groom)));
      return;
    }
    const v = fill[el.dataset.bind];
    if (v) el.textContent = v;
  });
  {
    const d = txt(data.details);
    if (d) $("details").textContent = d;
    else $("details").classList.add("soon");

    const v = (data.venue && typeof data.venue === "object") ? data.venue : { name: txt(data.venue) };
    const name = txt(v.name), city = txt(v.city), addr = txt(v.address);
    let map = "";
    try { const u = new URL(txt(v.mapUrl)); if (u.protocol === "https:") map = u.href; } catch (e) { map = ""; }
    if (name) {
      $("venueName").textContent = name;
      $("venueAddr").textContent = addr;
      $("venueAddr").hidden = !addr;
      $("heroPlace").textContent = city ? `${name}, ${city}` : name;
    } else {
      $("venue").replaceChildren(document.createTextNode("Will be shared soon"));
      $("venue").classList.add("soon");
      $("heroPlace").hidden = true;
    }
    if (map) $("venueMap").href = map;
    else $("venueMap").hidden = true;
  }

  /* ---------- One photo each; the drawn frame stays if empty or broken ---------- */
  function safeSrc(raw) {
    const s = txt(raw);
    if (!s || s.startsWith("//") || /[\u0000-\u001F]/.test(s)) return "";
    if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
      try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (e) { return ""; }
    }
    return s.includes("\\") ? "" : s;
  }
  function addPhoto(fig, src, alt, focus, zoom) {
    const s = safeSrc(src);
    if (!fig || !s) return;
    const img = document.createElement("img");
    img.alt = txt(alt);
    const fm = /^(\d{1,3})% (\d{1,3})%$/.exec(txt(focus));
    const z = Number(zoom);
    if (fm && z > 1 && z <= 4) {
      img.style.objectPosition = `${fm[1]}% 0%`;
      img.style.transformOrigin = "50% 0";
      img.style.transform = `scale(${z}) translateY(-${fm[2]}%)`;
    } else if (fm) img.style.objectPosition = txt(focus);
    img.decoding = "async";
    img.addEventListener("error", () => img.remove());
    img.src = s;
    fig.append(img);
  }
  addPhoto($("picE"), eng.photo, eng.photoAlt || couple, eng.photoFocus);
  addPhoto($("picB"), bday.photo, bday.photoAlt || fill.babyFull, bday.photoFocus, bday.photoZoom);

  /* ---------- Marigold toran, each strand swaying on its own ----------
     Drawn to fit its own height; wider screens simply get more strands. */
  {
    const svg = $("toran");
    const lens = [7, 10, 8, 12, 9, 6, 11, 8, 13, 9, 7, 10];
    const cols = ["#f29e0c", "#f7c531", "#f29e0c", "#e8590c"];
    let lastW = 0;
    const draw = () => {
      const r = svg.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const W = Math.max(300, Math.round(r.width / (r.height / 420)));
      if (W === lastW) return;
      lastW = W;
      svg.setAttribute("viewBox", `0 0 ${W} 420`);
      const wave = (x) => Math.sin((x / W) * Math.PI * 2) * 10;
      let out = `<path d="M-20 16Q${W / 4} 44 ${W / 2} 18T${W + 20} 16" fill="none" stroke="#e9b949" stroke-width="5"/>`;
      const n0 = Math.ceil(W / 50);
      const start = (W - (n0 - 1) * 50) / 2;
      for (let i = 0; i < n0; i++) {
        const x = start + i * 50;
        const y0 = 20 + wave(x);
        const n = lens[i % lens.length];
        let g = `<path d="M${x} ${y0}V${y0 + n * 25}" stroke="#e9b949" stroke-width="1.5"/>`;
        for (let k = 0; k < n; k++) {
          const cy = y0 + 16 + k * 25;
          const c = cols[(i + k) % cols.length];
          g += `<circle cx="${x}" cy="${cy}" r="13" fill="${c}"/><circle cx="${x}" cy="${cy}" r="7" fill="none" stroke="#b4500a" stroke-width="1.5" opacity=".55"/><circle cx="${x - 4}" cy="${cy - 5}" r="3" fill="#ffe08a" opacity=".8"/>`;
        }
        const ty = y0 + 16 + n * 25;
        g += `<path d="M${x - 5} ${ty - 6}h10l-5 16z" fill="#e9b949"/>`;
        out += `<g class="strand" style="transform-origin:${x}px ${y0}px;--sd:${(-(i * 0.37) % 4.6).toFixed(2)}s">${g}</g>`;
        if (i % 2 === 0 && i < n0 - 1) {
          const lx = x + 25;
          const ly = 22 + wave(lx);
          out += `<path d="M${lx} ${ly}c10 14 8 30 0 40c-8-10-10-26 0-40z" fill="#3f7d3a"/><path d="M${lx} ${ly + 4}v32" stroke="#2c5a28" stroke-width="1.2"/>`;
        }
      }
      svg.innerHTML = out;
    };
    draw();
    const toranObserver = new ResizeObserver(draw);
    toranObserver.observe(svg);
  }

  /* ---------- Background mandala ---------- */
  {
    let m = "";
    const ring = (r, n, len, w) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360;
        m += `<path transform="rotate(${a.toFixed(2)})" d="M0 ${-r}c${w} ${-len * 0.4} ${w * 0.6} ${-len} 0 ${-len}c${-w * 0.6} 0 ${-w} ${len * 0.6} 0 ${len}z"/>`;
      }
    };
    ring(70, 12, 46, 16);
    ring(140, 24, 52, 14);
    ring(220, 36, 60, 12);
    m += '<circle r="60"/><circle r="130"/><circle r="205"/><circle r="285"/>';
    $("mandala").innerHTML = `<g fill="none" stroke="currentColor" stroke-width="2">${m}</g>`;
  }

  /* ---------- Petals and sparks ---------- */
  {
    const cols = ["#f2a516", "#f7c531", "#e8590c", "#c7466b"];
    $("petals").innerHTML = Array.from({ length: 20 }, (_, i) => {
      const left = 28 + ((i * 37) % 44);
      const dur = 5 + ((i * 7) % 5);
      const delay = -((i * 13) % 9);
      const dx = (i % 2 ? 1 : -1) * (20 + ((i * 11) % 60));
      return `<i style="left:${left}%;background:${cols[i % 4]};animation-duration:${dur}s;animation-delay:${delay}s;--dx:${dx}px"></i>`;
    }).join("");
    $("sparks").innerHTML = Array.from({ length: 14 }, (_, i) =>
      `<i style="--a:${Math.round((i / 14) * 360)}deg;--r:${50 + ((i * 29) % 60)}px;--dl:${((i % 4) * 0.04).toFixed(2)}s"></i>`
    ).join("");
  }

  /* =====================================================================
     The hands. Drawn as a relaxed, palm-down hand pointing right,
     seen from slightly above; the groom's hand is the same drawing mirrored.
     ===================================================================== */
  const f2 = (n) => n.toFixed(1);

  // A finger (or thumb) along a gently bent centreline, tapering to a rounded tip.
  function finger(B, T, w0, w1, bend) {
    const dx = T[0] - B[0], dy = T[1] - B[1];
    const len = Math.hypot(dx, dy);
    const C = [(B[0] + T[0]) / 2 - (dy / len) * bend, (B[1] + T[1]) / 2 + (dx / len) * bend];
    const at = (t) => [
      (1 - t) ** 2 * B[0] + 2 * (1 - t) * t * C[0] + t * t * T[0],
      (1 - t) ** 2 * B[1] + 2 * (1 - t) * t * C[1] + t * t * T[1]
    ];
    const norm = (t) => {
      const tx = 2 * (1 - t) * (C[0] - B[0]) + 2 * t * (T[0] - C[0]);
      const ty = 2 * (1 - t) * (C[1] - B[1]) + 2 * t * (T[1] - C[1]);
      const l = Math.hypot(tx, ty);
      return [-ty / l, tx / l]; // points to the "lower" side
    };
    const width = (t) => w0 + (w1 - w0) * t ** 1.15
      + w0 * 0.07 * Math.exp(-(((t - 0.46) / 0.07) ** 2))
      + w0 * 0.05 * Math.exp(-(((t - 0.75) / 0.06) ** 2));
    const pt = (t, s) => { const c = at(t), n = norm(t), w = width(t) / 2; return [c[0] + n[0] * s * w, c[1] + n[1] * s * w]; };
    const top = [], bot = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; top.push(pt(t, -1)); bot.push(pt(t, 1)); }
    const r = width(1) / 2;
    const b = bot[14];
    const d = `M${f2(top[0][0])} ${f2(top[0][1])}${smooth(top)}A${f2(r)} ${f2(r)} 0 0 1 ${f2(b[0])} ${f2(b[1])}${smooth(bot.slice().reverse())}Z`;
    const tipDir = norm(1);
    const tip = [T[0] + tipDir[1] * r, T[1] - tipDir[0] * r];
    return { d, pt, width, tip };
  }
  // Catmull-Rom through points, as cubic segments (the first point is already the pen position).
  function smooth(p) {
    let s = "";
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
      s += `C${f2(b[0] + (c[0] - a[0]) / 6)} ${f2(b[1] + (c[1] - a[1]) / 6)} ${f2(c[0] - (d[0] - b[0]) / 6)} ${f2(c[1] - (d[1] - b[1]) / 6)} ${f2(c[0])} ${f2(c[1])}`;
    }
    return s;
  }

  // Relaxed hand: fingers fan out a little from the knuckles and curl by different amounts.
  const FINGERS = {
    thumb: finger([258, 190], [392, 220], 33, 18.5, 8),
    pinky: finger([331, 106], [432, 114], 19, 13, 13),
    ring: finger([335, 126], [468, 146], 22, 15, 12),
    middle: finger([339, 147], [489, 178], 23.5, 16, 10),
    index: finger([343, 168], [500, 208], 22.5, 15.5, 6)
  };
  const ORDER = ["thumb", "pinky", "ring", "middle", "index"];
  const TIP = FINGERS.index.tip; // the point that reaches out to the other hand

  const BACK = "M-900 98C-400 100 120 106 205 110C250 104 300 92 336 92C352 92 362 99 357 108C366 113 368 124 361 131C370 137 372 149 365 155C374 162 374 175 362 181C332 191 300 199 270 201C245 202 225 199 205 197C120 201 -400 206 -900 212Z";

  function handSVG(o) {
    const id = o.id;
    let s = `<defs>
      <radialGradient id="${id}bk" cx="58%" cy="22%" r="85%"><stop offset="0" stop-color="${o.skin[0]}"/><stop offset=".55" stop-color="${o.skin[1]}"/><stop offset="1" stop-color="${o.skin[2]}"/></radialGradient>
      <linearGradient id="${id}fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.skin[0]}"/><stop offset=".55" stop-color="${o.skin[1]}"/><stop offset="1" stop-color="${o.skin[2]}"/></linearGradient>
      <linearGradient id="${id}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3b1406" stop-opacity=".28"/></linearGradient>
      <linearGradient id="${id}sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.sleeve[0]}"/><stop offset=".5" stop-color="${o.sleeve[1]}"/><stop offset="1" stop-color="${o.sleeve[2]}"/></linearGradient>
      <linearGradient id="${id}cf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${o.cuff[0]}"/><stop offset=".5" stop-color="${o.cuff[1]}"/><stop offset="1" stop-color="${o.cuff[0]}"/></linearGradient>
      <radialGradient id="${id}cs"><stop offset="0" stop-color="#1a0008" stop-opacity=".38"/><stop offset="1" stop-color="#1a0008" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}tip"><stop offset="0" stop-color="${o.blush}" stop-opacity=".55"/><stop offset="1" stop-color="${o.blush}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}pm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.skin[1]}"/><stop offset="1" stop-color="${o.palm}"/></linearGradient>
      <linearGradient id="${id}nl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.nail[0]}"/><stop offset="1" stop-color="${o.nail[1]}"/></linearGradient>
    </defs>`;

    // soft cast shadow on whatever is underneath
    s += `<ellipse class="cast" cx="300" cy="248" rx="230" ry="20" fill="url(#${id}cs)"/>`;

    // fingers back to front, each with a faint contact shadow where it overlaps
    for (const k of ORDER) {
      const f = FINGERS[k];
      const line = (t0, t1, side, n = 8) => {
        const pts = [];
        for (let i = 0; i <= n; i++) pts.push(f.pt(t0 + ((t1 - t0) * i) / n, side));
        return `M${f2(pts[0][0])} ${f2(pts[0][1])}${smooth(pts)}`;
      };
      s += `<clipPath id="${id}c${k}"><path d="${f.d}"/></clipPath>`;
      // contact shadow where it lies against its neighbour
      s += `<path d="${f.d}" fill="none" stroke="#3a1206" stroke-opacity=".2" stroke-width="4.5"/>`;
      s += `<path d="${f.d}" fill="url(#${id}fg)"/>`;
      s += `<g clip-path="url(#${id}c${k})">`;
      // shadow along the underside, warm blush at the tip, light along the top
      s += `<path d="${line(0, 1, 1.05)}" fill="none" stroke="#3b1406" stroke-opacity=".26" stroke-width="7"/>`;
      const tp = f.pt(0.9, 0);
      s += `<ellipse cx="${f2(tp[0])}" cy="${f2(tp[1])}" rx="${f2(f.width(0.9) * 1.6)}" ry="${f2(f.width(0.9))}" fill="url(#${id}tip)"/>`;
      const kp = f.pt(0.46, -0.1);
      s += `<ellipse cx="${f2(kp[0])}" cy="${f2(kp[1])}" rx="${f2(f.width(0.46) * 0.9)}" ry="${f2(f.width(0.46) * 0.6)}" fill="url(#${id}tip)" opacity=".7"/>`;
      s += `<path d="${line(0.05, 0.92, -0.78)}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2"/>`;
      s += "</g>";
      // knuckle skin: a nest of soft wrinkles at the middle joint, two at the top joint
      const wr = (t, sp, op) => {
        const a2 = f.pt(t, -sp), c2 = f.pt(t + 0.028, 0), b2 = f.pt(t, sp);
        return `<path d="M${f2(a2[0])} ${f2(a2[1])}Q${f2(c2[0])} ${f2(c2[1])} ${f2(b2[0])} ${f2(b2[1])}" stroke-opacity="${op}"/>`;
      };
      s += `<g fill="none" stroke="${o.skin[3]}" stroke-width="1" stroke-linecap="round">${wr(0.42, 0.3, 0.35)}${wr(0.455, 0.48, 0.45)}${wr(0.49, 0.36, 0.35)}${wr(0.74, 0.4, 0.35)}${wr(0.765, 0.28, 0.3)}</g>`;
      if (o.mehndi) s += fingerMehndi(f, k);
      // nail: cuticle, polished plate, pale free edge, gloss
      const nt = [], nb = [];
      for (let i = 0; i <= 5; i++) nt.push(f.pt(0.8 + i * 0.033, -0.6));
      for (let i = 5; i >= 0; i--) nb.push(f.pt(0.8 + i * 0.033, 0.42));
      const tipP = f.pt(1.005, -0.08);
      const nd = `M${f2(nt[0][0])} ${f2(nt[0][1])}${smooth(nt)}Q${f2(tipP[0])} ${f2(tipP[1])} ${f2(nb[0][0])} ${f2(nb[0][1])}${smooth(nb)}Q${f2(f.pt(0.785, -0.1)[0])} ${f2(f.pt(0.785, -0.1)[1])} ${f2(nt[0][0])} ${f2(nt[0][1])}Z`;
      s += `<path d="${nd}" fill="url(#${id}nl)" stroke="${o.nail[2]}" stroke-width=".9"/>`;
      if (!o.mehndi) s += `<path d="${line(0.955, 0.985, -0.5, 2)}" fill="none" stroke="#fff6ee" stroke-width="2.4" stroke-linecap="round"/>`;
      s += `<path d="${line(0.83, 0.93, -0.36, 3)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>`;
      const ca = f.pt(0.79, -0.62), cb = f.pt(0.79, 0.44), cc = f.pt(0.765, -0.1);
      s += `<path d="M${f2(ca[0])} ${f2(ca[1])}Q${f2(cc[0])} ${f2(cc[1])} ${f2(cb[0])} ${f2(cb[1])}" fill="none" stroke="${o.skin[3]}" stroke-opacity=".5" stroke-width="1"/>`;
    }

    // back of hand and forearm, over the finger bases
    s += `<path d="M215 184C250 196 300 204 352 186L364 176C330 202 270 212 212 200Z" fill="url(#${id}pm)"/>`;
    s += `<path d="${BACK}" fill="url(#${id}bk)"/>`;
    s += `<path d="${BACK}" fill="url(#${id}sh)"/>`;
    // knuckle bumps and tendons
    s += `<g fill="#fff" fill-opacity=".22">${[[348, 104], [352, 125], [356, 147], [358, 170]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="6"/>`).join("")}</g>`;
    s += `<g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="4" stroke-linecap="round"><path d="M222 124Q290 112 340 106"/><path d="M226 140Q292 132 344 128"/><path d="M228 158Q296 152 348 150"/><path d="M226 176Q298 172 350 171"/></g>`;
    s += `<path d="M215 112C262 104 304 94 334 94" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>`;
    // wrist bone, faint veins, a crease at the wrist
    s += `<ellipse cx="214" cy="116" rx="13" ry="7" fill="#fff" fill-opacity=".2"/><path d="M204 122q10 6 22 2" fill="none" stroke="${o.skin[3]}" stroke-opacity=".3" stroke-width="1.2" stroke-linecap="round"/>`;
    s += `<g fill="none" stroke="${o.vein}" stroke-opacity=".16" stroke-width="2.2" stroke-linecap="round"><path d="M200 150C240 146 262 160 300 156S336 150 350 160"/><path d="M262 159C278 176 300 182 340 178"/></g>`;
    s += `<path d="M232 106C232 140 236 170 232 196" fill="none" stroke="${o.skin[3]}" stroke-opacity=".18" stroke-width="1.2"/>`;
    if (o.mehndi) s += backMehndi();

    // wrist jewellery
    if (o.bangles) s += bangles(id);
    if (o.kalawa) s += `<g fill="none" stroke-linecap="round"><path d="M184 110Q190 154 184 198" stroke="#9e0b17" stroke-width="5"/><path d="M184 110Q190 154 184 198" stroke="#e0323e" stroke-width="2"/><path d="M193 110Q199 154 193 198" stroke="#9e0b17" stroke-width="4"/><path d="M193 110Q199 154 193 198" stroke="#f2a516" stroke-width="1.4"/><path d="M196 186l10 10M196 186l6 13" stroke="#e0323e" stroke-width="2"/></g>`;

    // sleeve with a worked border
    s += `<path d="M-900 82L138 88Q160 152 138 222L-900 232Z" fill="url(#${id}sl)"/>`;
    s += `<g fill="none" stroke="#000" stroke-opacity=".12" stroke-width="3" stroke-linecap="round"><path d="M-200 100Q-60 150 80 120"/><path d="M-300 190Q-120 160 60 200"/><path d="M-60 92Q20 140 100 104"/></g>`;
    s += `<path d="M106 87L138 88Q160 152 138 222L106 223Q128 152 106 87Z" fill="url(#${id}cf)"/>`;
    s += `<path d="M104 87Q126 152 104 223" fill="none" stroke="${o.cuff[2]}" stroke-width="2.5"/>`;
    s += `<g fill="${o.cuff[2]}">${[100, 118, 136, 154, 172, 190, 208].map((y, i) => `<circle cx="${123 + (i === 0 || i === 6 ? -1 : 2)}" cy="${y}" r="3.2"/>`).join("")}</g>`;
    s += `<g fill="none" stroke="${o.cuff[1]}" stroke-width="1.5" stroke-opacity=".8">${[-40, -120, -200].map((x) => `<path d="M${x} 90v138" stroke-dasharray="2 7"/>`).join("")}</g>`;
    return s;
  }

  const MH = "#7b2a10";
  function fingerMehndi(f, k) {
    let s = `<g fill="none" stroke="${MH}" stroke-opacity=".88" stroke-width="1.3" stroke-linecap="round">`;
    // bands at the joints
    for (const t of [0.38, 0.42]) {
      const a = f.pt(t, -0.85), b = f.pt(t, 0.85);
      s += `<path d="M${f2(a[0])} ${f2(a[1])}L${f2(b[0])} ${f2(b[1])}"/>`;
    }
    // little chevrons between the joints
    for (const t of [0.53, 0.6, 0.67]) {
      const a = f.pt(t, -0.6), c = f.pt(t + 0.03, 0), b = f.pt(t, 0.6);
      s += `<path d="M${f2(a[0])} ${f2(a[1])}L${f2(c[0])} ${f2(c[1])}L${f2(b[0])} ${f2(b[1])}"/>`;
    }
    s += "</g>";
    // dots along the first segment
    s += `<g fill="${MH}" fill-opacity=".88">`;
    for (const t of [0.14, 0.22, 0.3]) { const p = f.pt(t, 0); s += `<circle cx="${f2(p[0])}" cy="${f2(p[1])}" r="1.8"/>`; }
    s += "</g>";
    // filled fingertip cap, the classic bridal look
    const cap = [];
    for (let i = 0; i <= 6; i++) cap.push(f.pt(0.79 + i * 0.035, -1));
    const capB = [];
    for (let i = 6; i >= 0; i--) capB.push(f.pt(0.79 + i * 0.035, 1));
    const r = f.width(1) / 2;
    s += `<path d="M${f2(cap[0][0])} ${f2(cap[0][1])}${smooth(cap)}A${f2(r)} ${f2(r)} 0 0 1 ${f2(capB[0][0])} ${f2(capB[0][1])}${smooth(capB)}Z" fill="${MH}" fill-opacity=".82"/>`;
    return s;
  }

  function backMehndi() {
    const cx = 278, cy = 150;
    let s = `<g fill="none" stroke="${MH}" stroke-opacity=".9" stroke-width="1.4" stroke-linecap="round">`;
    s += `<circle cx="${cx}" cy="${cy}" r="9"/><circle cx="${cx}" cy="${cy}" r="19"/><circle cx="${cx}" cy="${cy}" r="33" stroke-dasharray="1 5"/>`;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x1 = cx + Math.cos(a) * 19, y1 = cy + Math.sin(a) * 19;
      const x2 = cx + Math.cos(a) * 30, y2 = cy + Math.sin(a) * 30;
      const ox = -Math.sin(a) * 5, oy = Math.cos(a) * 5;
      s += `<path d="M${f2(x1)} ${f2(y1)}Q${f2((x1 + x2) / 2 + ox)} ${f2((y1 + y2) / 2 + oy)} ${f2(x2)} ${f2(y2)}Q${f2((x1 + x2) / 2 - ox)} ${f2((y1 + y2) / 2 - oy)} ${f2(x1)} ${f2(y1)}"/>`;
    }
    // vines from the mandala to each finger
    for (const [x, y] of [[338, 108], [342, 128], [346, 150], [350, 170]]) {
      s += `<path d="M${cx + 30} ${f2(cy + (y - cy) * 0.35)}Q${f2((cx + x) / 2 + 6)} ${f2((cy + y) / 2 - 6)} ${x} ${y}"/>`;
    }
    // lace edge at the wrist
    for (let y = 114; y < 196; y += 10) s += `<path d="M212 ${y}q8 5 0 10"/>`;
    s += `<path d="M222 116Q226 156 222 194"/>`;
    s += "</g>";
    s += `<g fill="${MH}" fill-opacity=".9"><circle cx="${cx}" cy="${cy}" r="4"/>`;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      s += `<circle cx="${f2(cx + Math.cos(a) * 40)}" cy="${f2(cy + Math.sin(a) * 40)}" r="1.9"/>`;
    }
    for (let y = 118; y < 196; y += 10) s += `<circle cx="230" cy="${y}" r="1.6"/>`;
    s += "</g>";
    return s;
  }

  function bangles(id) {
    const kinds = [
      ["#7a0812", "#f04a52"], ["#7a0812", "#f04a52"], ["#a8781a", "#ffe79a"],
      ["#cfc3b0", "#ffffff"], ["#7a0812", "#f04a52"], ["#7a0812", "#f04a52"], ["#a8781a", "#ffe79a"], ["#7a0812", "#f04a52"]
    ];
    let defs = "<defs>";
    let s = "";
    kinds.forEach((c, i) => {
      defs += `<linearGradient id="${id}bg${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient>`;
      const x = 144 + i * 7.6;
      const w = c[0] === "#a8781a" ? 8 : 7;
      s += `<path d="M${x} ${102 - i * 0.5}Q${x + w / 2 + 3} 154 ${x} ${210 + i * 0.5}h${w}Q${x + w + 3} 154 ${x + w} ${102 - i * 0.5}Z" fill="url(#${id}bg${i})"/>`;
      if (c[0] === "#a8781a") for (let y = 112; y < 205; y += 9) s += `<circle cx="${f2(x + w / 2 + 1.5)}" cy="${y}" r="1.4" fill="#fff6c8"/>`;
    });
    return defs + "</defs>" + s;
  }

  $("handL").innerHTML = handSVG({
    id: "L", mehndi: true, bangles: true,
    skin: ["#f8d4b4", "#e3aa83", "#b77350", "#8a4a2c"], blush: "#ef8a7a", palm: "#f2b8a2", vein: "#6f7fa8",
    nail: ["#c8102e", "#7d0a1c", "#5a0614"],
    sleeve: ["#d02a55", "#9e0f37", "#5c0720"],
    cuff: ["#b8862a", "#ffe08a", "#7d1238"]
  });
  $("handR").innerHTML = `<g transform="translate(600 0) scale(-1 1)">${handSVG({
    id: "R", kalawa: true,
    skin: ["#efc19c", "#d49b72", "#a8673f", "#7d4527"], blush: "#e07c66", palm: "#eaa88c", vein: "#5f6f96",
    nail: ["#f6d8c8", "#e8b9a2", "#c99178"],
    sleeve: ["#fffaf0", "#efe0c0", "#c9ae7e"],
    cuff: ["#a9781e", "#f6d77e", "#7d1238"]
  })}</g>`;

  /* =====================================================================
     Motion. Scroll sets a target; the scene glides toward it with
     a little inertia, along smooth curves, and the hands breathe gently.
     ===================================================================== */
  const story = $("story"), stage = $("stage"), frame = $("frame");
  const hL = $("handL"), hR = $("handR"), ring = $("ring"), glow = $("glow"), halo = $("halo");
  const sparks = $("sparks"), mandala = $("mandala");
  const picB = $("picB"), picE = $("picE"), capE = $("capE"), capB = $("capB"), bgB = $("bgB"), petals = $("petals");
  const castL = hL.querySelector(".cast"), castR = hR.querySelector(".cast");

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  const ramp = (p, a, b) => ease(clamp((p - a) / (b - a)));

  // Monotone cubic interpolation: smooth through every key, never overshooting.
  function spline(xs, ys) {
    const n = xs.length, d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }

  let geo = null, path = null;
  function measure() {
    const s = stage.getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    const W = parseFloat(getComputedStyle(hL).width) || 400;
    const k = W / 600;
    const w = s.width, cx = f.left - s.left + f.width / 2;
    const top = f.top - s.top, bottom = f.bottom - s.top, fw = f.width, fh = f.height;
    const yE = bottom - fh * 0.08;
    const yB = top + fh * 0.07;
    const off = w / 2 + W * 0.3;
    // [progress, tip offset from centre (left hand), tip y, rotation, scale]
    const keys = [
      [0.00, -off, yE + 70, -14, 1.1],
      [0.05, -off, yE + 70, -14, 1.1],
      [0.20, -fw * 0.32, yE + 8, -7, 1.03],
      [0.31, -7, yE, -3, 1],
      [0.45, -7, yE, -3, 1],
      [0.60, -Math.min(fw * 0.55 + W * 0.18, w / 2 - 70), (yE + yB) / 2 - fh * 0.12, -26, 1.03],
      [0.79, -9, yB, 32, 0.97],
      [1.00, -9, yB, 32, 0.97]
    ];
    const xs = keys.map((q) => q[0]);
    path = [1, 2, 3, 4].map((c) => spline(xs, keys.map((q) => q[c])));
    geo = { w, h: s.height, W, k, cx, top, bottom, fw, fh, yE, yB };
    const o = `${f2(TIP[0] * k)}px ${f2(TIP[1] * k)}px`;
    hL.style.transformOrigin = o;
    hR.style.transformOrigin = `${f2((600 - TIP[0]) * k)}px ${f2(TIP[1] * k)}px`;
  }

  function target() {
    const r = story.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    return still.matches ? (p < 0.5 ? 0.4 : 0.9) : p;
  }

  function place(el, mirror, q, t, phase) {
    const x = path[0](q), y = path[1](q), r = path[2](q), sc = path[3](q);
    const breathe = still.matches ? 0 : 1;
    const by = Math.sin(t * 1.25 + phase) * 3.2 * breathe;
    const br = Math.sin(t * 0.9 + phase) * 0.9 * breathe;
    const tipX = mirror ? (600 - TIP[0]) * geo.k : TIP[0] * geo.k;
    const tx = geo.cx + (mirror ? -x : x) - tipX;
    const ty = y + by - TIP[1] * geo.k;
    el.style.transform = `translate3d(${f2(tx)}px, ${f2(ty)}px, 0) rotate(${((mirror ? -1 : 1) * (r + br)).toFixed(2)}deg) scale(${sc.toFixed(3)})`;
  }

  let q = null, last = 0, burst = false, running = false;
  function frameTick(now) {
    if (!geo) measure();
    const t = now / 1000;
    const dt = Math.min(0.05, last ? t - last : 0.016);
    last = t;
    const p = target();
    if (q === null || still.matches) q = p;
    else q += (p - q) * (1 - Math.exp(-dt * 7));

    // the groom's hand follows a breath behind the bride's
    place(hL, false, q, t, 0);
    place(hR, true, clamp(q - 0.012), t, 1.7);

    const touch = ramp(q, 0.26, 0.31) * (1 - ramp(q, 0.46, 0.53));
    const mx = geo.cx, my = geo.yE;
    glow.style.opacity = (touch * (0.85 + 0.15 * Math.sin(t * 2.4))).toFixed(3);
    glow.style.transform = `translate3d(${f2(mx)}px, ${f2(my)}px, 0) scale(${(0.6 + 0.4 * touch).toFixed(3)})`;
    sparks.style.transform = `translate3d(${f2(mx)}px, ${f2(my)}px, 0)`;
    if (!burst && q > 0.3 && q < 0.46) { burst = true; sparks.classList.remove("on"); void sparks.offsetWidth; sparks.classList.add("on"); }
    if (burst && (q < 0.22 || q > 0.55)) { burst = false; sparks.classList.remove("on"); }

    const rIn = ramp(q, 0.3, 0.38) * (1 - ramp(q, 0.47, 0.53));
    const lift = 18 + 62 * ramp(q, 0.3, 0.4);
    ring.style.opacity = rIn.toFixed(3);
    ring.style.transform = `translate3d(${f2(mx - 36)}px, ${f2(my - 36 - lift + Math.sin(t * 1.6) * 4)}px, 0) rotate(${(Math.sin(t * 1.1) * 6).toFixed(2)}deg) scale(${(0.3 + 0.7 * rIn).toFixed(3)})`;

    const toB = ramp(q, 0.47, 0.62);
    const R = Math.hypot(geo.w, geo.h) * toB;
    bgB.style.opacity = toB > 0 ? "1" : "0";
    bgB.style.clipPath = `circle(${f2(R)}px at ${f2(geo.cx)}px ${f2((geo.top + geo.bottom) / 2)}px)`;
    picE.style.opacity = (1 - toB).toFixed(3);
    picE.style.transform = `scale(${(1 + 0.06 * toB).toFixed(3)})`;
    picB.style.opacity = toB.toFixed(3);
    picB.style.transform = `scale(${(1.08 - 0.08 * toB).toFixed(3)})`;
    frame.style.transform = `translate(-50%, -50%) scale(${(0.94 + 0.06 * ramp(q, 0, 0.2) - 0.03 * Math.sin(Math.PI * toB)).toFixed(4)})`;

    const e = 1 - ramp(q, 0.42, 0.52);
    capE.style.opacity = e.toFixed(3);
    capE.style.transform = `translateY(${f2(-24 * (1 - e) + 16 * (1 - ramp(q, 0, 0.12)))}px)`;
    const b = ramp(q, 0.62, 0.76);
    capB.style.opacity = b.toFixed(3);
    capB.style.transform = `translateY(${f2(28 * (1 - b))}px)`;

    const bl = ramp(q, 0.72, 0.86);
    halo.style.opacity = bl.toFixed(3);
    halo.style.transform = `translate3d(${f2(geo.cx)}px, ${f2(geo.top + geo.fh * 0.18)}px, 0)`;
    petals.style.opacity = ramp(q, 0.76, 0.88).toFixed(3);
    castL.style.opacity = castR.style.opacity = (1 - 0.7 * ramp(q, 0.5, 0.75)).toFixed(3);
    mandala.style.transform = `rotate(${(q * 120 + (still.matches ? 0 : t * 2)).toFixed(2)}deg) scale(${(0.9 + 0.2 * q).toFixed(3)})`;

    if (running) requestAnimationFrame(frameTick);
  }

  function start() { if (!running) { running = true; last = 0; requestAnimationFrame(frameTick); } }
  const storyWatch = new IntersectionObserver((es) => {
    for (const en of es) { if (en.isIntersecting) start(); else running = false; }
  }, { rootMargin: "200px 0px" });
  storyWatch.observe(story);
  const stageObserver = new ResizeObserver(() => { measure(); });
  stageObserver.observe(stage);
  window.addEventListener("load", measure);
  measure();
  frameTick(performance.now());

  /* ---------- Countdown ---------- */
  {
    const c = data.countdownTo || {};
    const goal = new Date(Number(c.year) || 2027, (Number(c.month) || 1) - 1, Number(c.day) || 23);
    const two = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const s = Math.floor(Math.max(0, goal - new Date()) / 1000);
      $("cD").textContent = String(Math.floor(s / 86400));
      $("cH").textContent = two(Math.floor((s % 86400) / 3600));
      $("cM").textContent = two(Math.floor((s % 3600) / 60));
      $("cS").textContent = two(s % 60);
    };
    tick();
    setInterval(tick, 1000);
  }
}
