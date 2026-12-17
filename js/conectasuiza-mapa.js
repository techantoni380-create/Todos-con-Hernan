/* ==========================================================================
   CONECTASUIZA · Mapa interactivo de los 26 cantones
   Estilo ilustración: cada cantón con los colores de su bandera, montañas,
   árboles y nubes. Al pasar el ratón se eleva; al hacer clic se abre un
   panel con oportunidades, sectores fuertes y salario orientativo.
   Necesita js/conectasuiza-mapa-geo.js (geometría) y js/conectasuiza.js.
   ========================================================================== */
(function () {
  'use strict';

  /* [nombre, capital, idioma de los enlaces, idiomas del cantón, sectores fuertes, bandera] */
  const CANTONES = {
    ZH: ['Zúrich', 'Zürich', 'de', 'alemán', 'banca y seguros, tecnología, comercio, hostelería, salud', ['diag', '#ffffff', '#1d6fc4']],
    BE: ['Berna', 'Bern', 'de', 'alemán y francés', 'administración pública, salud, industria, turismo', ['band', '#d52b1e', '#ffd21f']],
    LU: ['Lucerna', 'Luzern', 'de', 'alemán', 'turismo y hostelería, salud, comercio', ['h2', '#1d6fc4', '#ffffff']],
    UR: ['Uri', 'Altdorf', 'de', 'alemán', 'construcción, transporte, turismo', ['solid', '#ffd21f']],
    SZ: ['Schwyz', 'Schwyz', 'de', 'alemán', 'industria, construcción, comercio', ['solid', '#d52b1e']],
    OW: ['Obwalden', 'Sarnen', 'de', 'alemán', 'turismo, industria, construcción', ['h2', '#d52b1e', '#ffffff']],
    NW: ['Nidwalden', 'Stans', 'de', 'alemán', 'industria aeronáutica, turismo', ['solid', '#d52b1e']],
    GL: ['Glaris', 'Glarus', 'de', 'alemán', 'industria, construcción', ['solid', '#d52b1e']],
    ZG: ['Zug', 'Zug', 'de', 'alemán', 'comercio internacional, finanzas, tecnología', ['h3', '#ffffff', '#1d6fc4', '#ffffff']],
    FR: ['Friburgo', 'Fribourg', 'fr', 'francés y alemán', 'industria alimentaria, salud, educación', ['h2', '#1b1b1b', '#ffffff']],
    SO: ['Soleura', 'Solothurn', 'de', 'alemán', 'industria, relojería, salud', ['h2', '#d52b1e', '#ffffff']],
    BS: ['Basilea-Ciudad', 'Basel', 'de', 'alemán', 'farmacia, logística, salud', ['solid', '#ffffff', '#1b1b1b']],
    BL: ['Basilea-Campiña', 'Liestal', 'de', 'alemán', 'industria, química, logística', ['solid', '#ffffff', '#d52b1e']],
    SH: ['Schaffhausen', 'Schaffhausen', 'de', 'alemán', 'industria, comercio', ['solid', '#ffd21f']],
    AR: ['Appenzell R. Ext.', 'Herisau', 'de', 'alemán', 'industria, salud, turismo', ['solid', '#ffffff', '#1b1b1b']],
    AI: ['Appenzell R. Int.', 'Appenzell', 'de', 'alemán', 'turismo, agricultura', ['solid', '#ffffff', '#1b1b1b']],
    SG: ['San Galo', 'St. Gallen', 'de', 'alemán', 'industria, salud, comercio', ['solid', '#17a34a']],
    GR: ['Grisones', 'Chur', 'de', 'alemán, romanche e italiano', 'turismo y hostelería, construcción', ['v3', '#cfd4d8', '#1d6fc4', '#ffffff']],
    AG: ['Argovia', 'Aarau', 'de', 'alemán', 'industria, energía, logística', ['v2', '#1b1b1b', '#5aa9e6']],
    TG: ['Turgovia', 'Frauenfeld', 'de', 'alemán', 'industria alimentaria, agricultura', ['diag', '#ffffff', '#17a34a']],
    TI: ['Tesino', 'Bellinzona', 'it', 'italiano', 'turismo, comercio, salud', ['v2', '#d52b1e', '#1d6fc4']],
    VD: ['Vaud', 'Lausanne', 'fr', 'francés', 'salud, educación, turismo, industria alimentaria', ['h2', '#ffffff', '#17a34a']],
    VS: ['Valais', 'Sion', 'fr', 'francés y alemán', 'turismo y hostelería, construcción, energía', ['v2', '#ffffff', '#d52b1e']],
    NE: ['Neuchâtel', 'Neuchâtel', 'fr', 'francés', 'relojería, microtecnología', ['v3', '#17a34a', '#ffffff', '#d52b1e']],
    GE: ['Ginebra', 'Genève', 'fr', 'francés', 'organizaciones internacionales, banca, hostelería', ['v2', '#ffd21f', '#d52b1e']],
    JU: ['Jura', 'Delémont', 'fr', 'francés', 'relojería, industria', ['stripes', '#ffffff', '#d52b1e']]
  };

  /* Salario bruto mensual a tiempo completo, BFS, Encuesta de estructura salarial 2024:
     Suiza 7024, región de Zúrich 7502, Tesino 5708; con EFZ 6390, Fachhochschule 9288, universidad 10533. */
  const SAL = { nacional: 7024, ZH: 7502, TI: 5708, efz: 6390, fh: 9288, uni: 10533 };
  const NIVELES = [
    ['Sin título del oficio', 0],
    ['Formación profesional (EFZ)', SAL.efz],
    ['Fachhochschule / formación superior', SAL.fh],
    ['Universidad', SAL.uni]
  ];

  const NS = 'http://www.w3.org/2000/svg';
  const NUDGE = { AR: [-12, -8], AI: [6, 6], BS: [-6, -4], BL: [4, 4], GE: [-4, -2] };
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const chf = function (n) { return 'CHF ' + (Math.round(n / 50) * 50).toLocaleString('de-CH'); };

  function factor(code) {
    if (code === 'ZH') return SAL.ZH / SAL.nacional;
    if (code === 'TI') return SAL.TI / SAL.nacional;
    return 1;
  }

  /* Escudo: dibujo de 13x13 recortado en forma de escudo, con borde blanco. */
  const SHIELD = 'M0,0H13V7.5C13,11 9.5,12.8 6.5,13.6C3.5,12.8 0,11 0,7.5Z';
  function shieldSvg(code) {
    const art = (window.CS_ESCUDOS || {})[code] || '';
    return '<path d="' + SHIELD + '" fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<g clip-path="url(#csm-clip)">' + art + '</g>' +
      '<path d="' + SHIELD + '" fill="none" stroke="#2b3a46" stroke-width=".7"/>';
  }
  function badge(code, x, y, s) {
    return '<g class="csm-badge" transform="translate(' + x + ',' + y + ')"><g class="csm-shield" style="--s:' + s + '">' + shieldSvg(code) + '</g>' +
      '<text y="' + (s * 7 + 11) + '">' + code + '</text></g>';
  }

  function flagPattern(defs, code, flag) {
    const p = document.createElementNS(NS, 'pattern');
    p.setAttribute('id', 'csf-' + code);
    p.setAttribute('patternContentUnits', 'objectBoundingBox');
    p.setAttribute('width', '1');
    p.setAttribute('height', '1');
    const shapes = [];
    const rect = function (x, y, w, h, c) { shapes.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'); };
    const t = flag[0];
    if (t === 'solid') rect(0, 0, 1, 1, flag[1]);
    if (t === 'h2') { rect(0, 0, 1, 0.5, flag[1]); rect(0, 0.5, 1, 0.5, flag[2]); }
    if (t === 'h3') { rect(0, 0, 1, 1, flag[1]); rect(0, 0.34, 1, 0.32, flag[2]); }
    if (t === 'v2') { rect(0, 0, 0.5, 1, flag[1]); rect(0.5, 0, 0.5, 1, flag[2]); }
    if (t === 'v3') { rect(0, 0, 0.34, 1, flag[1]); rect(0.33, 0, 0.34, 1, flag[2]); rect(0.66, 0, 0.34, 1, flag[3]); }
    if (t === 'diag') { rect(0, 0, 1, 1, flag[1]); shapes.push('<polygon points="1,0 1,1 0,1" fill="' + flag[2] + '"/>'); }
    if (t === 'band') { rect(0, 0, 1, 1, flag[1]); shapes.push('<polygon points="0,0.25 0.25,0 1,0.75 0.75,1" fill="' + flag[2] + '"/>'); }
    if (t === 'stripes') { rect(0, 0, 1, 1, flag[1]); for (let i = 0; i < 3; i++) rect(0.4, 0.12 + i * 0.3, 0.6, 0.12, flag[2]); }
    p.innerHTML = shapes.join('');
    defs.appendChild(p);
  }

  /* Decoración ilustrada: montañas, árboles, nubes, sol y un barquito. */
  function decor() {
    const m = function (x, y, s, snow) {
      return '<g class="csm-mount" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
        '<polygon points="0,60 40,0 80,60" fill="#7c93a6"/><polygon points="40,0 52,18 46,15 40,22 33,14 28,18" fill="' + (snow || '#fff') + '"/>' +
        '<polygon points="40,0 80,60 56,60" fill="#62798c"/></g>';
    };
    const tree = function (x, y, s) {
      return '<g class="csm-tree" transform="translate(' + x + ',' + y + ') scale(' + s + ')"><rect x="-2" y="18" width="4" height="8" fill="#7a5532"/>' +
        '<polygon points="0,0 10,14 -10,14" fill="#2f8f4e"/><polygon points="0,7 12,22 -12,22" fill="#287a43"/></g>';
    };
    const cloud = function (x, y, s, d) {
      return '<g class="csm-cloud" style="animation-delay:' + d + 's" transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
        '<ellipse cx="0" cy="10" rx="26" ry="11" fill="#fff"/><ellipse cx="-12" cy="4" rx="13" ry="11" fill="#fff"/><ellipse cx="10" cy="0" rx="16" ry="14" fill="#fff"/></g>';
    };
    return '<g class="csm-decor" aria-hidden="true">' +
      '<circle class="csm-sun" cx="860" cy="62" r="26" fill="#ffd34d"/>' +
      cloud(120, 40, 1, 0) + cloud(560, 28, 0.8, 3) + cloud(780, 150, 0.7, 6) +
      m(-10, 520, 1.3) + m(70, 540, 1) + m(780, 520, 1.4) + m(850, 545, 1) + m(330, 575, 0.8) + m(600, 565, 0.9) +
      tree(30, 300, 1.2) + tree(52, 318, 0.9) + tree(870, 300, 1.1) + tree(890, 320, 0.8) + tree(470, 610, 0.9) + tree(495, 618, 0.7) +
      '<g class="csm-boat" transform="translate(150,470)"><path d="M0,0 L30,0 L24,8 L6,8 Z" fill="#a0522d"/><line x1="15" y1="0" x2="15" y2="-22" stroke="#555" stroke-width="1.5"/><polygon points="15,-22 15,-2 28,-4" fill="#fff"/></g>' +
      '</g>';
  }

  function salaryHtml(code, esc) {
    const f = factor(code);
    const zona = f === 1 ? 'medianas de Suiza por formación' : 'medianas de Suiza por formación, ajustadas al nivel salarial de la región';
    const api = window.ConectaSuiza;
    const d = api && api.hasResult() ? api.readForm() : null;
    const rows = [];
    if (d) {
      const lvl = Math.min(3, Math.max(0, d.formacion === 4 ? 3 : d.formacion));
      const now = NIVELES[lvl];
      const next = NIVELES[Math.min(3, lvl + 1)];
      rows.push(['Con tu formación (' + now[0] + ')', now[1] ? now[1] * f : 0, 'now']);
      if (lvl < 3) rows.push(['Si te formas: ' + next[0], next[1] * f, 'next']);
    } else {
      NIVELES.forEach(function (n, i) { rows.push([n[0], n[1] * f, i ? 'lvl' : 'low']); });
    }
    const max = SAL.uni * 1.07;
    return '<div class="csm-sal"><h4>💶 Salario orientativo al mes</h4>' + rows.map(function (r) {
      const w = r[1] ? Math.round(r[1] / max * 100) : 38;
      return '<div class="csm-srow"><span>' + esc(r[0]) + '</span><div class="csm-sbar"><i class="csm-' + r[2] + '" style="--w:' + w + '%"></i></div>' +
        '<b>' + (r[1] ? '≈ ' + chf(r[1]) : 'menos de ' + chf(SAL.efz * f)) + '</b></div>';
    }).join('') +
      '<p class="csm-note">Bruto a tiempo completo, ' + zona + ' (Oficina Federal de Estadística, 2024). Tu sueldo exacto depende de la profesión y la empresa: calcúlalo en Salarium.</p></div>';
  }

  function openPanel(code) {
    const c = CANTONES[code];
    const api = window.ConectaSuiza;
    const esc = api ? api.escapeHtml : function (s) { return String(s); };
    const term = api && api.hasResult() ? api.term() : '';
    const jobs = api ? api.jobsSearch(term, c[1], c[2] === 'it' ? 'de' : c[2]) : '#';
    const maps = function (q) { return api ? api.mapsUrl(q) : '#'; };
    const curso = { de: 'Deutschkurs ', fr: 'cours de français ', it: 'corso di italiano ' }[c[2]];
    const agencia = { de: 'Temporärbüro ', fr: 'agence de placement ', it: 'agenzia di collocamento ' }[c[2]];
    const panel = $('#csmPanel');
    panel.innerHTML =
      '<button type="button" class="csm-close" aria-label="Cerrar">×</button>' +
      '<div class="csm-head"><svg class="csm-flag" viewBox="-1.5 -1.5 16 17" aria-hidden="true">' + shieldSvg(code) + '</svg>' +
      '<div><small data-no-translate>' + code + '</small><h3>' + esc(c[0]) + '</h3><p>Capital: <b data-no-translate>' + esc(c[1]) + '</b> · Idioma: ' + esc(c[3]) + '</p></div></div>' +
      '<p class="csm-sect"><b>Sectores que más contratan:</b> ' + esc(c[4]) + '</p>' +
      salaryHtml(code, esc) +
      '<div class="csm-links">' +
      '<a class="jb-btn jb-btn-red jb-btn-sm" href="' + jobs + '" target="_blank" rel="noopener">💼 Ofertas en ' + esc(c[1]) + (term ? ' de ' + esc(term) : '') + ' →</a>' +
      '<a href="' + maps(agencia + c[1]) + '" target="_blank" rel="noopener">⚡ Agencias de trabajo en ' + esc(c[1]) + '</a>' +
      '<a href="' + maps(curso + c[1]) + '" target="_blank" rel="noopener">🗣️ Cursos de ' + ({ de: 'alemán', fr: 'francés', it: 'italiano' }[c[2]]) + ' en ' + esc(c[1]) + '</a>' +
      '</div>' +
      '<button type="button" class="jb-btn jb-btn-ghost csm-use">' + (api && api.hasResult() ? '📍 Ver todas mis oportunidades en ' + esc(c[1]) : '✨ Quiero trabajar aquí: empezar mi análisis') + '</button>';
    panel.classList.remove('is-open');
    void panel.offsetWidth;
    panel.classList.add('is-open');
    panel.querySelector('.csm-close').addEventListener('click', function () { panel.classList.remove('is-open'); select(null); });
    panel.querySelector('.csm-use').addEventListener('click', function () { if (api) api.useZone(c[1], code, c[2]); });
    if (api) api.retranslate();
    if (window.matchMedia('(max-width: 820px)').matches) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let selected = null;
  function select(code) {
    document.querySelectorAll('.csm-canton.is-selected, .csm-badge.is-selected').forEach(function (g) { g.classList.remove('is-selected'); });
    selected = code;
    if (code) {
      const g = document.querySelector('.csm-canton[data-code="' + code + '"]');
      g.classList.add('is-selected');
      document.querySelector('.csm-badge[data-code="' + code + '"]').classList.add('is-selected');
      g.parentNode.insertBefore(g, g.parentNode.querySelector('.csm-lakes'));
    }
  }

  function build() {
    const geo = window.CS_MAPA;
    const host = $('#csMapa');
    if (!geo || !host) return;
    const OX = 50, OY = 45;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 900 640');
    svg.setAttribute('class', 'csm-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Mapa de Suiza con sus 26 cantones');
    svg.innerHTML = '<defs><filter id="csm-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0b2233" flood-opacity=".45"/></filter>' +
      '<clipPath id="csm-clip"><path d="' + SHIELD + '"/></clipPath></defs>' +
      decor() + '<g class="csm-map" transform="translate(' + OX + ',' + OY + ')"></g>';
    const defs = svg.querySelector('defs');
    const map = svg.querySelector('.csm-map');
    const tip = $('#csmTip');
    const lakes = document.createElementNS(NS, 'path');
    lakes.setAttribute('d', geo.lakes);
    lakes.setAttribute('class', 'csm-lakes');
    map.appendChild(lakes);
    const badges = document.createElementNS(NS, 'g');
    badges.setAttribute('class', 'csm-badges');
    map.appendChild(badges);
    let i = 0;
    Object.keys(geo.cantons).forEach(function (code) {
      const c = CANTONES[code];
      const g = geo.cantons[code];
      flagPattern(defs, code, c[5]);
      const el = document.createElementNS(NS, 'g');
      el.setAttribute('class', 'csm-canton');
      el.setAttribute('data-code', code);
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', c[0]);
      el.style.setProperty('--i', i++);
      const small = ['BS', 'AI', 'AR', 'ZG', 'NW', 'OW', 'GE', 'SH', 'BL'].indexOf(code) !== -1;
      el.innerHTML = '<path d="' + g.d + '" fill="url(#csf-' + code + ')"/>';
      badges.insertAdjacentHTML('beforeend', badge(code, g.x + (NUDGE[code] || [0, 0])[0], g.y + (NUDGE[code] || [0, 0])[1], small ? 1.35 : 2));
      const bd = badges.lastElementChild;
      bd.setAttribute('data-code', code);
      bd.style.setProperty('--i', i - 1);
      el.addEventListener('mouseenter', function () { if (!selected && el.classList.contains('is-ready') && el.nextSibling !== lakes) map.insertBefore(el, lakes); tip.textContent = c[0] + ' · ' + c[1]; tip.classList.add('is-on'); bd.classList.add('is-hot'); });
      el.addEventListener('mousemove', function (e) {
        const r = host.getBoundingClientRect();
        tip.style.left = (e.clientX - r.left) + 'px';
        tip.style.top = (e.clientY - r.top - 14) + 'px';
      });
      el.addEventListener('mouseleave', function () { tip.classList.remove('is-on'); bd.classList.remove('is-hot'); if (selected) select(selected); });
      el.addEventListener('animationend', function () { el.classList.add('is-ready'); });
      el.addEventListener('click', function () { select(code); openPanel(code); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(code); openPanel(code); } });
      map.insertBefore(el, lakes);
    });
    host.insertBefore(svg, host.firstChild);

    /* Leyenda con los 26 escudos: también abre el panel. */
    const legend = document.createElement('div');
    legend.className = 'csm-legend';
    legend.innerHTML = Object.keys(CANTONES).map(function (code) {
      return '<button type="button" data-code="' + code + '"><svg viewBox="-1.5 -1.5 16 17" aria-hidden="true">' + shieldSvg(code) + '</svg>' +
        '<b data-no-translate>' + code + '</b><span>' + CANTONES[code][0] + '</span></button>';
    }).join('');
    legend.addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      select(b.dataset.code);
      openPanel(b.dataset.code);
      if (!window.matchMedia('(max-width: 820px)').matches) host.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    host.parentNode.insertBefore(legend, host.nextSibling);
    const credit = document.createElement('p');
    credit.className = 'csm-credit';
    credit.innerHTML = 'Mapa: datos de swisstopo (swiss-maps). Escudos: <a href="https://github.com/nzzdev/ch-canton-symbols" target="_blank" rel="noopener">ch-canton-symbols de NZZ</a>, licencia CC BY-SA 4.0.';
    legend.parentNode.insertBefore(credit, legend.nextSibling);

    /* Entrada animada cuando el mapa aparece en pantalla. */
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { host.classList.add('is-in'); io.disconnect(); }
      }, { threshold: 0.2 });
      io.observe(host);
    } else host.classList.add('is-in');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
}());
