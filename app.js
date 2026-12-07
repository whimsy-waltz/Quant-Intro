/* ==========================================================================
   QUANT PRIMER — Beginner's Competition Guide Interactive Scripts
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. DETERMINISTIC PRNG (Mulberry32 + Box-Muller Standard Normal)
     ------------------------------------------------------------------------ */
  function createRng(seed) {
    let s = seed >>> 0;
    const uniform = function () {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    const normal = function () {
      if (spare !== null) {
        const val = spare;
        spare = null;
        return val;
      }
      let u = 0;
      while (u <= 1e-12) u = uniform();
      const v = uniform();
      const mag = Math.sqrt(-2.0 * Math.log(u));
      spare = mag * Math.sin(2.0 * Math.PI * v);
      return mag * Math.cos(2.0 * Math.PI * v);
    };
    return { uniform, normal };
  }

  /* ------------------------------------------------------------------------
     2. THEME MANAGEMENT & CANVAS HELPERS
     ------------------------------------------------------------------------ */
  const htmlEl = document.documentElement;
  const themeToggleBtn = document.getElementById('themeToggle');
  const themeLabelEl = document.getElementById('themeLabel');

  function getPalette() {
    const isDark = htmlEl.getAttribute('data-theme') === 'dark';
    if (isDark) {
      return {
        isDark: true,
        bg: '#0b0e12',
        surface: '#141921',
        grid: 'rgba(255, 255, 255, 0.065)',
        axis: 'rgba(255, 255, 255, 0.16)',
        ink: '#edf1f5',
        muted: '#7a8594',
        accent: '#2dd4bf',
        accentText: '#061311',
        accentFill: 'rgba(45, 212, 191, 0.16)',
        blue: '#60a5fa',
        blueFill: 'rgba(96, 165, 250, 0.13)',
        amber: '#fbbf24',
        amberFill: 'rgba(251, 191, 36, 0.14)',
        danger: '#fb7185',
        dangerFill: 'rgba(251, 113, 133, 0.24)',
        pathSample: 'rgba(162, 172, 184, 0.20)'
      };
    }
    return {
      isDark: false,
      bg: '#faf9f5',
      surface: '#ffffff',
      grid: 'rgba(18, 21, 24, 0.065)',
      axis: 'rgba(18, 21, 24, 0.16)',
      ink: '#121518',
      muted: '#6e757d',
      accent: '#0d5c4b',
      accentText: '#ffffff',
      accentFill: 'rgba(13, 92, 75, 0.14)',
      blue: '#1d4ed8',
      blueFill: 'rgba(29, 78, 216, 0.10)',
      amber: '#b45309',
      amberFill: 'rgba(180, 83, 9, 0.12)',
      danger: '#be123c',
      dangerFill: 'rgba(190, 18, 60, 0.18)',
      pathSample: 'rgba(67, 73, 80, 0.17)'
    };
  }

  function applyTheme(theme) {
    htmlEl.setAttribute('data-theme', theme);
    if (themeLabelEl) {
      themeLabelEl.textContent = theme === 'dark' ? 'Editorial' : 'Terminal';
    }
    try {
      localStorage.setItem('qp_theme', theme);
    } catch (_) {}
    redrawAllCanvases();
  }

  (function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem('qp_theme');
    } catch (_) {}
    if (saved === 'dark' || saved === 'light') {
      htmlEl.setAttribute('data-theme', saved);
      if (themeLabelEl) {
        themeLabelEl.textContent = saved === 'dark' ? 'Editorial' : 'Terminal';
      }
    }
  })();

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function () {
      const next = htmlEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const width = Math.max(Math.floor(rect.width), 240);
    const height = Math.max(Math.floor(rect.height), 140);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, w: width, h: height };
  }

  /* Draw numbered circular annotation pin ① ② ③ directly on charts */
  function drawPin(ctx, x, y, num, bgColor, textColor, label) {
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.strokeStyle = textColor === '#ffffff' ? 'rgba(255,255,255,0.85)' : 'rgba(11,14,18,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), x, y + 0.5);

    if (label) {
      ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = bgColor;
      ctx.textAlign = x > 420 ? 'right' : 'left';
      const offsetX = x > 420 ? -15 : 15;
      ctx.fillText(label, x + offsetX, y);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     3. NAVIGATION SCROLL-SPY
     ------------------------------------------------------------------------ */
  const navLinks = Array.from(document.querySelectorAll('.nav-link[data-section]'));
  const observedSections = navLinks
    .map((link) => document.getElementById(link.getAttribute('data-section')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && observedSections.length) {
    const spyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((lnk) => {
              lnk.classList.toggle('active', lnk.getAttribute('data-section') === id);
            });
          }
        });
      },
      { rootMargin: '-22% 0px -65% 0px', threshold: 0 }
    );
    observedSections.forEach((sec) => spyObserver.observe(sec));
  }

  /* ------------------------------------------------------------------------
     4. HERO: THREE WAYS PRICES MOVE
     ------------------------------------------------------------------------ */
  const heroState = {
    process: 'gbm',
    seed: 104729,
    paths: [],
    meanPath: [],
    upperBand: [],
    lowerBand: []
  };

  const HERO_META = {
    gbm: {
      formula: 'Next Price ≈ Current Price + Steady Upward Push + Daily Random Noise',
      desc: 'Each grey line is a possible future path starting at $100, while the teal line is the average. Even in a healthy uptrend, individual paths wiggle wildly along the way.'
    },
    ou: {
      formula: 'Next Price ≈ Current Price + Rubber-Band Pull Toward $100 + Random Noise',
      desc: 'Whenever price stretches too far above or below $100, buyers or sellers pull it back toward fair value. Mean-reversion strategies look for these stretches.'
    },
    jump: {
      formula: 'Next Price ≈ Normal Daily Wiggle + Rare Sudden Crash / News Shock',
      desc: 'Markets can look calm for months before suddenly dropping 8% in a single day. That is why strict risk limits and position sizing matter more than predictions.'
    }
  };

  function generateHeroPaths() {
    const rng = createRng(heroState.seed);
    const nPaths = 24;
    const steps = 150;
    const dt = 1 / 252;
    const paths = [];

    for (let p = 0; p < nPaths; p++) {
      const arr = new Array(steps);
      arr[0] = 100;
      for (let t = 1; t < steps; t++) {
        const z = rng.normal();
        const prev = arr[t - 1];
        if (heroState.process === 'gbm') {
          arr[t] = prev * Math.exp((0.12 - 0.5 * 0.21 * 0.21) * dt + 0.21 * Math.sqrt(dt) * z);
        } else if (heroState.process === 'ou') {
          arr[t] = prev + 9.5 * (100 - prev) * dt + 17.5 * Math.sqrt(dt) * z;
        } else {
          let jump = 0;
          if (rng.uniform() < 4.5 * dt) {
            jump = -0.05 + 0.055 * rng.normal();
          }
          arr[t] = prev * Math.exp((0.08 - 0.5 * 0.16 * 0.16) * dt + 0.16 * Math.sqrt(dt) * z + jump);
        }
      }
      paths.push(arr);
    }

    const meanPath = new Array(steps);
    const upperBand = new Array(steps);
    const lowerBand = new Array(steps);

    for (let t = 0; t < steps; t++) {
      let sum = 0;
      for (let p = 0; p < nPaths; p++) sum += paths[p][t];
      const m = sum / nPaths;
      let vSum = 0;
      for (let p = 0; p < nPaths; p++) {
        const d = paths[p][t] - m;
        vSum += d * d;
      }
      const sd = Math.sqrt(vSum / nPaths);
      meanPath[t] = m;
      upperBand[t] = m + sd;
      lowerBand[t] = m - sd;
    }

    heroState.paths = paths;
    heroState.meanPath = meanPath;
    heroState.upperBand = upperBand;
    heroState.lowerBand = lowerBand;
  }

  function drawHeroCanvas() {
    const canvas = document.getElementById('heroMonteCarloCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const pad = { top: 18, right: 52, bottom: 26, left: 16 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    const steps = heroState.meanPath.length;

    let minY = Infinity;
    let maxY = -Infinity;
    heroState.paths.forEach((p) => {
      for (let i = 0; i < p.length; i++) {
        if (p[i] < minY) minY = p[i];
        if (p[i] > maxY) maxY = p[i];
      }
    });
    const marginY = (maxY - minY) * 0.08 || 5;
    minY -= marginY;
    maxY += marginY;

    const xOf = (i) => pad.left + (i / (steps - 1)) * cw;
    const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
      const val = minY + ((maxY - minY) * k) / 4;
      const y = yOf(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
    }

    ctx.fillStyle = pal.accentFill;
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const x = xOf(i);
      const y = yOf(heroState.upperBand[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps - 1; i >= 0; i--) {
      ctx.lineTo(xOf(i), yOf(heroState.lowerBand[i]));
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.pathSample;
    ctx.lineWidth = 1;
    heroState.paths.forEach((path, idx) => {
      if (idx === 0) return;
      ctx.beginPath();
      for (let i = 0; i < steps; i++) {
        const x = xOf(i);
        const y = yOf(path[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    ctx.strokeStyle = pal.blue;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const x = xOf(i);
      const y = yOf(heroState.paths[0][i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const x = xOf(i);
      const y = yOf(heroState.meanPath[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.fillText('Day 0 ($100)', pad.left, h - 10);
    ctx.fillText('Blue = 1 Sample Path  |  Teal = Average Path', pad.left + 95, h - 10);
  }

  generateHeroPaths();

  document.querySelectorAll('.hero-visual-card .seg-btn[data-process]').forEach((btn) => {
    btn.addEventListener('click', function () {
      heroState.process = btn.getAttribute('data-process');
      document
        .querySelectorAll('.hero-visual-card .seg-btn[data-process]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      const meta = HERO_META[heroState.process];
      if (meta) {
        document.getElementById('heroSdeFormula').textContent = meta.formula;
        document.getElementById('heroProcessDesc').textContent = meta.desc;
      }
      generateHeroPaths();
      drawHeroCanvas();
    });
  });

  const btnResimHero = document.getElementById('btnResimHero');
  if (btnResimHero) {
    btnResimHero.addEventListener('click', function () {
      heroState.seed += 7919;
      generateHeroPaths();
      drawHeroCanvas();
    });
  }

  /* ------------------------------------------------------------------------
     5. SECTION 01: ANNOTATED TREND CASE STUDIES (#trendCaseCanvas)
     ------------------------------------------------------------------------ */
  const trendState = {
    tcase: 'uptrend'
  };

  const TREND_CASES = {
    uptrend: {
      title: 'Case 1: How a Healthy Uptrend Moves in Higher Highs & Higher Lows',
      steps: [
        '<strong>Impulse Surge:</strong> Price breaks out from $100 to $114 as new buyers step in aggressively.',
        '<strong>Healthy Pullback (Higher Low):</strong> Short-term traders take profit, dipping price to $109—crucially staying well above the old $100 floor.',
        '<strong>Trend Continuation (Higher High):</strong> Fresh buying pushes past the $114 peak to $126, confirming the upward staircase is intact.'
      ],
      build: function () {
        const rng = createRng(1112);
        const pts = [];
        for (let i = 0; i < 100; i++) {
          let base = 100;
          if (i < 18) base = 100 + (i / 18) * 1.5;
          else if (i < 38) base = 101.5 + ((i - 18) / 20) * 12.5;
          else if (i < 54) base = 114 - ((i - 38) / 16) * 5.0;
          else if (i < 82) base = 109 + ((i - 54) / 28) * 17.0;
          else base = 126 - ((i - 82) / 18) * 2.5;
          pts.push(base + rng.normal() * 0.55);
        }
        return {
          pts,
          guides: [
            { y: 100, label: 'Start Floor ($100)', style: 'muted' },
            { y: 114, label: 'First Peak ($114)', style: 'amber' }
          ],
          pins: [
            { idx: 37, num: 1, type: 'accent', label: '1st Peak ($114)' },
            { idx: 53, num: 2, type: 'amber', label: 'Higher Low ($109)' },
            { idx: 81, num: 3, type: 'accent', label: 'New High ($126)' }
          ]
        };
      }
    },
    reversal: {
      title: 'Case 2: Trend Exhaustion & Structural Breakdown',
      steps: [
        '<strong>Peak Momentum:</strong> Price reaches $122 after a strong rally, attracting late excited buyers.',
        '<strong>Failed Breakout (Lower High):</strong> Buyers try to rally again, but stall early at $118—unable to beat the $122 peak.',
        '<strong>Floor Breaks (Downtrend Begins):</strong> Price drops below the prior $112 pullback floor, confirming the uptrend is broken.'
      ],
      build: function () {
        const rng = createRng(2223);
        const pts = [];
        for (let i = 0; i < 100; i++) {
          let base = 100;
          if (i < 34) base = 100 + (i / 34) * 22.0;
          else if (i < 48) base = 122 - ((i - 34) / 14) * 10.0;
          else if (i < 63) base = 112 + ((i - 48) / 15) * 6.0;
          else base = 118 - ((i - 63) / 37) * 18.0;
          pts.push(base + rng.normal() * 0.6);
        }
        return {
          pts,
          guides: [
            { y: 122, label: 'All-Time Peak ($122)', style: 'accent' },
            { y: 112, label: 'Support Floor ($112)', style: 'danger' }
          ],
          pins: [
            { idx: 34, num: 1, type: 'accent', label: 'Peak ($122)' },
            { idx: 62, num: 2, type: 'amber', label: 'Lower High ($118)' },
            { idx: 76, num: 3, type: 'danger', label: 'Floor Broken (<$112)' }
          ]
        };
      }
    },
    whipsaw: {
      title: 'Case 3: Sideways Chop & The Whipsaw Fakeout Trap',
      steps: [
        '<strong>Fake Upside Breakout:</strong> Price pokes slightly above the $104 ceiling, tricking trend bots into buying.',
        '<strong>Instant Snapback (Whipsaw):</strong> There is no real buying crowd—price reverses immediately back down to $96, stopping out buyers at a loss.',
        '<strong>Range Continues:</strong> Price keeps ping-ponging inside $96–$104, teaching why you need a range filter or volume confirmation.'
      ],
      build: function () {
        const rng = createRng(3334);
        const pts = [];
        for (let i = 0; i < 100; i++) {
          let base = 100 + Math.sin(i / 6.2) * 3.8;
          if (i >= 24 && i <= 32) base += 2.6 * Math.sin(((i - 24) / 8) * Math.PI);
          if (i >= 56 && i <= 65) base -= 2.4 * Math.sin(((i - 56) / 9) * Math.PI);
          pts.push(base + rng.normal() * 0.45);
        }
        return {
          pts,
          guides: [
            { y: 104, label: 'Range Ceiling ($104)', style: 'amber' },
            { y: 96, label: 'Range Floor ($96)', style: 'amber' }
          ],
          pins: [
            { idx: 28, num: 1, type: 'danger', label: 'Fake Breakout!' },
            { idx: 44, num: 2, type: 'amber', label: 'Snapback Loss' },
            { idx: 78, num: 3, type: 'accent', label: 'Stuck in Box' }
          ]
        };
      }
    }
  };

  function drawTrendCaseCanvas() {
    const canvas = document.getElementById('trendCaseCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const spec = TREND_CASES[trendState.tcase];
    const data = spec.build();
    const pts = data.pts;
    const n = pts.length;

    const pad = { top: 24, right: 64, bottom: 26, left: 16 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    let minY = Math.min(...pts);
    let maxY = Math.max(...pts);
    data.guides.forEach((g) => {
      minY = Math.min(minY, g.y);
      maxY = Math.max(maxY, g.y);
    });
    const m = (maxY - minY) * 0.14 || 3;
    minY -= m;
    maxY += m;

    const xOf = (i) => pad.left + (i / (n - 1)) * cw;
    const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
      const val = minY + ((maxY - minY) * k) / 4;
      const y = yOf(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
    }

    // Horizontal structural guide lines
    data.guides.forEach((g) => {
      const gy = yOf(g.y);
      const col = g.style === 'danger' ? pal.danger : g.style === 'amber' ? pal.amber : g.style === 'accent' ? pal.accent : pal.muted;
      ctx.strokeStyle = col;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col;
      ctx.fillText(g.label, pad.left + 8, gy - 9);
    });

    // Price Curve
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xOf(i);
      const y = yOf(pts[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Pins
    data.pins.forEach((p) => {
      const px = xOf(p.idx);
      const py = yOf(pts[p.idx]);
      const bg = p.type === 'danger' ? pal.danger : p.type === 'amber' ? pal.amber : pal.accent;
      const tc = p.type === 'accent' ? pal.accentText : '#ffffff';
      drawPin(ctx, px, py, p.num, bg, tc, p.label);
    });

    // Update walkthrough DOM
    document.getElementById('tcTitle').textContent = spec.title;
    document.getElementById('tcStep1').innerHTML = spec.steps[0];
    document.getElementById('tcStep2').innerHTML = spec.steps[1];
    document.getElementById('tcStep3').innerHTML = spec.steps[2];
  }

  document.querySelectorAll('#trendCaseTabs .seg-btn[data-tcase]').forEach((btn) => {
    btn.addEventListener('click', function () {
      trendState.tcase = btn.getAttribute('data-tcase');
      document
        .querySelectorAll('#trendCaseTabs .seg-btn[data-tcase]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      drawTrendCaseCanvas();
    });
  });

  /* ------------------------------------------------------------------------
     6. SECTION 02: MULTI-REGIME MARKET TIMELINE EXPLORER
     ------------------------------------------------------------------------ */
  const regimeState = {
    activeFilter: 'all',
    prices: [],
    rvol: [],
    segments: [
      { key: 'bull', label: 'I. Calm Uptrend', start: 0, end: 159, color: '#10b981' },
      { key: 'range', label: 'II. Calm Sideways', start: 160, end: 309, color: '#3b82f6' },
      { key: 'crisis', label: 'III. Panic Crash', start: 310, end: 429, color: '#ef4444' },
      { key: 'chop', label: 'IV. Wild Chop', start: 430, end: 579, color: '#f59e0b' }
    ]
  };

  (function buildRegimeSeries() {
    const rng = createRng(88231);
    const total = 580;
    const prices = new Array(total);
    const rets = new Array(total).fill(0);
    prices[0] = 100;

    for (let i = 1; i < total; i++) {
      const z = rng.normal();
      let r = 0;
      if (i <= 159) r = 0.0014 + 0.0072 * z;
      else if (i <= 309) {
        const anchor = prices[159];
        r = 0.08 * ((anchor - prices[i - 1]) / anchor) + 0.0058 * z;
      } else if (i <= 429) r = -0.0036 + 0.0255 * z;
      else r = 0.0007 + Math.sin((i - 430) / 8.0) * 0.0045 + 0.0185 * z;
      rets[i] = r;
      prices[i] = Math.max(prices[i - 1] * (1 + r), 30);
    }

    const rvol = new Array(total).fill(10);
    const win = 20;
    for (let i = 1; i < total; i++) {
      const st = Math.max(1, i - win + 1);
      const cnt = i - st + 1;
      let m = 0;
      for (let j = st; j <= i; j++) m += rets[j];
      m /= cnt;
      let v = 0;
      for (let j = st; j <= i; j++) {
        const d = rets[j] - m;
        v += d * d;
      }
      rvol[i] = Math.sqrt(v / cnt) * Math.sqrt(252) * 100;
    }

    regimeState.prices = prices;
    regimeState.rvol = rvol;
  })();

  function drawRegimeCanvas() {
    const canvas = document.getElementById('regimeCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const P = regimeState.prices;
    const V = regimeState.rvol;
    const n = P.length;

    const pad = { top: 24, right: 54, bottom: 20, left: 16 };
    const totalH = h - pad.top - pad.bottom;
    const topH = Math.floor(totalH * 0.65);
    const gap = 16;
    const botTop = pad.top + topH + gap;
    const botH = totalH - topH - gap;
    const cw = w - pad.left - pad.right;

    const minP = Math.min(...P) * 0.95;
    const maxP = Math.max(...P) * 1.04;
    const maxV = Math.max(...V) * 1.1;

    const xOf = (i) => pad.left + (i / (n - 1)) * cw;
    const yTop = (v) => pad.top + (1 - (v - minP) / (maxP - minP)) * topH;
    const yBot = (v) => botTop + (1 - v / maxV) * botH;

    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    regimeState.segments.forEach((seg) => {
      const x1 = xOf(seg.start);
      const x2 = xOf(seg.end);
      const isFocused = regimeState.activeFilter === 'all' || regimeState.activeFilter === seg.key;
      ctx.fillStyle = seg.color;
      ctx.globalAlpha = isFocused ? (pal.isDark ? 0.13 : 0.10) : 0.025;
      ctx.fillRect(x1, pad.top, x2 - x1, totalH);

      ctx.globalAlpha = isFocused ? 0.95 : 0.35;
      ctx.fillStyle = seg.color;
      ctx.textAlign = 'left';
      ctx.fillText(seg.label, x1 + 6, pad.top - 9);
      ctx.globalAlpha = 1;
    });

    ctx.font = '10.5px "JetBrains Mono", monospace';
    for (let k = 0; k <= 3; k++) {
      const val = minP + ((maxP - minP) * k) / 3;
      const y = yTop(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
    }

    regimeState.segments.forEach((seg) => {
      const isFocused = regimeState.activeFilter === 'all' || regimeState.activeFilter === seg.key;
      ctx.strokeStyle = isFocused ? pal.ink : pal.muted;
      ctx.globalAlpha = isFocused ? 1 : 0.3;
      ctx.lineWidth = isFocused ? 2.0 : 1.2;
      ctx.beginPath();
      const s = Math.max(0, seg.start - 1);
      for (let i = s; i <= seg.end; i++) {
        const x = xOf(i);
        const y = yTop(P[i]);
        if (i === s) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    ctx.strokeStyle = pal.axis;
    ctx.beginPath();
    ctx.moveTo(pad.left, botTop - 6);
    ctx.lineTo(w - pad.right, botTop - 6);
    ctx.stroke();

    const yThresh = yBot(22);
    ctx.strokeStyle = pal.danger;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yThresh);
    ctx.lineTo(w - pad.right, yThresh);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.danger;
    ctx.fillText('22% Alarm', w - pad.right + 4, yThresh);

    ctx.strokeStyle = pal.amber;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xOf(i);
      const y = yBot(V[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.fillText('20-DAY VOLATILITY METER (YEARLY %)', pad.left + 6, botTop + 10);
  }

  document.querySelectorAll('#regimeHighlightTabs .seg-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      const r = btn.getAttribute('data-regime');
      regimeState.activeFilter = r;
      document
        .querySelectorAll('#regimeHighlightTabs .seg-btn')
        .forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.regime-card[data-rcard]').forEach((card) => {
        const match = r === 'all' || card.getAttribute('data-rcard') === r;
        card.classList.toggle('active-regime', match);
      });
      drawRegimeCanvas();
    });
  });

  /* ------------------------------------------------------------------------
     7. SECTION 03: ANNOTATED INDICATOR CASE STUDIES (#indicatorCanvas)
     ------------------------------------------------------------------------ */
  const indState = {
    icase: 'ema_trend',
    windowN: 20,
    hoverIndex: null,
    series: null
  };

  const IND_CASE_META = {
    ema_trend: {
      title: 'Case 1: How EMA Crossovers & MACD Catch a Sustained Trend',
      steps: [
        '<strong>Fast EMA Crosses Above Slow EMA:</strong> After a quiet base, buyers push price up. Fast EMA overtakes Slow EMA and MACD Histogram flips positive—signaling an early uptrend entry.',
        '<strong>Riding Through a Mid-Trend Dip:</strong> Price dips briefly, scaring naive traders. Notice Slow EMA keeps rising and stays below Fast EMA—holding you safely in the winning trend.',
        '<strong>Bearish Crossover Exit:</strong> Momentum fades (MACD shrinks below zero) and Fast EMA drops below Slow EMA—triggering a disciplined exit before larger losses.'
      ]
    },
    bb_meanrev: {
      title: 'Case 2: How Bollinger Z-Score Catches Oversold & Overbought Range Bounces',
      steps: [
        '<strong>Oversold Panic Stretch (Z &lt; −2.0):</strong> Inside a flat range around $100, a quick selloff pushes price below the Lower Band (bottom Z-Score hits −2.2σ)—signaling a buy bounce.',
        '<strong>Snapback to Fair Value:</strong> Price rebounds cleanly back to the middle SMA($100) baseline where the mean-reversion trade takes profit.',
        '<strong>Overbought Stretch (Z &gt; +2.0):</strong> Excited buying pushes price above the Upper Band (Z &gt; +2.0σ), setting up a reversal fade back toward $100.'
      ]
    },
    squeeze_breakout: {
      title: 'Case 3: How a Bollinger Squeeze + Relative Volume (RVOL) Catches a Breakout',
      steps: [
        '<strong>Quiet Compression Squeeze:</strong> Look at bars 40–85—the Upper and Lower Bollinger Bands pinch super tight as daily price swings go dead quiet.',
        '<strong>Breakout Backed by 3.2× RVOL:</strong> Price bursts above the Upper Band AND bottom Relative Volume jumps well above 1.8×—proving a real crowd is pushing the move!',
        '<strong>Trend Expansion:</strong> Unlike fake breakouts on weak volume, high RVOL launch carries price smoothly from $102 up to $130+.'
      ]
    },
    atr_crash: {
      title: 'Case 4: Why RSI Traps Dip-Buyers in a Crash—While ATR Saves Your Account',
      steps: [
        '<strong>The RSI &lt; 28 Trap:</strong> Early in the selloff, RSI drops below 28 ("oversold!"). Naive traders buy—and lose another 20% as the crash continues!',
        '<strong>ATR Surges 3× Higher:</strong> Meanwhile, the bottom ATR% meter jumps from 1.2% to 3.8%, warning that market personality shifted into a Panic Crash.',
        '<strong>Inverse-ATR Sizing Saves You:</strong> Using <code>Size ∝ 1 / ATR</code> automatically shrinks position size by ~67%, keeping drawdowns small.'
      ]
    }
  };

  function buildIndicatorCaseData(icase) {
    const n = 150;
    const P = new Array(n);
    const H = new Array(n);
    const L = new Array(n);
    const V = new Array(n);
    const rng = createRng(icase === 'ema_trend' ? 7101 : icase === 'bb_meanrev' ? 7202 : icase === 'squeeze_breakout' ? 7303 : 7404);

    for (let i = 0; i < n; i++) {
      let base = 100;
      let vol = 1000;
      let spread = 0.7;

      if (icase === 'ema_trend') {
        if (i < 26) base = 100 + Math.sin(i / 4) * 1.1;
        else if (i < 66) base = 100 + ((i - 26) / 40) * 18;
        else if (i < 79) base = 118 - ((i - 66) / 13) * 4.2;
        else if (i < 114) base = 113.8 + ((i - 79) / 35) * 15.2;
        else base = 129 - ((i - 114) / 36) * 12.0;
        base += rng.normal() * 0.55;
        vol = 1000 + rng.uniform() * 400;
      } else if (icase === 'bb_meanrev') {
        base = 100 + Math.sin(i / 7.5) * 3.6 + rng.normal() * 0.6;
        if (i >= 36 && i <= 40) base -= 3.2; // clear -2σ dip
        if (i >= 81 && i <= 85) base += 3.1; // clear +2σ spike
        vol = 950 + rng.uniform() * 350;
      } else if (icase === 'squeeze_breakout') {
        if (i < 35) {
          base = 100 + Math.sin(i / 4.5) * 2.2 + rng.normal() * 0.55;
          vol = 1000 + rng.uniform() * 350;
        } else if (i < 86) {
          // Ultra-tight quiet squeeze
          base = 100 + Math.sin(i / 5.0) * 0.55 + rng.normal() * 0.25;
          spread = 0.28;
          vol = 700 + rng.uniform() * 200;
        } else {
          // Explosive high-volume breakout
          base = 100.5 + ((i - 86) / 64) * 31.0 + rng.normal() * 0.75;
          spread = 1.15;
          vol = i >= 87 && i <= 98 ? 2900 + rng.uniform() * 800 : 1550 + rng.uniform() * 450;
        }
      } else {
        // atr_crash: calm uptrend then sudden crash
        if (i < 65) {
          base = 100 + (i / 65) * 14.0 + rng.normal() * 0.48;
          spread = 0.55;
        } else {
          base = 114 - ((i - 65) / 85) * 34.0 + rng.normal() * 1.45;
          spread = 2.05;
        }
        vol = i >= 65 ? 2100 + rng.uniform() * 800 : 950 + rng.uniform() * 300;
      }

      P[i] = Math.max(40, base);
      H[i] = P[i] + spread * (0.6 + rng.uniform() * 0.7);
      L[i] = P[i] - spread * (0.6 + rng.uniform() * 0.7);
      V[i] = vol;
    }

    return { P, H, L, V };
  }

  function computeCaseIndicators(data, N) {
    const { P, H, L, V } = data;
    const n = P.length;

    const sma = new Array(n);
    const upper = new Array(n);
    const lower = new Array(n);
    const zscore = new Array(n).fill(0);

    const nFast = Math.max(4, Math.round(N * 0.5));
    const nSlow = Math.max(10, Math.round(N * 1.45));
    const emaFast = new Array(n);
    const emaSlow = new Array(n);
    const aF = 2 / (nFast + 1);
    const aS = 2 / (nSlow + 1);
    emaFast[0] = P[0];
    emaSlow[0] = P[0];

    // MACD
    const macdHist = new Array(n).fill(0);
    const aM1 = 2 / (Math.max(4, Math.round(N * 0.6)) + 1);
    const aM2 = 2 / (Math.max(8, Math.round(N * 1.3)) + 1);
    const aSig = 2 / (Math.max(3, Math.round(N * 0.45)) + 1);
    let em1 = P[0];
    let em2 = P[0];
    let msig = 0;

    for (let i = 0; i < n; i++) {
      if (i > 0) {
        emaFast[i] = aF * P[i] + (1 - aF) * emaFast[i - 1];
        emaSlow[i] = aS * P[i] + (1 - aS) * emaSlow[i - 1];
        em1 = aM1 * P[i] + (1 - aM1) * em1;
        em2 = aM2 * P[i] + (1 - aM2) * em2;
        const mLine = em1 - em2;
        msig = aSig * mLine + (1 - aSig) * msig;
        macdHist[i] = mLine - msig;
      }

      const st = Math.max(0, i - N + 1);
      const cnt = i - st + 1;
      let sum = 0;
      for (let j = st; j <= i; j++) sum += P[j];
      const mean = sum / cnt;
      sma[i] = mean;

      let vSum = 0;
      for (let j = st; j <= i; j++) {
        const d = P[j] - mean;
        vSum += d * d;
      }
      const sd = Math.sqrt(vSum / cnt) || 1e-6;
      upper[i] = mean + 2.0 * sd;
      lower[i] = mean - 2.0 * sd;
      zscore[i] = cnt >= 4 ? (P[i] - mean) / sd : 0;
    }

    // Wilder RSI
    const rsi = new Array(n).fill(50);
    let ag = 0;
    let al = 0;
    const rsiN = Math.max(6, Math.round(N * 0.7));
    for (let i = 1; i < n; i++) {
      const chg = P[i] - P[i - 1];
      const g = chg > 0 ? chg : 0;
      const l = chg < 0 ? -chg : 0;
      if (i <= rsiN) {
        ag += g / rsiN;
        al += l / rsiN;
      } else {
        ag = (ag * (rsiN - 1) + g) / rsiN;
        al = (al * (rsiN - 1) + l) / rsiN;
      }
      const rs = al < 1e-8 ? 100 : ag / al;
      rsi[i] = 100 - 100 / (1 + rs);
    }

    // ATR%
    const atrPct = new Array(n).fill(0);
    let pAtr = H[0] - L[0];
    atrPct[0] = (pAtr / P[0]) * 100;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(H[i] - L[i], Math.abs(H[i] - P[i - 1]), Math.abs(L[i] - P[i - 1]));
      pAtr = (pAtr * (N - 1) + tr) / N;
      atrPct[i] = (pAtr / P[i]) * 100;
    }

    // RVOL
    const rvol = new Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      const st = Math.max(0, i - N + 1);
      let vSum = 0;
      for (let j = st; j <= i; j++) vSum += V[j];
      const avgV = vSum / (i - st + 1);
      rvol[i] = avgV > 0 ? V[i] / avgV : 1;
    }

    return { sma, upper, lower, zscore, emaFast, emaSlow, macdHist, rsi, atrPct, rvol };
  }

  function drawIndicatorCanvas() {
    const canvas = document.getElementById('indicatorCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const raw = buildIndicatorCaseData(indState.icase);
    const ind = computeCaseIndicators(raw, indState.windowN);
    const P = raw.P;
    const n = P.length;
    const ic = indState.icase;

    const pad = { top: 20, right: 56, bottom: 22, left: 16 };
    const totalH = h - pad.top - pad.bottom;
    const topH = Math.floor(totalH * 0.62);
    const gapH = 18;
    const botTop = pad.top + topH + gapH;
    const botH = totalH - topH - gapH;
    const cw = w - pad.left - pad.right;

    let minP = Math.min(...P);
    let maxP = Math.max(...P);
    if (ic === 'bb_meanrev' || ic === 'squeeze_breakout') {
      minP = Math.min(minP, ...ind.lower);
      maxP = Math.max(maxP, ...ind.upper);
    } else {
      minP = Math.min(minP, ...ind.emaSlow);
      maxP = Math.max(maxP, ...ind.emaSlow);
    }
    const padP = (maxP - minP) * 0.08 || 2;
    minP -= padP;
    maxP += padP;

    const xOf = (i) => pad.left + (i / (n - 1)) * cw;
    const yTop = (v) => pad.top + (1 - (v - minP) / (maxP - minP)) * topH;

    // Shaded Squeeze Region for Case 3
    if (ic === 'squeeze_breakout') {
      ctx.fillStyle = pal.amberFill;
      ctx.fillRect(xOf(38), pad.top, xOf(85) - xOf(38), topH);
      ctx.fillStyle = pal.amber;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText('TIGHT SQUEEZE ZONE', xOf(41), pad.top + 12);
    }

    // Top Grid
    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 3; k++) {
      const val = minP + ((maxP - minP) * k) / 3;
      const y = yTop(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
    }

    // Top Overlays depending on case
    if (ic === 'bb_meanrev' || ic === 'squeeze_breakout') {
      ctx.fillStyle = pal.blueFill;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yTop(ind.upper[i]));
        else ctx.lineTo(xOf(i), yTop(ind.upper[i]));
      }
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(xOf(i), yTop(ind.lower[i]));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pal.blue;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 1.2;
      ['upper', 'lower'].forEach((k) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          if (i === 0) ctx.moveTo(xOf(i), yTop(ind[k][i]));
          else ctx.lineTo(xOf(i), yTop(ind[k][i]));
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      ctx.strokeStyle = pal.amber;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yTop(ind.sma[i]));
        else ctx.lineTo(xOf(i), yTop(ind.sma[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Fast EMA & Slow EMA
      ctx.strokeStyle = pal.amber;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yTop(ind.emaSlow[i]));
        else ctx.lineTo(xOf(i), yTop(ind.emaSlow[i]));
      }
      ctx.stroke();

      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yTop(ind.emaFast[i]));
        else ctx.lineTo(xOf(i), yTop(ind.emaFast[i]));
      }
      ctx.stroke();
    }

    // Price Curve
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yTop(P[i]));
      else ctx.lineTo(xOf(i), yTop(P[i]));
    }
    ctx.stroke();

    // Separator Line
    ctx.strokeStyle = pal.axis;
    ctx.beginPath();
    ctx.moveTo(pad.left, botTop - 8);
    ctx.lineTo(w - pad.right, botTop - 8);
    ctx.stroke();

    // Bottom Indicator Panel by Case
    let hoverSubTxt = '';
    if (ic === 'ema_trend') {
      const mArr = ind.macdHist;
      const mAbs = Math.max(0.5, ...mArr.map(Math.abs)) * 1.15;
      const yB = (v) => botTop + (1 - (v + mAbs) / (2 * mAbs)) * botH;
      const yZ = yB(0);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, yZ);
      ctx.lineTo(w - pad.right, yZ);
      ctx.stroke();

      const bw = Math.max(1.8, (cw / n) * 0.65);
      for (let i = 0; i < n; i++) {
        const y = yB(mArr[i]);
        ctx.fillStyle = mArr[i] >= 0 ? pal.accent : pal.danger;
        ctx.globalAlpha = 0.82;
        ctx.fillRect(xOf(i) - bw / 2, Math.min(y, yZ), bw, Math.max(1, Math.abs(yZ - y)));
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.muted;
      ctx.fillText('MACD HISTOGRAM', pad.left + 6, botTop + 8);
      if (indState.hoverIndex !== null) hoverSubTxt = `MACD_H=${mArr[indState.hoverIndex].toFixed(2)}`;
    } else if (ic === 'bb_meanrev') {
      const zArr = ind.zscore;
      const yB = (v) => botTop + (1 - (v + 3.2) / 6.4) * botH;
      [2.0, 0, -2.0].forEach((lvl) => {
        const y = yB(lvl);
        ctx.strokeStyle = lvl === 0 ? pal.grid : pal.blue;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.muted;
        ctx.fillText((lvl > 0 ? '+' : '') + lvl + 'σ', w - pad.right + 6, y);
      });
      ctx.strokeStyle = pal.blue;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const y = yB(Math.max(-3.1, Math.min(3.1, zArr[i])));
        if (i === 0) ctx.moveTo(xOf(i), y);
        else ctx.lineTo(xOf(i), y);
      }
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('ROLLING Z-SCORE (±2σ TRIGGERS)', pad.left + 6, botTop + 8);
      if (indState.hoverIndex !== null) hoverSubTxt = `Z=${zArr[indState.hoverIndex].toFixed(2)}σ`;
    } else if (ic === 'squeeze_breakout') {
      const rArr = ind.rvol;
      const maxR = Math.max(3.5, ...rArr) * 1.1;
      const yB = (v) => botTop + (1 - v / maxR) * botH;
      const yThresh = yB(1.8);
      ctx.strokeStyle = pal.accent;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pad.left, yThresh);
      ctx.lineTo(w - pad.right, yThresh);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.accent;
      ctx.fillText('1.8× RVOL', w - pad.right + 4, yThresh);

      const bw = Math.max(1.8, (cw / n) * 0.68);
      const yBase = yB(0);
      for (let i = 0; i < n; i++) {
        const y = yB(rArr[i]);
        ctx.fillStyle = rArr[i] >= 1.8 ? pal.accent : pal.muted;
        ctx.globalAlpha = rArr[i] >= 1.8 ? 0.9 : 0.45;
        ctx.fillRect(xOf(i) - bw / 2, y, bw, Math.max(1, yBase - y));
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.muted;
      ctx.fillText('RELATIVE VOLUME (RVOL)', pad.left + 6, botTop + 8);
      if (indState.hoverIndex !== null) hoverSubTxt = `RVOL=${rArr[indState.hoverIndex].toFixed(2)}×`;
    } else {
      // atr_crash: ATR% curve + early RSI < 28 vertical warning
      const aArr = ind.atrPct;
      const maxA = Math.max(...aArr) * 1.15 || 5;
      const yB = (v) => botTop + (1 - v / maxA) * botH;
      ctx.strokeStyle = pal.danger;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const y = yB(aArr[i]);
        if (i === 0) ctx.moveTo(xOf(i), y);
        else ctx.lineTo(xOf(i), y);
      }
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('ATR % (DAILY VOLATILITY SURGES 3× IN CRASH)', pad.left + 6, botTop + 8);
      ctx.fillText(maxA.toFixed(1) + '%', w - pad.right + 6, yB(maxA * 0.9));
      if (indState.hoverIndex !== null) {
        hoverSubTxt = `ATR=${aArr[indState.hoverIndex].toFixed(2)}% | RSI=${ind.rsi[indState.hoverIndex].toFixed(0)}`;
      }
    }

    // Case Pins ① ② ③ on Price Graph
    if (ic === 'ema_trend') {
      drawPin(ctx, xOf(30), yTop(P[30]), 1, pal.accent, pal.accentText, 'Bullish Cross');
      drawPin(ctx, xOf(76), yTop(P[76]), 2, pal.amber, '#ffffff', 'Dip Holds Slow EMA');
      drawPin(ctx, xOf(124), yTop(P[124]), 3, pal.danger, '#ffffff', 'Bearish Exit');
    } else if (ic === 'bb_meanrev') {
      drawPin(ctx, xOf(38), yTop(P[38]), 1, pal.accent, pal.accentText, 'Buy Z < −2σ');
      drawPin(ctx, xOf(56), yTop(P[56]), 2, pal.amber, '#ffffff', 'Take Profit @ SMA');
      drawPin(ctx, xOf(83), yTop(P[83]), 3, pal.danger, '#ffffff', 'Fade Z > +2σ');
    } else if (ic === 'squeeze_breakout') {
      drawPin(ctx, xOf(62), yTop(P[62]), 1, pal.amber, '#ffffff', 'Tight Squeeze');
      drawPin(ctx, xOf(89), yTop(P[89]), 2, pal.accent, pal.accentText, 'Breakout + High RVOL');
      drawPin(ctx, xOf(134), yTop(P[134]), 3, pal.accent, pal.accentText, 'Trend Run');
    } else {
      drawPin(ctx, xOf(78), yTop(P[78]), 1, pal.danger, '#ffffff', 'RSI<28 Trap!');
      drawPin(ctx, xOf(96), yTop(P[96]), 2, pal.amber, '#ffffff', 'ATR Spikes 3×');
      drawPin(ctx, xOf(125), yTop(P[125]), 3, pal.accent, pal.accentText, '1/ATR Cuts Risk');
    }

    // Hover crosshair
    if (indState.hoverIndex !== null && indState.hoverIndex >= 0 && indState.hoverIndex < n) {
      const hi = indState.hoverIndex;
      const hx = xOf(hi);
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, h - pad.bottom);
      ctx.stroke();

      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.arc(hx, yTop(P[hi]), 3.8, 0, Math.PI * 2);
      ctx.fill();

      const readoutEl = document.getElementById('indHoverReadout');
      if (readoutEl) {
        readoutEl.textContent = `Bar ${hi} | Price $${P[hi].toFixed(2)} | ${hoverSubTxt}`;
      }
    }

    // Sync Walkthrough Text
    const meta = IND_CASE_META[ic];
    if (meta) {
      document.getElementById('indCaseTitle').textContent = meta.title;
      document.getElementById('indStep1').innerHTML = meta.steps[0];
      document.getElementById('indStep2').innerHTML = meta.steps[1];
      document.getElementById('indStep3').innerHTML = meta.steps[2];
    }
  }

  document.querySelectorAll('#indCaseSelector .seg-btn[data-icase]').forEach((btn) => {
    btn.addEventListener('click', function () {
      indState.icase = btn.getAttribute('data-icase');
      document
        .querySelectorAll('#indCaseSelector .seg-btn[data-icase]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      drawIndicatorCanvas();
    });
  });

  const indWindowSlider = document.getElementById('indWindowSlider');
  if (indWindowSlider) {
    indWindowSlider.addEventListener('input', function () {
      indState.windowN = parseInt(indWindowSlider.value, 10);
      document.getElementById('indWindowVal').textContent = indState.windowN + ' bars';
      drawIndicatorCanvas();
    });
  }

  const indCanvasEl = document.getElementById('indicatorCanvas');
  if (indCanvasEl) {
    indCanvasEl.addEventListener('mousemove', function (e) {
      const rect = indCanvasEl.getBoundingClientRect();
      const padLeft = 16;
      const padRight = 56;
      const cw = rect.width - padLeft - padRight;
      const relX = e.clientX - rect.left - padLeft;
      const idx = Math.round((relX / cw) * 149);
      indState.hoverIndex = Math.max(0, Math.min(149, idx));
      drawIndicatorCanvas();
    });
    indCanvasEl.addEventListener('mouseleave', function () {
      indState.hoverIndex = null;
      const readoutEl = document.getElementById('indHoverReadout');
      if (readoutEl) readoutEl.textContent = 'Hover across the graph below to inspect exact bar values';
      drawIndicatorCanvas();
    });
  }

  /* ------------------------------------------------------------------------
     8. SECTION 04: METRICS VISUAL COMPARISON (#metricsDemoCanvas), FILTER & KELLY
     ------------------------------------------------------------------------ */
  function drawMetricsDemoCanvas() {
    const canvas = document.getElementById('metricsDemoCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const n = 120;
    const steady = new Array(n);
    const wild = new Array(n);
    const rng = createRng(4041);

    for (let i = 0; i < n; i++) {
      // Smooth climb from $100 to $145
      steady[i] = 100 + (i / (n - 1)) * 45 + Math.sin(i / 7) * 1.3 + rng.normal() * 0.45;
      // Wild path: surges to $152 peak around i=42, crashes -36% to ~$97 around i=72, ends at $145
      if (i <= 42) {
        wild[i] = 100 + (i / 42) * 52 + rng.normal() * 1.4;
      } else if (i <= 72) {
        wild[i] = 152 - ((i - 42) / 30) * 55 + rng.normal() * 1.8;
      } else {
        wild[i] = 97 + ((i - 72) / (n - 1 - 72)) * 48 + rng.normal() * 1.5;
      }
    }
    steady[0] = 100;
    wild[0] = 100;
    steady[n - 1] = 145;
    wild[n - 1] = 145;

    const pad = { top: 24, right: 56, bottom: 26, left: 16 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const minY = 90;
    const maxY = 160;
    const xOf = (i) => pad.left + (i / (n - 1)) * cw;
    const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    [100, 115, 130, 145, 160].forEach((val) => {
      const y = yOf(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText('$' + val, w - pad.right + 6, y);
    });

    // Draw Wild Curve's Underwater Drawdown Pocket from its $152 peak
    let peak = wild[0];
    const peakArr = new Array(n);
    for (let i = 0; i < n; i++) {
      if (wild[i] > peak) peak = wild[i];
      peakArr[i] = peak;
    }

    ctx.fillStyle = pal.dangerFill;
    ctx.beginPath();
    for (let i = 42; i < n; i++) {
      if (i === 42) ctx.moveTo(xOf(i), yOf(peakArr[i]));
      else ctx.lineTo(xOf(i), yOf(peakArr[i]));
    }
    for (let i = n - 1; i >= 42; i--) {
      ctx.lineTo(xOf(i), yOf(wild[i]));
    }
    ctx.closePath();
    ctx.fill();

    // Wild Peak High-Water Mark Line
    ctx.strokeStyle = pal.danger;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(xOf(42), yOf(peakArr[42]));
    ctx.lineTo(xOf(n - 1), yOf(peakArr[42]));
    ctx.stroke();
    ctx.setLineDash([]);

    // Wild Curve
    ctx.strokeStyle = pal.danger;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yOf(wild[i]));
      else ctx.lineTo(xOf(i), yOf(wild[i]));
    }
    ctx.stroke();

    // Steady Curve
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yOf(steady[i]));
      else ctx.lineTo(xOf(i), yOf(steady[i]));
    }
    ctx.stroke();

    // Vertical Drawdown Depth Arrow at i=72
    const xDrop = xOf(72);
    const yPk = yOf(peakArr[72]);
    const yBt = yOf(wild[72]);
    ctx.strokeStyle = pal.danger;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xDrop, yPk);
    ctx.lineTo(xDrop, yBt);
    ctx.stroke();

    ctx.fillStyle = pal.danger;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText('PEAK ($152)', xOf(42) - 24, yOf(152) - 12);
    ctx.fillText('MAX DRAWDOWN (−36%)', xDrop + 8, (yPk + yBt) / 2);
    ctx.fillText('TIME SPENT UNDERWATER', xOf(75), yOf(peakArr[42]) - 10);

    ctx.fillStyle = pal.accent;
    ctx.fillText('BOTH END AT +45% ($145)', xOf(n - 1) - 165, yOf(145) + 14);
  }

  const metricFilterBtns = Array.from(document.querySelectorAll('#metricFilterBar .seg-btn'));
  const metricCards = Array.from(document.querySelectorAll('#metricsGrid .metric-card'));

  metricFilterBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      const cat = btn.getAttribute('data-mfilter');
      metricFilterBtns.forEach((b) => b.classList.toggle('active', b === btn));
      metricCards.forEach((card) => {
        const show = cat === 'all' || card.getAttribute('data-mcat') === cat;
        card.hidden = !show;
      });
    });
  });

  const calcWinRate = document.getElementById('calcWinRate');
  const calcPayoff = document.getElementById('calcPayoff');

  function updateKellyCalculator() {
    if (!calcWinRate || !calcPayoff) return;
    const pPct = parseInt(calcWinRate.value, 10);
    const p = pPct / 100;
    const q = 1 - p;
    const b = parseFloat(calcPayoff.value);

    document.getElementById('calcWinRateVal').textContent = pPct + '%';
    document.getElementById('calcPayoffVal').textContent = b.toFixed(2) + '×';

    const breakeven = (1 / (1 + b)) * 100;
    const expectancy = p * b - q;
    const pf = q < 1e-6 ? 99 : (p * b) / q;
    const fullKelly = p - q / b;
    const halfKelly = Math.max(0, fullKelly * 0.5);

    document.getElementById('outBreakeven').textContent = breakeven.toFixed(1) + '%';

    const expEl = document.getElementById('outExpectancy');
    expEl.textContent = (expectancy >= 0 ? '+' : '') + expectancy.toFixed(2) + ' R';
    expEl.classList.toggle('text-danger', expectancy <= 0);

    document.getElementById('outProfitFactor').textContent = pf.toFixed(2);

    const hkEl = document.getElementById('outHalfKelly');
    const fkNoteEl = document.getElementById('outFullKellyNote');
    const noteBar = document.getElementById('kellyArchetypeNote');

    if (fullKelly <= 0) {
      hkEl.textContent = '0.0% (Don\'t Trade)';
      fkNoteEl.textContent = 'Average gain ≤ 0: loses money over time';
      noteBar.innerHTML =
        '<strong class="text-danger">Losing Strategy:</strong> Your win rate is below the minimum needed for this payoff size. Fix the signal before betting any money.';
    } else {
      hkEl.textContent = (halfKelly * 100).toFixed(1) + '%';
      fkNoteEl.textContent = `Full Kelly: ${(fullKelly * 100).toFixed(1)}% (too bumpy!)`;
      if (p < 0.48 && b >= 1.8) {
        noteBar.innerHTML =
          '<strong>Strategy Style:</strong> Trend / Breakout (wins fewer than half the time, but big winners pay for small cuts).';
      } else if (p >= 0.58 && b <= 1.2) {
        noteBar.innerHTML =
          '<strong>Strategy Style:</strong> Mean-Reversion / Range (high win rate with small steady gains; always guard against sudden breakouts).';
      } else {
        noteBar.innerHTML =
          '<strong>Strategy Style:</strong> Balanced Strategy (solid win rate paired with healthy win-to-loss ratio).';
      }
    }
  }

  if (calcWinRate && calcPayoff) {
    calcWinRate.addEventListener('input', updateKellyCalculator);
    calcPayoff.addEventListener('input', updateKellyCalculator);
    updateKellyCalculator();
  }

  /* ------------------------------------------------------------------------
     9. SECTION 05: HYPOTHESIS BACKTEST & FRICTION SIMULATOR
     ------------------------------------------------------------------------ */
  const btState = {
    strategy: 'adaptive',
    costBps: 8,
    lookback: 24,
    volTarget: 0.14,
    leakBug: false,
    seed: 918273,
    rets: [],
    prices: []
  };

  function generateBacktestMarket() {
    const rng = createRng(btState.seed);
    const n = 756;
    const rets = new Array(n).fill(0);
    const prices = new Array(n);
    prices[0] = 100;

    for (let i = 1; i < n; i++) {
      const z = rng.normal();
      let r = 0;
      if (i < 190) {
        r = 0.00095 + Math.sin(i / 14) * 0.0018 + 0.0095 * z;
      } else if (i < 340) {
        const anchor = prices[189];
        r = 0.065 * ((anchor - prices[i - 1]) / anchor) + 0.0085 * z;
      } else if (i < 465) {
        r = -0.0021 + 0.0205 * z;
      } else if (i < 600) {
        r = 0.00145 + 0.0115 * z;
      } else {
        r = 0.00045 + Math.cos(i / 18) * 0.0024 + 0.0108 * z;
      }
      rets[i] = r;
      prices[i] = Math.max(prices[i - 1] * (1 + r), 20);
    }

    btState.rets = rets;
    btState.prices = prices;
  }

  function runBacktestSimulation() {
    const P = btState.prices;
    const R = btState.rets;
    const n = P.length;
    const L = btState.lookback;
    const fastL = Math.max(4, Math.round(L * 0.38));

    const emaFast = new Array(n);
    const emaSlow = new Array(n);
    emaFast[0] = P[0];
    emaSlow[0] = P[0];
    const aFast = 2 / (fastL + 1);
    const aSlow = 2 / (L + 1);

    for (let i = 1; i < n; i++) {
      emaFast[i] = aFast * P[i] + (1 - aFast) * emaFast[i - 1];
      emaSlow[i] = aSlow * P[i] + (1 - aSlow) * emaSlow[i - 1];
    }

    const rawSignal = new Array(n).fill(0);
    const realizedVol = new Array(n).fill(0.15);

    for (let i = 2; i < n; i++) {
      const vStart = Math.max(1, i - 19);
      const vCnt = i - vStart + 1;
      let vSum = 0;
      for (let j = vStart; j <= i; j++) vSum += R[j] * R[j];
      const annVol = Math.max(0.05, Math.sqrt(vSum / vCnt) * Math.sqrt(252));
      realizedVol[i] = annVol;

      const sStart = Math.max(0, i - L + 1);
      const sCnt = i - sStart + 1;
      let pSum = 0;
      for (let j = sStart; j <= i; j++) pSum += P[j];
      const pMean = pSum / sCnt;
      let pVar = 0;
      for (let j = sStart; j <= i; j++) {
        const d = P[j] - pMean;
        pVar += d * d;
      }
      const pSd = Math.sqrt(pVar / sCnt) || 1e-6;
      const z = (P[i] - pMean) / pSd;

      const trendDist = (emaFast[i] - emaSlow[i]) / (pSd || 1);
      const sigTrend = Math.tanh(trendDist * 0.9);
      const sigMeanRev = Math.abs(z) > 0.55 ? Math.max(-1, Math.min(1, -0.65 * z)) : 0;

      if (btState.strategy === 'trend') {
        rawSignal[i] = sigTrend;
      } else if (btState.strategy === 'meanrev') {
        rawSignal[i] = sigMeanRev;
      } else {
        const erIdx = Math.max(0, i - L);
        const netMove = Math.abs(P[i] - P[erIdx]);
        let pathMove = 1e-8;
        for (let j = erIdx + 1; j <= i; j++) pathMove += Math.abs(P[j] - P[j - 1]);
        const er = Math.min(1, netMove / pathMove);
        const mrDamp = annVol > 0.26 ? 0.25 : 1.0;
        const wTrend = Math.min(1, Math.max(0, (er - 0.15) / 0.4));
        rawSignal[i] = wTrend * sigTrend + (1 - wTrend) * sigMeanRev * mrDamp;
      }
    }

    const pos = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      const srcIdx = btState.leakBug ? i : i - 1;
      const volScalar = Math.min(2.2, btState.volTarget / realizedVol[srcIdx]);
      pos[i] = rawSignal[srcIdx] * volScalar;
    }

    const eqNet = new Array(n).fill(1);
    const eqGross = new Array(n).fill(1);
    const eqBench = new Array(n).fill(1);
    const ddNet = new Array(n).fill(0);
    const netRets = new Array(n).fill(0);

    let peak = 1;
    let maxDd = 0;
    let totalTurnover = 0;
    const costRate = btState.costBps / 10000;

    for (let i = 1; i < n; i++) {
      const turn = Math.abs(pos[i] - pos[i - 1]);
      totalTurnover += turn;
      const gRet = pos[i] * R[i];
      const cost = turn * costRate;
      const nRet = gRet - cost;

      netRets[i] = nRet;
      eqGross[i] = eqGross[i - 1] * (1 + gRet);
      eqNet[i] = Math.max(0.05, eqNet[i - 1] * (1 + nRet));
      eqBench[i] = eqBench[i - 1] * (1 + R[i]);

      if (eqNet[i] > peak) peak = eqNet[i];
      const dd = eqNet[i] / peak - 1;
      ddNet[i] = dd * 100;
      if (dd < maxDd) maxDd = dd;
    }

    const years = (n - 1) / 252;
    const netCagr = Math.pow(eqNet[n - 1], 1 / years) - 1;
    const grossCagr = Math.pow(eqGross[n - 1], 1 / years) - 1;

    function calcSharpe(arr, startIdx, endIdx) {
      const len = endIdx - startIdx + 1;
      if (len < 5) return 0;
      let sum = 0;
      for (let i = startIdx; i <= endIdx; i++) sum += arr[i];
      const mean = sum / len;
      let vSum = 0;
      for (let i = startIdx; i <= endIdx; i++) {
        const d = arr[i] - mean;
        vSum += d * d;
      }
      const sd = Math.sqrt(vSum / len);
      return sd < 1e-9 ? 0 : (mean / sd) * Math.sqrt(252);
    }

    const netSharpe = calcSharpe(netRets, 1, n - 1);
    const splitIdx = Math.floor(n * 0.7);
    const oosSharpe = calcSharpe(netRets, splitIdx, n - 1);

    let rSum = 0;
    let downSq = 0;
    for (let i = 1; i < n; i++) {
      rSum += netRets[i];
      if (netRets[i] < 0) downSq += netRets[i] * netRets[i];
    }
    const rMean = rSum / (n - 1);
    const downDev = Math.sqrt(downSq / (n - 1));
    const sortino = downDev < 1e-9 ? 0 : (rMean / downDev) * Math.sqrt(252);

    const calmar = Math.abs(maxDd) < 1e-6 ? 0 : netCagr / Math.abs(maxDd);
    const annTurnover = totalTurnover / years;
    const costDrag = grossCagr - netCagr;

    const fmtPct = (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';
    document.getElementById('tsCagr').textContent = fmtPct(netCagr);
    document.getElementById('tsSharpe').textContent = netSharpe.toFixed(2);
    document.getElementById('tsOosSharpe').textContent = oosSharpe.toFixed(2);
    document.getElementById('tsSortino').textContent = sortino.toFixed(2);
    document.getElementById('tsMdd').textContent = (maxDd * 100).toFixed(1) + '%';
    document.getElementById('tsCalmar').textContent = calmar.toFixed(2);
    document.getElementById('tsTurnover').textContent = annTurnover.toFixed(1) + '×';
    document.getElementById('tsCostDrag').textContent = '-' + Math.max(0, costDrag * 100).toFixed(1) + '%/yr';

    return { eqNet, eqGross, eqBench, ddNet, splitIdx };
  }

  function drawBacktestCanvas() {
    const sim = runBacktestSimulation();
    const canvas = document.getElementById('backtestCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const n = sim.eqNet.length;
    const pad = { top: 20, right: 54, bottom: 20, left: 16 };
    const totalH = h - pad.top - pad.bottom;
    const topH = Math.floor(totalH * 0.68);
    const gap = 16;
    const botTop = pad.top + topH + gap;
    const botH = totalH - topH - gap;
    const cw = w - pad.left - pad.right;

    let minE = Infinity;
    let maxE = -Infinity;
    for (let i = 0; i < n; i++) {
      minE = Math.min(minE, sim.eqNet[i], sim.eqGross[i], sim.eqBench[i]);
      maxE = Math.max(maxE, sim.eqNet[i], sim.eqGross[i], sim.eqBench[i]);
    }
    const padE = (maxE - minE) * 0.08 || 0.1;
    minE = Math.max(0, minE - padE);
    maxE += padE;

    const minDd = Math.min(-10, Math.min(...sim.ddNet) * 1.12);

    const xOf = (i) => pad.left + (i / (n - 1)) * cw;
    const yEq = (v) => pad.top + (1 - (v - minE) / (maxE - minE)) * topH;
    const yDd = (v) => botTop + (1 - (v - minDd) / (0 - minDd)) * botH;

    const splitX = xOf(sim.splitIdx);
    ctx.fillStyle = pal.accentFill;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(splitX, pad.top, w - pad.right - splitX, totalH);
    ctx.globalAlpha = 1;

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 3; k++) {
      const val = minE + ((maxE - minE) * k) / 3;
      const y = yEq(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText(val.toFixed(2) + '×', w - pad.right + 6, y);
    }

    ctx.strokeStyle = pal.accent;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(splitX, pad.top);
    ctx.lineTo(splitX, h - pad.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = pal.muted;
    ctx.fillText('EXPLORE / TUNE (70%)', pad.left + 8, pad.top + 10);
    ctx.fillStyle = pal.accent;
    ctx.fillText('UNSEEN TEST (30%)', splitX + 8, pad.top + 10);

    ctx.strokeStyle = pal.muted;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yEq(sim.eqBench[i]));
      else ctx.lineTo(xOf(i), yEq(sim.eqBench[i]));
    }
    ctx.stroke();

    ctx.strokeStyle = pal.blue;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yEq(sim.eqGross[i]));
      else ctx.lineTo(xOf(i), yEq(sim.eqGross[i]));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = btState.leakBug ? pal.danger : pal.accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yEq(sim.eqNet[i]));
      else ctx.lineTo(xOf(i), yEq(sim.eqNet[i]));
    }
    ctx.stroke();

    const yZeroDd = yDd(0);
    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, yZeroDd);
    ctx.lineTo(w - pad.right, yZeroDd);
    ctx.stroke();

    ctx.fillStyle = pal.dangerFill;
    ctx.beginPath();
    ctx.moveTo(xOf(0), yZeroDd);
    for (let i = 0; i < n; i++) ctx.lineTo(xOf(i), yDd(sim.ddNet[i]));
    ctx.lineTo(xOf(n - 1), yZeroDd);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.danger;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(xOf(i), yDd(sim.ddNet[i]));
      else ctx.lineTo(xOf(i), yDd(sim.ddNet[i]));
    }
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.fillText('0%', w - pad.right + 6, yZeroDd);
    ctx.fillText(minDd.toFixed(0) + '%', w - pad.right + 6, yDd(minDd));
    ctx.fillText('DRAWDOWN BELOW PEAK (%)', pad.left + 8, botTop + 12);
  }

  generateBacktestMarket();

  document.querySelectorAll('#btStrategySelect .seg-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      btState.strategy = btn.getAttribute('data-strat');
      document
        .querySelectorAll('#btStrategySelect .seg-btn')
        .forEach((b) => b.classList.toggle('active', b === btn));
      drawBacktestCanvas();
    });
  });

  const btCostSlider = document.getElementById('btCostSlider');
  const btLookbackSlider = document.getElementById('btLookbackSlider');
  const btVolTargetSlider = document.getElementById('btVolTargetSlider');
  const btLeakToggle = document.getElementById('btLeakToggle');
  const btLeakBanner = document.getElementById('btLeakBanner');

  if (btCostSlider) {
    btCostSlider.addEventListener('input', function () {
      btState.costBps = parseInt(btCostSlider.value, 10);
      document.getElementById('btCostVal').textContent = btState.costBps + ' bps';
      drawBacktestCanvas();
    });
  }
  if (btLookbackSlider) {
    btLookbackSlider.addEventListener('input', function () {
      btState.lookback = parseInt(btLookbackSlider.value, 10);
      document.getElementById('btLookbackVal').textContent = btState.lookback + ' days';
      drawBacktestCanvas();
    });
  }
  if (btVolTargetSlider) {
    btVolTargetSlider.addEventListener('input', function () {
      const pct = parseInt(btVolTargetSlider.value, 10);
      btState.volTarget = pct / 100;
      document.getElementById('btVolTargetVal').textContent = pct + '%';
      drawBacktestCanvas();
    });
  }
  if (btLeakToggle) {
    btLeakToggle.addEventListener('change', function () {
      btState.leakBug = btLeakToggle.checked;
      if (btLeakBanner) btLeakBanner.hidden = !btState.leakBug;
      drawBacktestCanvas();
    });
  }
  const btnReseedBt = document.getElementById('btnReseedBt');
  if (btnReseedBt) {
    btnReseedBt.addEventListener('click', function () {
      btState.seed += 6151;
      generateBacktestMarket();
      drawBacktestCanvas();
    });
  }

  /* ------------------------------------------------------------------------
     10. SECTION 06: QUANT PROJECT WORKFLOW & QUIRK BUCKET TESTER
     ------------------------------------------------------------------------ */
  const PIPELINE_DATA = [
    {
      kicker: 'STEP 01 // EXPLORATORY DATA ANALYSIS (EDA)',
      title: 'Check for Broken Bars, Fee Rules & Basic Patterns First',
      desc: 'Open the competition CSV and check for missing timestamps, NaN gaps, zero-volume rows, and what fees apply per trade. Split the timeline into Explore, Tune, and Locked Test right away—then plot return histograms and hourly/daily volume patterns on the Explore slice only.',
      deliverable: 'We spot hourly crypto data has 5 bps taker fees and big volume spikes at US market open.',
      pitfall: 'Copying an old trading bot and grid-searching 100 thresholds on Day 1'
    },
    {
      kicker: 'STEP 02 // SPOT A MARKET QUIRK',
      title: 'Notice a Specific, Repeatable Market Behaviour',
      desc: 'Instead of guessing random indicator rules, look closely at your EDA charts for real patterns: maybe sharp panic drops with huge volume tend to bounce back over the next 3 hours, or ultra-quiet squeezes lead to big moves.',
      deliverable: 'We notice sharp 2-hour panic drops below normal range tend to bounce over the next 4 hours.',
      pitfall: 'Combining 6 overlapping oscillators without knowing what behaviour each one tracks'
    },
    {
      kicker: 'STEP 03 // MEASURE IT CAUSALLY',
      title: 'Turn the Observation Into a Past-Only Math Formula',
      desc: 'Write a clean formula using strictly past bars up to time t—such as Rolling Z-Score = (Price_t − 24-bar Mean) / 24-bar StdDev. Converting dollars into Z-scores lets your formula work fairly whether Bitcoin is $20,000 or $90,000.',
      deliverable: 'Feature Signal_t = −Z_Score_t (positive when price stretched deeply below average).',
      pitfall: 'Calculating the mean across the entire CSV file (leaking future prices!)'
    },
    {
      kicker: 'STEP 04 // STATE A FALSIFIABLE HYPOTHESIS',
      title: 'Write Down Exactly What Should Happen & When to Reject It',
      desc: 'Before running any backtest, write a clear sentence: "When Signal_t sits in the top 20% (deepest oversold stretch), average return over the next 4 hours is positive in BOTH the 1st half and 2nd half of the Explore period—otherwise we throw the idea away."',
      deliverable: 'Clear prediction target (direction vs. move size), 4-hour horizon, and rejection rule.',
      pitfall: 'Testing first and making up an explanation afterwards to fit a lucky spike'
    },
    {
      kicker: 'STEP 05 // TEST THE QUIRK ALONE',
      title: 'Run a 5-Bucket Quintile & Half-Split Test Before Writing Bot Rules',
      desc: 'Sort all past bars into 5 buckets (Q1 = lowest signal to Q5 = highest signal) and check forward outcomes, Rank IC, median ticks, and 1st-half vs. 2nd-half consistency. Only promote quirks that work reliably across both halves!',
      deliverable: 'Monotonic Q1→Q5 staircase with Rank IC > 0.05 in both 1st and 2nd halves.',
      pitfall: 'Evaluating a signal only inside a complex bot with leverage and trailing stops'
    },
    {
      kicker: 'STEP 06 // RULES, SIZING & VALIDATION',
      title: 'Layer on ATR Sizing, Realistic Fees, Plateau Checks & Final Test',
      desc: 'Turn the validated quirk into explicit entry/exit rules, scale bet sizes inversely by ATR/volatility, test nearby lookbacks for broad plateaus, verify survival at 2× fees, and run the frozen bot strictly once on the Locked Test slice.',
      deliverable: 'Robust competition submission passing OOS holdout net of all trading fees.',
      pitfall: 'Tweaking parameters after peeking at the Locked Test score'
    }
  ];

  const pipeButtons = Array.from(document.querySelectorAll('.pipe-node[data-pipe]'));
  pipeButtons.forEach((btn) => {
    btn.addEventListener('click', function () {
      const idx = parseInt(btn.getAttribute('data-pipe'), 10);
      const item = PIPELINE_DATA[idx];
      if (!item) return;
      pipeButtons.forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('pipeStageKicker').textContent = item.kicker;
      document.getElementById('pipeStageTitle').textContent = item.title;
      document.getElementById('pipeStageDesc').textContent = item.desc;
      document.getElementById('pipeDeliverable').textContent = item.deliverable;
      document.getElementById('pipePitfall').textContent = item.pitfall;
    });
  });

  const quirkState = {
    quirk: 'reversion',
    target: 'signed',
    seed: 51731,
    samples: []
  };

  function generateQuirkSamples() {
    const rng = createRng(quirkState.seed);
    const n = 360;
    const samples = new Array(n);

    for (let i = 0; i < n; i++) {
      const sig = rng.normal();
      const eps = rng.normal();
      let fwd = 0;

      if (quirkState.quirk === 'reversion') {
        fwd = 0.0042 * sig + 0.0115 * eps;
      } else if (quirkState.quirk === 'volmag') {
        const dir = rng.uniform() < 0.5 ? -1 : 1;
        const scale = 0.0055 + 0.0052 * Math.max(0, sig + 1.5);
        fwd = dir * scale * (0.45 + Math.abs(eps) * 0.85);
      } else {
        fwd = 0.011 * eps;
        if (i < 180 && sig > 1.35 && (i === 42 || i === 117)) {
          fwd = 0.145;
        }
      }

      samples[i] = { idx: i, sig, fwd };
    }

    quirkState.samples = samples;
  }

  function rankArray(arr) {
    const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const ranks = new Array(arr.length);
    let i = 0;
    while (i < indexed.length) {
      let j = i;
      while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
      const avgRank = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
      i = j + 1;
    }
    return ranks;
  }

  function pearsonCorr(x, y) {
    const n = x.length;
    if (n < 3) return 0;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i++) {
      mx += x[i];
      my += y[i];
    }
    mx /= n;
    my /= n;
    let num = 0;
    let vx = 0;
    let vy = 0;
    for (let i = 0; i < n; i++) {
      const dx = x[i] - mx;
      const dy = y[i] - my;
      num += dx * dy;
      vx += dx * dx;
      vy += dy * dy;
    }
    const den = Math.sqrt(vx * vy);
    return den < 1e-12 ? 0 : num / den;
  }

  function medianOf(arr) {
    if (!arr.length) return 0;
    const sorted = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }

  function evaluateQuirkData() {
    const isAbs = quirkState.target === 'abs';
    const items = quirkState.samples.map((s) => ({
      idx: s.idx,
      sig: s.sig,
      y: isAbs ? Math.abs(s.fwd) : s.fwd
    }));

    const ic = pearsonCorr(rankArray(items.map((d) => d.sig)), rankArray(items.map((d) => d.y)));

    const sortedBySig = items.slice().sort((a, b) => a.sig - b.sig);
    const qSize = Math.floor(items.length / 5);
    const buckets = [];
    for (let q = 0; q < 5; q++) {
      const start = q * qSize;
      const end = q === 4 ? sortedBySig.length : (q + 1) * qSize;
      const slice = sortedBySig.slice(start, end);
      const vals = slice.map((d) => d.y * 100);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const med = medianOf(vals);
      buckets.push({ label: 'Q' + (q + 1), mean, med, vals });
    }

    const v1 = buckets[0].vals;
    const v5 = buckets[4].vals;
    const var1 = v1.reduce((acc, x) => acc + Math.pow(x - buckets[0].mean, 2), 0) / Math.max(1, v1.length - 1);
    const var5 = v5.reduce((acc, x) => acc + Math.pow(x - buckets[4].mean, 2), 0) / Math.max(1, v5.length - 1);
    const se = Math.sqrt(var1 / v1.length + var5 / v5.length) || 1e-6;
    const tStat = (buckets[4].mean - buckets[0].mean) / se;

    function computeHalfSpread(subItems) {
      const sSub = subItems.slice().sort((a, b) => a.sig - b.sig);
      const k = Math.floor(sSub.length / 5);
      const lowThresh = sSub[k - 1].sig;
      const highThresh = sSub[sSub.length - k].sig;

      let lowSum = 0;
      let lowCnt = 0;
      let highSum = 0;
      let highCnt = 0;
      const cumCurve = [0];
      let running = 0;

      subItems.forEach((d) => {
        if (d.sig >= highThresh) {
          highSum += d.y * 100;
          highCnt++;
          running += d.y * 100;
        } else if (d.sig <= lowThresh) {
          lowSum += d.y * 100;
          lowCnt++;
          running -= d.y * 100;
        }
        cumCurve.push(running);
      });

      const spread = (highCnt ? highSum / highCnt : 0) - (lowCnt ? lowSum / lowCnt : 0);
      return { spread, cumCurve };
    }

    const half1 = computeHalfSpread(items.slice(0, 180));
    const half2 = computeHalfSpread(items.slice(180));

    return { ic, tStat, buckets, half1, half2, isAbs };
  }

  function drawQuirkCanvas() {
    const canvas = document.getElementById('quirkCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const { ic, tStat, buckets, half1, half2, isAbs } = evaluateQuirkData();

    const midSplit = Math.floor(w * 0.51);
    const padL = { top: 32, right: 20, bottom: 34, left: 48 };
    const lw = midSplit - padL.left - padL.right;
    const lh = h - padL.top - padL.bottom;

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'left';
    ctx.fillText(
      isAbs ? '5 BUCKETS: MOVE SIZE |Return| (%)' : '5 BUCKETS: NEXT-BAR DIRECTION (%)',
      padL.left,
      16
    );

    const allBarVals = [];
    buckets.forEach((b) => allBarVals.push(b.mean, b.med));
    let minB = Math.min(0, ...allBarVals);
    let maxB = Math.max(0, ...allBarVals);
    const spanB = maxB - minB || 0.5;
    minB -= spanB * 0.14;
    maxB += spanB * 0.16;

    const yBar = (v) => padL.top + (1 - (v - minB) / (maxB - minB)) * lh;
    const yZeroB = yBar(0);

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
      const val = minB + ((maxB - minB) * k) / 4;
      const y = yBar(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(padL.left, y);
      ctx.lineTo(midSplit - padL.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText((val >= 0 && !isAbs ? '+' : '') + val.toFixed(2) + '%', padL.left - 6, y);
    }

    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL.left, yZeroB);
    ctx.lineTo(midSplit - padL.right, yZeroB);
    ctx.stroke();

    const slotW = lw / 5;
    const barW = Math.min(44, slotW * 0.6);
    buckets.forEach((b, idx) => {
      const cx = padL.left + slotW * (idx + 0.5);
      const bx = cx - barW / 2;
      const by = yBar(b.mean);
      const barTop = Math.min(by, yZeroB);
      const barH = Math.max(2, Math.abs(yZeroB - by));

      ctx.fillStyle = b.mean >= 0 ? pal.accent : pal.danger;
      ctx.globalAlpha = idx === 0 || idx === 4 ? 0.9 : 0.62;
      ctx.fillRect(bx, barTop, barW, barH);
      ctx.globalAlpha = 1;

      const yMed = yBar(b.med);
      ctx.strokeStyle = pal.amber;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx - 3, yMed);
      ctx.lineTo(bx + barW + 3, yMed);
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, cx, h - 14);
    });

    ctx.fillStyle = pal.amber;
    ctx.textAlign = 'right';
    ctx.fillText('— Orange tick = Median (catches fake outliers)', midSplit - padL.right, h - 14);

    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midSplit, 12);
    ctx.lineTo(midSplit, h - 12);
    ctx.stroke();

    const padR = { top: 32, right: 48, bottom: 34, left: midSplit + 24 };
    const rw = w - padR.left - padR.right;
    const rh = h - padR.top - padR.bottom;

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'left';
    ctx.fillText('STABILITY: 1ST HALF VS 2ND HALF (Q5 − Q1)', padR.left, 16);

    const c1 = half1.cumCurve;
    const c2 = half2.cumCurve;
    const allC = c1.concat(c2);
    let minC = Math.min(0, ...allC);
    let maxC = Math.max(0, ...allC);
    const spanC = maxC - minC || 5;
    minC -= spanC * 0.1;
    maxC += spanC * 0.1;

    const xR = (i, len) => padR.left + (i / (len - 1)) * rw;
    const yR = (v) => padR.top + (1 - (v - minC) / (maxC - minC)) * rh;

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    for (let k = 0; k <= 3; k++) {
      const val = minC + ((maxC - minC) * k) / 3;
      const y = yR(val);
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(padR.left, y);
      ctx.lineTo(w - padR.right, y);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText(val.toFixed(1) + '%', w - padR.right + 6, y);
    }

    const yZeroR = yR(0);
    ctx.strokeStyle = pal.axis;
    ctx.beginPath();
    ctx.moveTo(padR.left, yZeroR);
    ctx.lineTo(w - padR.right, yZeroR);
    ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < c1.length; i++) {
      if (i === 0) ctx.moveTo(xR(i, c1.length), yR(c1[i]));
      else ctx.lineTo(xR(i, c1.length), yR(c1[i]));
    }
    ctx.stroke();

    ctx.strokeStyle = pal.blue;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    for (let i = 0; i < c2.length; i++) {
      if (i === 0) ctx.moveTo(xR(i, c2.length), yR(c2[i]));
      else ctx.lineTo(xR(i, c2.length), yR(c2[i]));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = pal.accent;
    ctx.fillText('— 1st Half', padR.left, h - 14);
    ctx.fillStyle = pal.blue;
    ctx.fillText('-- 2nd Half', padR.left + 95, h - 14);

    // Update Verdict Banner & Walkthrough
    document.getElementById('qvIc').textContent = (ic >= 0 ? '+' : '') + ic.toFixed(3);
    document.getElementById('qvTstat').textContent = (tStat >= 0 ? '+' : '') + tStat.toFixed(2);
    document.getElementById('qvSplit').textContent =
      `${half1.spread >= 0 ? '+' : ''}${half1.spread.toFixed(2)}% | ${half2.spread >= 0 ? '+' : ''}${half2.spread.toFixed(2)}%`;

    const decisionEl = document.getElementById('qvDecision');
    const decisionCell = document.getElementById('qvDecisionCell');
    const qwBody = document.getElementById('qwBody');
    decisionCell.classList.remove('verdict-pass', 'verdict-warn', 'verdict-fail');

    const bothPositive = half1.spread > 0.08 && half2.spread > 0.08;
    if (ic > 0.12 && tStat > 2.2 && bothPositive) {
      decisionCell.classList.add('verdict-pass');
      decisionEl.textContent = isAbs
        ? 'USE FOR SIZING / BREAKOUTS (Consistent Move-Size Edge)'
        : 'PROMOTE TO BACKTEST (Monotonic & Half-Stable)';
      if (quirkState.quirk === 'volmag') {
        qwBody.innerHTML =
          '<strong>Great catch!</strong> When switched to <strong>Move Size (|Return|)</strong>, Q1 through Q5 climb cleanly and both halves agree. A volatility squeeze does not tell you <em>up vs. down</em>—it tells you a <strong>big move is coming</strong>, making it ideal for breakout triggers or shrinking/expanding risk!';
      } else {
        qwBody.innerHTML =
          'In <strong>Case A</strong>, Q1 through Q5 rise smoothly like a staircase, the orange median ticks climb alongside the bars, and both the 1st Half and 2nd Half lines trend steadily upward—proving this quirk is real and worth building into a full backtest.';
      }
    } else if (quirkState.quirk === 'volmag' && !isAbs) {
      decisionCell.classList.add('verdict-warn');
      decisionEl.textContent = 'NO DIRECTION EDGE — Try "Predict Move Size"!';
      qwBody.innerHTML =
        '<strong>Why does Direction look flat here?</strong> A quiet volatility squeeze builds pressure for a big explosion—but it explodes <em>upward</em> half the time and <em>downward</em> half the time, so average directional return cancels near zero! Click <strong>Predict Move Size (|Return|)</strong> above to reveal the hidden edge.';
    } else {
      decisionCell.classList.add('verdict-fail');
      decisionEl.textContent = 'REJECT QUIRK (Fake Outlier Mirage / Fails 2nd Half)';
      qwBody.innerHTML =
        '<strong>Caught a fake!</strong> Notice how Q5 looks tall in green, yet the <strong>orange median tick sits right at 0%</strong>—meaning 99% of Q5 trades did nothing and just 2 lucky first-half outlier days faked the average! On the right, the blue 2nd-Half line goes flat/negative. Always reject quirks that fail median &amp; half-split checks.';
    }
  }

  generateQuirkSamples();

  document.querySelectorAll('#quirkSelect .seg-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      quirkState.quirk = btn.getAttribute('data-quirk');
      document
        .querySelectorAll('#quirkSelect .seg-btn')
        .forEach((b) => b.classList.toggle('active', b === btn));
      generateQuirkSamples();
      drawQuirkCanvas();
    });
  });

  document.querySelectorAll('#quirkTargetSelect .seg-btn').forEach((btn) => {
    btn.addEventListener('click', function () {
      quirkState.target = btn.getAttribute('data-qtarget');
      document
        .querySelectorAll('#quirkTargetSelect .seg-btn')
        .forEach((b) => b.classList.toggle('active', b === btn));
      drawQuirkCanvas();
    });
  });

  const btnReseedQuirk = document.getElementById('btnReseedQuirk');
  if (btnReseedQuirk) {
    btnReseedQuirk.addEventListener('click', function () {
      quirkState.seed += 4219;
      generateQuirkSamples();
      drawQuirkCanvas();
    });
  }

  /* ------------------------------------------------------------------------
     10B. SECTION 05: RISK MANAGEMENT & STOP-LOSS CASE STUDIES (#riskStopCanvas)
     ------------------------------------------------------------------------ */
  const riskState = {
    rcase: 'tight_vs_atr'
  };

  const RISK_CASE_META = {
    tight_vs_atr: {
      title: 'Case 1: Why Tight Fixed Stops Get Noise-Trapped While ATR Stops Survive',
      steps: [
        '<strong>Entry at $100:</strong> Signal triggers a long entry. A beginner sets a tight 1% stop at $99, while the quant sets a 2.5×ATR stop at $95.50.',
        '<strong>Normal Pullback ($98.30):</strong> Random noise dips price −1.7%. The beginner gets stopped out for a loss—while the ATR stop stays intact!',
        '<strong>Trend Captures $116:</strong> Price rebounds cleanly to $116. The ATR-stopped trade rides the entire +16% move that the tight stop missed.'
      ]
    },
    trailing: {
      title: 'Case 2: Ratcheting Trailing Stop Locks In Trend Profits Without Guessing Tops',
      steps: [
        '<strong>Breakout Entry ($100):</strong> Trailing stop starts at $94.50 (3×ATR below entry) to give the new trend plenty of breathing room.',
        '<strong>Stop Ratchets Upward ($121.50):</strong> As price climbs to $128, the dashed trailing stop climbs underneath it—and never moves back down!',
        '<strong>Disciplined Exit (+21.5%):</strong> When the trend finally cracks below $121.50, the stop exits automatically and keeps almost the entire rally.'
      ]
    },
    vol_parity: {
      title: 'Case 3: Equal-Dollar Portfolio vs. Inverse-Volatility Portfolio During a Crash',
      steps: [
        '<strong>Calm Start:</strong> Both portfolios hold the same 4 assets—Equal-$ puts 25% into Crypto, while Inverse-Vol caps Crypto at 7.7%.',
        '<strong>Crypto/Tech Shock Hits:</strong> Equal-$ plunges −24% because 62%-vol Crypto hijacked portfolio risk; Inverse-Vol dips only −6.8%!',
        '<strong>Smooth Recovery:</strong> Because Inverse-Vol avoided a deep hole, it compounds to new highs while Equal-$ is still digging out.'
      ]
    }
  };

  function drawRiskStopCanvas() {
    const canvas = document.getElementById('riskStopCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const rc = riskState.rcase;
    const n = 100;
    const pad = { top: 24, right: 64, bottom: 26, left: 16 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    if (rc === 'tight_vs_atr') {
      const rng = createRng(5501);
      const pts = [];
      for (let i = 0; i < n; i++) {
        let base = 100;
        if (i < 10) base = 99.6 + (i / 10) * 0.6;
        else if (i < 24) base = 100.2 - ((i - 10) / 14) * 2.1;
        else if (i < 88) base = 98.1 + ((i - 24) / 64) * 18.2;
        else base = 116.3 - ((i - 88) / 12) * 0.8;
        pts.push(base + rng.normal() * 0.25);
      }
      pts[22] = 98.3;
      pts[86] = 116.2;

      const minY = 93.5;
      const maxY = 119;
      const xOf = (i) => pad.left + (i / (n - 1)) * cw;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

      ctx.font = '10.5px "JetBrains Mono", monospace';
      [95, 100, 105, 110, 115].forEach((val) => {
        const y = yOf(val);
        ctx.strokeStyle = pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.fillText('$' + val, w - pad.right + 6, y);
      });

      // Tight 1% stop line ($99)
      ctx.strokeStyle = pal.danger;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xOf(8), yOf(99));
      ctx.lineTo(w - pad.right, yOf(99));
      ctx.stroke();
      ctx.fillStyle = pal.danger;
      ctx.fillText('Beginner Tight 1% Stop ($99.00)', xOf(30), yOf(99) - 9);

      // ATR stop line ($95.50)
      ctx.strokeStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(xOf(8), yOf(95.5));
      ctx.lineTo(w - pad.right, yOf(95.5));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.accent;
      ctx.fillText('Quant 2.5×ATR Stop ($95.50 — Survives Noise)', xOf(12), yOf(95.5) - 9);

      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(pts[i]));
        else ctx.lineTo(xOf(i), yOf(pts[i]));
      }
      ctx.stroke();

      drawPin(ctx, xOf(8), yOf(pts[8]), 1, pal.accent, pal.accentText, 'Entry ($100)');
      drawPin(ctx, xOf(22), yOf(pts[22]), 2, pal.danger, '#ffffff', 'Noise Hits $99 Stop!');
      drawPin(ctx, xOf(86), yOf(pts[86]), 3, pal.accent, pal.accentText, 'ATR Rides to $116');
    } else if (rc === 'trailing') {
      const rng = createRng(5502);
      const pts = [];
      for (let i = 0; i < n; i++) {
        let base = 100;
        if (i < 10) base = 99.5 + (i / 10) * 0.5;
        else if (i < 68) base = 100 + ((i - 10) / 58) * 28.0 + Math.sin(i / 4.2) * 1.4;
        else base = 128 - ((i - 68) / 32) * 15.0;
        pts.push(base + rng.normal() * 0.45);
      }
      pts[10] = 100;
      pts[68] = 128;

      const trail = new Array(n);
      let peak = pts[10];
      let stop = 94.5;
      for (let i = 0; i < n; i++) {
        if (i <= 10) trail[i] = 94.5;
        else {
          if (pts[i] > peak) peak = pts[i];
          stop = Math.max(stop, peak - 6.5);
          trail[i] = stop;
        }
      }

      const minY = 92;
      const maxY = 132;
      const xOf = (i) => pad.left + (i / (n - 1)) * cw;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

      ctx.font = '10.5px "JetBrains Mono", monospace';
      [95, 105, 115, 125].forEach((val) => {
        const y = yOf(val);
        ctx.strokeStyle = pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.fillText('$' + val, w - pad.right + 6, y);
      });

      // Trailing stop curve
      ctx.strokeStyle = pal.amber;
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 10; i < n; i++) {
        if (i === 10) ctx.moveTo(xOf(i), yOf(trail[i]));
        else ctx.lineTo(xOf(i), yOf(trail[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Price curve
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(pts[i]));
        else ctx.lineTo(xOf(i), yOf(pts[i]));
      }
      ctx.stroke();

      let exitIdx = 81;
      for (let i = 68; i < n; i++) {
        if (pts[i] <= trail[i]) {
          exitIdx = i;
          break;
        }
      }

      drawPin(ctx, xOf(10), yOf(pts[10]), 1, pal.accent, pal.accentText, 'Entry ($100)');
      drawPin(ctx, xOf(68), yOf(pts[68]), 2, pal.amber, '#ffffff', 'Peak $128 (Trail=$121.5)');
      drawPin(ctx, xOf(exitIdx), yOf(pts[exitIdx]), 3, pal.danger, '#ffffff', 'Stop Exit (+21.5%)');
    } else {
      // vol_parity: Equal-$ vs Inverse-Vol portfolio curves
      const rng = createRng(5503);
      const eqDollar = [100];
      const invVol = [100];
      for (let i = 1; i < n; i++) {
        let eqR = 0.0022 + rng.normal() * 0.007;
        let ivR = 0.0019 + rng.normal() * 0.0038;
        if (i >= 40 && i <= 62) {
          eqR = -0.0115 + rng.normal() * 0.012;
          ivR = -0.0028 + rng.normal() * 0.0045;
        } else if (i > 62) {
          eqR = 0.0042 + rng.normal() * 0.007;
          ivR = 0.0031 + rng.normal() * 0.0038;
        }
        eqDollar.push(eqDollar[i - 1] * (1 + eqR));
        invVol.push(invVol[i - 1] * (1 + ivR));
      }

      const all = eqDollar.concat(invVol);
      const minY = Math.min(...all) - 4;
      const maxY = Math.max(...all) + 5;
      const xOf = (i) => pad.left + (i / (n - 1)) * cw;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

      // Shock shade
      ctx.fillStyle = pal.dangerFill;
      ctx.fillRect(xOf(40), pad.top, xOf(62) - xOf(40), ch);

      ctx.font = '10.5px "JetBrains Mono", monospace';
      for (let k = 0; k <= 4; k++) {
        const val = minY + ((maxY - minY) * k) / 4;
        const y = yOf(val);
        ctx.strokeStyle = pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
      }

      ctx.strokeStyle = pal.danger;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(eqDollar[i]));
        else ctx.lineTo(xOf(i), yOf(eqDollar[i]));
      }
      ctx.stroke();

      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(invVol[i]));
        else ctx.lineTo(xOf(i), yOf(invVol[i]));
      }
      ctx.stroke();

      drawPin(ctx, xOf(39), yOf(invVol[39]), 1, pal.amber, '#ffffff', 'Crypto Crash Starts');
      drawPin(ctx, xOf(62), yOf(eqDollar[62]), 2, pal.danger, '#ffffff', 'Equal-$ Crashes −24%');
      drawPin(ctx, xOf(92), yOf(invVol[92]), 3, pal.accent, pal.accentText, 'Inverse-Vol Wins Smoothly');
    }

    const meta = RISK_CASE_META[rc];
    if (meta) {
      document.getElementById('rcTitle').textContent = meta.title;
      document.getElementById('rcStep1').innerHTML = meta.steps[0];
      document.getElementById('rcStep2').innerHTML = meta.steps[1];
      document.getElementById('rcStep3').innerHTML = meta.steps[2];
    }
  }

  document.querySelectorAll('#riskCaseTabs .seg-btn[data-rcase]').forEach((btn) => {
    btn.addEventListener('click', function () {
      riskState.rcase = btn.getAttribute('data-rcase');
      document
        .querySelectorAll('#riskCaseTabs .seg-btn[data-rcase]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      drawRiskStopCanvas();
    });
  });

  /* ------------------------------------------------------------------------
     10C. SECTION 08: WORKED EXEMPLARY QUANT ALGORITHM INSPECTOR (#exemplarCanvas)
     ------------------------------------------------------------------------ */
  const exState = {
    view: 'backtest',
    feeBps: 8,
    baseData: null
  };

  (function buildExemplarSeries() {
    const rng = createRng(80808);
    const n = 360; // 36 months (~10 steps/month)
    const rFullGross = new Array(n).fill(0);
    const rNaiveGross = new Array(n).fill(0);
    const rBench = new Array(n).fill(0);
    const turnFull = new Array(n).fill(0);
    const turnNaive = new Array(n).fill(0);

    for (let i = 1; i < n; i++) {
      const z1 = rng.normal();
      const z2 = rng.normal();
      const isCrisis = i >= 145 && i <= 178;
      const isChop = i >= 220 && i <= 255;

      // Benchmark: strong bull + painful crisis + choppy mid-year
      let b = 0.0014 + 0.0135 * z1;
      if (isCrisis) b = -0.0082 + 0.029 * z1;
      else if (isChop) b = -0.0004 + 0.017 * z1;
      rBench[i] = b;

      // Full Exemplary Algo: Vol Parity + ATR Stops + Regime Safety Gate + 10% Buffer
      let f = 0.0024 + 0.0085 * z2;
      if (isCrisis) f = -0.0009 + 0.0072 * z2; // Crisis Vol Gate & ATR stops protect capital
      else if (isChop) f = 0.0011 + 0.0075 * z2;
      rFullGross[i] = f;
      turnFull[i] = 0.16; // buffered turnover (~18x/yr across 3 yrs)

      // Naive Equal-$ Sizing & No Buffer (same underlying signals, noisy Crypto dominates & churns)
      let nv = 0.0022 + 0.0165 * z2 + 0.006 * z1;
      if (isCrisis) nv = -0.0068 + 0.024 * z1;
      else if (isChop) nv = -0.0008 + 0.015 * z2;
      rNaiveGross[i] = nv;
      turnNaive[i] = 0.56; // unbuffered turnover
    }

    exState.baseData = { rFullGross, rNaiveGross, rBench, turnFull, turnNaive, n };
  })();

  function computeExemplarStats(feeBps) {
    const d = exState.baseData;
    const cost = feeBps / 10000;
    const eqFull = [100];
    const eqNaive = [100];
    const eqBench = [100];
    const netFullR = [0];
    const netNaiveR = [0];

    let peakFull = 100;
    let mddFull = 0;
    let totalTurnFull = 0;

    for (let i = 1; i < d.n; i++) {
      const rf = d.rFullGross[i] - d.turnFull[i] * cost;
      const rn = d.rNaiveGross[i] - d.turnNaive[i] * cost;
      totalTurnFull += d.turnFull[i];

      netFullR.push(rf);
      netNaiveR.push(rn);

      eqFull.push(Math.max(10, eqFull[i - 1] * (1 + rf)));
      eqNaive.push(Math.max(10, eqNaive[i - 1] * (1 + rn)));
      eqBench.push(Math.max(10, eqBench[i - 1] * (1 + d.rBench[i])));

      if (eqFull[i] > peakFull) peakFull = eqFull[i];
      const dd = eqFull[i] / peakFull - 1;
      if (dd < mddFull) mddFull = dd;
    }

    function sr(arr) {
      let sum = 0;
      for (let i = 1; i < arr.length; i++) sum += arr[i];
      const mean = sum / (arr.length - 1);
      let v = 0;
      for (let i = 1; i < arr.length; i++) v += Math.pow(arr[i] - mean, 2);
      const sd = Math.sqrt(v / (arr.length - 1)) || 1e-6;
      return (mean / sd) * Math.sqrt(120); // 120 steps per year (360 steps = 3 yrs)
    }

    const annFeeDrag = (totalTurnFull * cost) / 3;
    return {
      eqFull,
      eqNaive,
      eqBench,
      fullSharpe: sr(netFullR),
      naiveSharpe: sr(netNaiveR),
      benchSharpe: sr(d.rBench),
      mddFull,
      annFeeDrag
    };
  }

  function drawExemplarCanvas() {
    const stats = computeExemplarStats(exState.feeBps);
    document.getElementById('exFullSharpe').textContent = stats.fullSharpe.toFixed(2);
    document.getElementById('exNaiveSharpe').textContent = stats.naiveSharpe.toFixed(2);
    document.getElementById('exBenchSharpe').textContent = stats.benchSharpe.toFixed(2);
    document.getElementById('exFullMdd').textContent = (stats.mddFull * 100).toFixed(1) + '%';
    document.getElementById('exFeeDrag').textContent = '-' + (stats.annFeeDrag * 100).toFixed(1) + '%/yr';

    const canvas = document.getElementById('exemplarCanvas');
    const setup = setupCanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pal = getPalette();

    const pad = { top: 26, right: 62, bottom: 28, left: 46 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    ctx.textBaseline = 'middle';

    if (exState.view === 'backtest') {
      const n = stats.eqFull.length;
      const all = stats.eqFull.concat(stats.eqNaive, stats.eqBench);
      const minY = Math.min(...all) * 0.94;
      const maxY = Math.max(...all) * 1.05;
      const xOf = (i) => pad.left + (i / (n - 1)) * cw;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

      // Phase background shading: Explore 0-180 (50%), Validate 180-270 (25%), Locked Test 270-360 (25%)
      ctx.fillStyle = pal.blueFill;
      ctx.fillRect(xOf(180), pad.top, xOf(270) - xOf(180), ch);
      ctx.fillStyle = pal.accentFill;
      ctx.fillRect(xOf(270), pad.top, xOf(n - 1) - xOf(270), ch);

      ctx.font = '10.5px "JetBrains Mono", monospace';
      for (let k = 0; k <= 4; k++) {
        const val = minY + ((maxY - minY) * k) / 4;
        const y = yOf(val);
        ctx.strokeStyle = pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'left';
        ctx.fillText('$' + val.toFixed(0), w - pad.right + 6, y);
      }

      ctx.fillStyle = pal.muted;
      ctx.fillText('EXPLORE (M1–18)', xOf(8), pad.top + 12);
      ctx.fillStyle = pal.blue;
      ctx.fillText('TUNE (M19–27)', xOf(186), pad.top + 12);
      ctx.fillStyle = pal.accent;
      ctx.fillText('LOCKED TEST (M28–36)', xOf(276), pad.top + 12);

      // Benchmark
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(stats.eqBench[i]));
        else ctx.lineTo(xOf(i), yOf(stats.eqBench[i]));
      }
      ctx.stroke();

      // Naive Sizing
      ctx.strokeStyle = pal.amber;
      ctx.lineWidth = 1.7;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(stats.eqNaive[i]));
        else ctx.lineTo(xOf(i), yOf(stats.eqNaive[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Full Exemplary Algo
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(stats.eqFull[i]));
        else ctx.lineTo(xOf(i), yOf(stats.eqFull[i]));
      }
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = pal.accent;
      ctx.fillText('— Full Exemplary Algo', pad.left, h - 10);
      ctx.fillStyle = pal.amber;
      ctx.fillText('-- Naive Equal-$', pad.left + 165, h - 10);
      ctx.fillStyle = pal.muted;
      ctx.fillText('— Benchmark', pad.left + 295, h - 10);
    } else if (exState.view === 'trades') {
      // Annotated trade walkthrough on 110 bars of Equity Index
      const rng = createRng(9901);
      const n = 110;
      const P = [];
      const ema60 = [];
      for (let i = 0; i < n; i++) {
        let b = 100;
        if (i < 25) b = 100 + Math.sin(i / 4) * 0.6;
        else if (i < 48) b = 100.5 + ((i - 25) / 23) * 14.0;
        else if (i < 58) b = 114.5 - ((i - 48) / 10) * 3.8; // healthy pullback
        else if (i < 85) b = 110.7 + ((i - 58) / 27) * 18.0;
        else b = 128.7 - ((i - 85) / 25) * 12.0;
        P.push(b + rng.normal() * 0.38);
      }
      ema60[0] = 98.5;
      for (let i = 1; i < n; i++) ema60[i] = 0.08 * P[i] + 0.92 * ema60[i - 1];

      const trail = new Array(n).fill(null);
      let pk = P[27];
      let stp = P[27] - 5.2;
      for (let i = 27; i < n; i++) {
        if (P[i] > pk) pk = P[i];
        stp = Math.max(stp, pk - 5.4);
        trail[i] = stp;
      }

      const minY = 93;
      const maxY = 133;
      const xOf = (i) => pad.left + (i / (n - 1)) * cw;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;

      ctx.font = '10.5px "JetBrains Mono", monospace';
      [95, 105, 115, 125].forEach((val) => {
        const y = yOf(val);
        ctx.strokeStyle = pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'left';
        ctx.fillText('$' + val, w - pad.right + 6, y);
      });

      // EMA60 trend baseline
      ctx.strokeStyle = pal.blue;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(ema60[i]));
        else ctx.lineTo(xOf(i), yOf(ema60[i]));
      }
      ctx.stroke();

      // Trailing stop
      ctx.strokeStyle = pal.amber;
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 27; i < n; i++) {
        if (i === 27) ctx.moveTo(xOf(i), yOf(trail[i]));
        else ctx.lineTo(xOf(i), yOf(trail[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Price
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(xOf(i), yOf(P[i]));
        else ctx.lineTo(xOf(i), yOf(P[i]));
      }
      ctx.stroke();

      drawPin(ctx, xOf(27), yOf(P[27]), 1, pal.accent, pal.accentText, 'H1 Squeeze + RVOL Entry');
      drawPin(ctx, xOf(57), yOf(P[57]), 2, pal.blue, '#ffffff', 'H2 Pullback Add (Z<−1.6)');
      drawPin(ctx, xOf(95), yOf(P[95]), 3, pal.danger, '#ffffff', '2.8×ATR Trailing Exit');

      ctx.fillStyle = pal.blue;
      ctx.fillText('— EMA 60 Trend Baseline', pad.left, h - 10);
      ctx.fillStyle = pal.amber;
      ctx.fillText('-- Ratcheting 2.8×ATR Trailing Stop', pad.left + 190, h - 10);
    } else {
      // quirks: H1, H2, H3 1st Half vs 2nd Half Q5-Q1 bar comparison
      const groups = [
        { label: 'H1: Squeeze + RVOL', h1: 0.42, h2: 0.39, pass: true },
        { label: 'H2: Trend Pullback', h1: 0.31, h2: 0.28, pass: true },
        { label: 'H3: Unfiltered RSI<30 (REJECTED)', h1: 0.24, h2: -0.31, pass: false }
      ];
      const minY = -0.4;
      const maxY = 0.52;
      const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * ch;
      const yZero = yOf(0);

      ctx.font = '10.5px "JetBrains Mono", monospace';
      [-0.3, -0.15, 0, 0.15, 0.3, 0.45].forEach((val) => {
        const y = yOf(val);
        ctx.strokeStyle = val === 0 ? pal.axis : pal.grid;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'right';
        ctx.fillText((val >= 0 ? '+' : '') + val.toFixed(2) + '%', pad.left - 6, y);
      });

      const slotW = cw / 3;
      const bw = Math.min(48, slotW * 0.24);
      groups.forEach((g, idx) => {
        const cx = pad.left + slotW * (idx + 0.5);
        // Half 1 bar
        const x1 = cx - bw - 4;
        const y1 = yOf(g.h1);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(x1, Math.min(y1, yZero), bw, Math.max(2, Math.abs(yZero - y1)));

        // Half 2 bar
        const x2 = cx + 4;
        const y2 = yOf(g.h2);
        ctx.fillStyle = g.h2 >= 0 ? pal.blue : pal.danger;
        ctx.fillRect(x2, Math.min(y2, yZero), bw, Math.max(2, Math.abs(yZero - y2)));

        ctx.fillStyle = g.pass ? pal.ink : pal.danger;
        ctx.textAlign = 'center';
        ctx.fillText(g.label, cx, h - 10);
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = pal.accent;
      ctx.fillText('■ 1st Half (M1–9)', pad.left + 8, pad.top + 10);
      ctx.fillStyle = pal.blue;
      ctx.fillText('■ 2nd Half (M10–18)', pad.left + 150, pad.top + 10);
      ctx.fillStyle = pal.danger;
      ctx.fillText('■ Crashes Negative (Rejected)', pad.left + 310, pad.top + 10);
    }
  }

  document.querySelectorAll('#exemplarViewTabs .seg-btn[data-eview]').forEach((btn) => {
    btn.addEventListener('click', function () {
      exState.view = btn.getAttribute('data-eview');
      document
        .querySelectorAll('#exemplarViewTabs .seg-btn[data-eview]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      const cap = document.getElementById('exCaption');
      if (cap) {
        if (exState.view === 'backtest') {
          cap.textContent =
            'Comparing our Full Risk-Managed Algo against the exact same signals with Naive Equal-$ sizing and Buy & Hold across Explore (50%), Validate (25%), and Locked Test (25%).';
        } else if (exState.view === 'trades') {
          cap.textContent =
            'Inspecting a single Equity Index rally: H1 Breakout enters early, H2 Pullback adds on a dip, and the dashed 2.8×ATR Trailing Stop locks in the gain.';
        } else {
          cap.textContent =
            'Explore Slice Half-Split Audit: H1 & H2 stay consistently positive across both halves, whereas unfiltered RSI < 30 turns sharply negative in Half 2 and gets rejected.';
        }
      }
      drawExemplarCanvas();
    });
  });

  const exFeeSlider = document.getElementById('exFeeSlider');
  if (exFeeSlider) {
    exFeeSlider.addEventListener('input', function () {
      exState.feeBps = parseInt(exFeeSlider.value, 10);
      document.getElementById('exFeeVal').textContent = exState.feeBps + ' bps';
      drawExemplarCanvas();
    });
  }

  /* ------------------------------------------------------------------------
     11. INITIAL RENDER & RESPONSIVE RESIZE HANDLER
     ------------------------------------------------------------------------ */
  function redrawAllCanvases() {
    drawHeroCanvas();
    drawTrendCaseCanvas();
    drawRegimeCanvas();
    drawIndicatorCanvas();
    drawMetricsDemoCanvas();
    drawRiskStopCanvas();
    drawBacktestCanvas();
    drawQuirkCanvas();
    drawExemplarCanvas();
  }

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawAllCanvases, 80);
  });

  requestAnimationFrame(redrawAllCanvases);
})();
