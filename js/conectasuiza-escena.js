/* ==========================================================================
   CONECTASUIZA · Escenas ilustradas animadas (solo con el tema ilustrado)
   - Bajo el banner del hero: tren de muchos vagones, tranvía, aviones,
     pájaros, nubes y árboles que se mecen.
   - Entre secciones: tiras animadas (tren, aviones y pájaros, tranvía).
   - Añade aviones y pájaros a la escena de arriba.
   Todo es SVG propio y respeta "reducir movimiento".
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Piezas de dibujo ---------- */
  function plane(cls, x, y, s, flip) {
    return '<g transform="translate(' + x + ',' + y + ')"><g class="' + cls + '"><g transform="scale(' + (flip ? -s : s) + ',' + s + ')">' +
      '<path d="M-40,0 C-30,-7 30,-7 42,-2 C46,0 46,3 42,4 C30,7 -30,7 -40,3Z" fill="#fff" stroke="#c9d3db"/>' +
      '<path d="M-36,-1 L-46,-20 L-34,-20 L-22,-1Z" fill="#e0262d"/><rect x="-39" y="-15" width="6" height="2" fill="#fff"/><rect x="-37" y="-17" width="2" height="6" fill="#fff"/>' +
      '<path d="M-4,1 L-18,18 L-8,18 L12,2Z" fill="#dfe6ec"/><path d="M-6,-2 L-14,-12 L-8,-12 L6,-2Z" fill="#dfe6ec"/>' +
      '<circle cx="30" cy="-1" r="1.6" fill="#7aa7c7"/><circle cx="24" cy="-1" r="1.6" fill="#7aa7c7"/><circle cx="18" cy="-1" r="1.6" fill="#7aa7c7"/><circle cx="12" cy="-1" r="1.6" fill="#7aa7c7"/>' +
      '</g></g></g>';
  }
  function bird(x, y, s, d) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><g class="cs-bird" style="animation-delay:-' + d + 's">' +
      '<path class="cs-wing" d="M-10,0 Q-5,-6 0,0 Q5,-6 10,0" fill="none" stroke="#2b3a46" stroke-width="2" stroke-linecap="round"/></g></g>';
  }
  function flock(x, y, s) {
    return '<g class="cs-flock" style="--fx:' + x + 'px"><g transform="translate(0,' + y + ')">' +
      bird(0, 0, s, 0) + bird(22, -10, s * 0.8, 0.3) + bird(40, 6, s * 0.7, 0.6) + bird(60, -4, s * 0.75, 0.15) + '</g></g>';
  }
  function cloud(x, y, s, d) {
    return '<g class="cs-cloud" style="animation-delay:-' + d + 's"><g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="14" rx="58" ry="18" fill="#fff"/><ellipse cx="-24" cy="4" rx="28" ry="22" fill="#fff"/><ellipse cx="16" cy="-4" rx="34" ry="28" fill="#fff"/></g></g>';
  }
  function tree(x, y, s, d) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><g class="cs-sway" style="animation-delay:-' + d + 's">' +
      '<rect x="-3" y="-6" width="6" height="26" fill="#7a5532"/><circle cx="0" cy="-22" r="20" fill="#4caf50"/><circle cx="-11" cy="-12" r="13" fill="#43a047"/><circle cx="12" cy="-13" r="14" fill="#5cbf60"/></g></g>';
  }
  function pine(x, y, s, d) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><g class="cs-sway" style="animation-delay:-' + d + 's">' +
      '<rect x="-3" y="14" width="6" height="10" fill="#7a5532"/><polygon points="0,-20 14,2 -14,2" fill="#2f8f4e"/><polygon points="0,-8 17,16 -17,16" fill="#287a43"/></g></g>';
  }
  function track(y, w) {
    let t = '<rect y="' + y + '" width="' + w + '" height="6" fill="#8a7a66"/>';
    for (let x = 0; x < w; x += 14) t += '<rect x="' + x + '" y="' + (y - 2) + '" width="4" height="10" fill="#6b5a46"/>';
    return t;
  }
  function train(y, cars, cls) {
    let g = '<g transform="translate(0,' + y + ')"><g class="' + (cls || 'cs-train') + '">' +
      '<rect x="0" y="-36" width="70" height="34" rx="8" fill="#e0262d"/><rect x="56" y="-36" width="22" height="34" rx="11" fill="#e0262d"/>' +
      '<rect x="8" y="-30" width="16" height="12" rx="2" fill="#dff1fb"/><rect x="30" y="-30" width="16" height="12" rx="2" fill="#dff1fb"/><rect x="58" y="-30" width="15" height="12" rx="3" fill="#dff1fb"/>' +
      '<rect x="0" y="-12" width="78" height="4" fill="#fff"/><path d="M30,-46 h14 M37,-46 v10" stroke="#555" stroke-width="2"/>' +
      '<circle cx="14" cy="-1" r="4" fill="#333"/><circle cx="58" cy="-1" r="4" fill="#333"/>';
    for (let i = 1; i <= cars; i++) {
      const red = i % 3 !== 0;
      g += '<g transform="translate(' + (-78 * i) + ',0)"><rect x="2" y="-34" width="72" height="32" rx="6" fill="' + (red ? '#e0262d' : '#fff') + '" stroke="#b51c21"/>';
      for (let k = 0; k < 4; k++) g += '<rect x="' + (8 + k * 16) + '" y="-28" width="12" height="11" rx="2" fill="#dff1fb"/>';
      g += '<rect x="2" y="-12" width="72" height="3" fill="' + (red ? '#fff' : '#e0262d') + '"/><circle cx="16" cy="-1" r="4" fill="#333"/><circle cx="60" cy="-1" r="4" fill="#333"/></g>';
    }
    return g + '</g></g>';
  }
  function tram(y, cls) {
    let g = '<g transform="translate(0,' + y + ')"><g class="' + (cls || 'cs-tram2') + '"><rect x="0" y="-40" width="130" height="38" rx="9" fill="#1d6fc4"/><rect x="0" y="-16" width="130" height="14" rx="5" fill="#fff"/>';
    for (let k = 0; k < 4; k++) g += '<rect x="' + (8 + k * 30) + '" y="-34" width="22" height="14" rx="3" fill="#dff1fb"/>';
    return g + '<line x1="65" y1="-40" x2="65" y2="-58" stroke="#555" stroke-width="2"/><circle cx="26" cy="0" r="5" fill="#333"/><circle cx="104" cy="0" r="5" fill="#333"/></g></g>';
  }
  const SKY = '<linearGradient id="ID" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcdf2"/><stop offset="1" stop-color="#e4f3fb"/></linearGradient>';

  /* ---------- Escena bajo el banner del hero ---------- */
  function heroRail() {
    return '<svg class="cs-rail-svg" viewBox="0 0 600 320" role="img" aria-label="Paisaje suizo animado: tren, tranvía, aviones y pájaros">' +
      '<defs>' + SKY.replace('ID', 'csRailSky') + '<clipPath id="csRailClip"><rect width="600" height="320" rx="26"/></clipPath></defs><g clip-path="url(#csRailClip)">' +
      '<rect width="600" height="320" fill="url(#csRailSky)"/>' +
      cloud(90, 50, 0.7, 0) + cloud(330, 30, 0.55, 12) + cloud(520, 72, 0.6, 6) +
      plane('cs-plane', 0, 58, 0.9) + plane('cs-plane2', 0, 120, 0.6, true) + flock(0, 92, 1) +
      '<path d="M0,190 L70,130 L120,160 L200,95 L270,150 L340,110 L420,165 L500,100 L600,150 L600,230 L0,230Z" fill="#9db7cc"/>' +
      '<path d="M200,95 l-18,24 l8,-3 l6,5 l5,-6 l7,4 l10,0Z M500,100 l-17,23 l8,-3 l6,5 l5,-6 l7,4 l9,0Z" fill="#fff"/>' +
      '<path d="M0,205 C120,180 250,200 380,190 C470,183 540,195 600,188 L600,320 L0,320Z" fill="#7cc072"/>' +
      pine(40, 200, 1, 0) + pine(70, 206, 0.8, 0.7) + tree(300, 202, 0.8, 1.1) + pine(470, 198, 0.9, 0.2) + tree(560, 206, 1, 0.4) +
      track(238, 600) + train(238, 8) +
      '<rect y="268" width="600" height="52" fill="#d9d4c7"/><rect y="292" width="600" height="3" fill="#fff" opacity=".8"/>' +
      tram(304) + '</g></svg>';
  }

  /* ---------- Tiras animadas entre secciones ---------- */
  function strip(kind, n) {
    const id = 'csStripSky' + n;
    let s = '<svg class="cs-strip-svg" viewBox="0 0 1200 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>' + SKY.replace('ID', id) + '</defs>';
    const hills = '<path d="M0,95 C200,70 380,92 600,84 C820,76 1000,96 1200,86 L1200,130 L0,130Z" fill="#7cc072"/>';
    if (kind === 'tren') {
      s += '<path d="M0,90 L120,50 L220,78 L360,30 L470,70 L600,40 L760,82 L900,36 L1040,74 L1200,46 L1200,110 L0,110Z" fill="#b8ccdb"/>' +
        '<path d="M360,30 l-14,18 l7,-3 l5,4 l4,-5 l6,3 l6,0Z M900,36 l-14,18 l7,-3 l5,4 l4,-5 l6,3 l6,0Z" fill="#fff"/>' + hills +
        pine(80, 92, 0.7, 0) + tree(1120, 94, 0.7, 0.5) + track(118, 1200) + train(118, 10, 'cs-train-long');
    } else if (kind === 'cielo') {
      s += cloud(150, 58, 0.55, 3) + cloud(640, 56, 0.6, 9) + cloud(1020, 62, 0.5, 15) +
        plane('cs-plane-strip', 0, 62, 0.8) + flock(0, 80, 0.9) + hills + tree(260, 100, 0.7, 0.3) + pine(940, 98, 0.8, 0.9);
    } else {
      s += hills + tree(120, 98, 0.8, 0.2) + pine(500, 96, 0.7, 0.8) + tree(860, 98, 0.8, 0.5) + pine(1080, 96, 0.7, 0.1) +
        '<rect y="104" width="1200" height="26" fill="#d9d4c7"/><rect y="116" width="1200" height="2" fill="#fff" opacity=".8"/>' + tram(126, 'cs-tram-strip');
    }
    return s + '</svg>';
  }

  function enabled() {
    const sc = document.querySelector('.cs-scene');
    return sc && getComputedStyle(sc).display !== 'none';
  }

  function build() {
    if (!enabled()) return;

    /* Aviones y pájaros en la escena de arriba */
    const top = document.querySelector('.cs-scene-svg');
    if (top) top.insertAdjacentHTML('beforeend', plane('cs-plane-top', 0, 150, 1.1) + flock(0, 210, 1.3));

    /* Escena animada en la columna izquierda del hero (antes iba bajo el banner) */
    const hero = document.querySelector('.jb-hero');
    if (hero) {
      const left = document.createElement('div');
      left.className = 'jb-hero-left';
      const banner = hero.querySelector('.jb-banner');
      hero.insertBefore(left, banner || hero.firstChild);
      if (banner) left.appendChild(banner);
      left.insertAdjacentHTML('beforeend', '<div class="cs-rail">' + heroRail() + '</div>');
    }

    /* Tiras entre secciones (nunca dentro del formulario) */
    [['como-funciona', 'tren'], ['mapa', 'cielo'], ['gratis', 'tranvia'], ['faq', 'tren']].forEach(function (x, n) {
      const sec = document.getElementById(x[0]);
      if (!sec) return;
      const div = document.createElement('div');
      div.className = 'cs-strip';
      div.innerHTML = strip(x[1], n);
      sec.parentNode.insertBefore(div, sec);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
}());
