/* ==========================================================================
   JOBHERNAN · Servicio de CV en Suiza · Todos con Hernán
   Profiling por pasos, evaluación al instante, paquetes y pedido.
   Todo funciona en el navegador (la web es estática, en GitHub Pages).
   ========================================================================== */

/* ==========================================================================
   TÍTULO: CONFIGURACIÓN · lo único que hay que tocar
   ========================================================================== */
const SERVICIO_CONFIG = {
  /* Nombre del servicio: se cambia aquí y aparece en toda la página. */
  brand: 'JobHernan',

  /* Dónde llegan las solicitudes. Con todo vacío la página funciona en
     "modo vista previa": no envía nada a nadie. */
  whatsapp: '',       // número de Hernán, solo cifras con prefijo: '41790000000'
  email: '',          // email de Hernán, p. ej. 'cv@todosconhernan.com'
  formEndpoint: '',   // opcional: URL de Formspree / Web3Forms para recibir también el CV adjunto

  /* Pago online. enabled: false = el cliente solo envía la solicitud y
     Hernán le manda luego las instrucciones de pago (Twint, transferencia).
     Con enabled: true y enlaces de pago (p. ej. Stripe Payment Links, que
     aceptan tarjeta y Twint), el cliente paga al confirmar. */
  payment: {
    enabled: true,
    links: { p1: '', p2: '', p3: '' }
  }
};

(function () {
  'use strict';

  /* En la vista previa se puede probar sin pago con ?pago=no */
  const params = new URLSearchParams(location.search);
  if (params.get('pago') === 'no') SERVICIO_CONFIG.payment.enabled = false;
  if (params.get('pago') === 'si') SERVICIO_CONFIG.payment.enabled = true;

  const PACKS = {
    p1: { name: 'Arranca Bien', price: 79 },
    p2: { name: 'Preséntate Mejor', price: 149 },
    p3: { name: 'Impulsa tu Búsqueda', price: 249 }
  };

  const LANGS = [
    ['de', 'Alemán'],
    ['fr', 'Francés'],
    ['it', 'Italiano'],
    ['en', 'Inglés'],
    ['es', 'Español']
  ];
  const LEVELS = ['Nada', 'A1–A2', 'B1', 'B2', 'C1–C2', 'Nativo'];

  /* [izquierda, derecha, dimensión] · valor -2 (izq.) a +2 (dcha.) */
  const PAIRS = [
    ['Prefiero instrucciones claras', 'Prefiero decidir yo cómo hacerlo', 'autonomia'],
    ['Me gusta el trabajo práctico, con las manos', 'Me gusta planificar y organizar', 'estrategia'],
    ['Me concentro mejor con mis propias tareas', 'Disfruto el trato con clientes y compañeros', 'social'],
    ['Sigo los procesos tal como están', 'Busco mejorar cómo se hacen las cosas', 'iniciativa'],
    ['Prefiero que otro tome las decisiones difíciles', 'Me siento cómodo/a asumiendo responsabilidad', 'liderazgo'],
    ['Rindo mejor con rutina y estabilidad', 'Rindo mejor con retos y cambios', 'cambio']
  ];

  const REGION = {
    ZH: 'de', BE: 'de', BS: 'de', LU: 'de', SG: 'de', AG: 'de', TG: 'de', ZG: 'de', SO: 'de',
    GR: 'de', SZ: 'de', OTRO_DE: 'de', GE: 'fr', VD: 'fr', NE: 'fr', FR: 'fr', VS: 'fr', JU: 'fr',
    TI: 'it', TODA: 'de'
  };
  const LANG_NAME = { de: 'alemán', fr: 'francés', it: 'italiano' };

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  let current = 0;
  let evaluation = null;
  let chosenPack = null;

  /* ------------------------------------------------------------------ */
  /* TÍTULO: NOMBRE DEL SERVICIO                                        */
  /* ------------------------------------------------------------------ */
  function applyBrand() {
    $$('[data-brand]').forEach(function (el) {
      el.textContent = SERVICIO_CONFIG.brand;
      el.setAttribute('data-no-translate', '');
    });
    document.title = SERVICIO_CONFIG.brand + ' · Todos con Hernán';
  }

  /* Volver a traducir el contenido nuevo si la web está en otro idioma. */
  let retranslateTimer = null;
  function retranslate() {
    clearTimeout(retranslateTimer);
    retranslateTimer = setTimeout(function () {
      const lang = localStorage.getItem('todosConHernanLanguage') || 'es';
      if (lang === 'es') return;
      const flag = document.querySelector('.languageFlag[data-lang="' + lang + '"]');
      if (flag) flag.click();
    }, 60);
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: CONSTRUCCIÓN DE IDIOMAS Y PERSONALIDAD                     */
  /* ------------------------------------------------------------------ */
  function buildLangs() {
    $('#jbLangs').innerHTML = LANGS.map(function (l) {
      const levels = LEVELS.map(function (lv, i) {
        const checked = (l[0] === 'es' && i === 5) || (l[0] !== 'es' && i === 0) ? ' checked' : '';
        return '<label><input type="radio" name="lang_' + l[0] + '" value="' + i + '"' + checked + '><span>' + lv + '</span></label>';
      }).join('');
      return '<div class="jb-lang"><b>' + l[1] + '</b><div class="jb-levels">' + levels + '</div></div>';
    }).join('');
  }

  function buildPairs() {
    $('#jbPairs').innerHTML = PAIRS.map(function (p, idx) {
      const dots = [-2, -1, 0, 1, 2].map(function (v) {
        const label = v < 0 ? p[0] : v > 0 ? p[1] : 'Neutral';
        return '<label title="' + label + '"><input type="radio" name="pair_' + idx + '" value="' + v + '" aria-label="' + label + '"><i></i></label>';
      }).join('');
      return '<div class="jb-pair"><span>' + p[0] + '</span><div class="jb-scale">' + dots + '</div><span>' + p[1] + '</span></div>';
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: ASISTENTE POR PASOS                                        */
  /* ------------------------------------------------------------------ */
  const steps = function () { return $$('.jb-step'); };

  function showStep(i) {
    const all = steps();
    current = Math.max(0, Math.min(i, all.length - 1));
    all.forEach(function (s, k) { s.classList.toggle('is-active', k === current); });
    $('#jbStepNum').textContent = current + 1;
    $('#jbStepTotal').textContent = all.length;
    $('#jbStepTitle').textContent = all[current].dataset.title;
    $('#jbBar').style.width = ((current + 1) / all.length * 100) + '%';
    $('#jbPrev').style.visibility = current === 0 ? 'hidden' : 'visible';
    $('#jbNext').textContent = current === all.length - 1 ? 'Ver mi evaluación →' : 'Siguiente →';
    retranslate();
  }

  function setError(name, msg) {
    const el = $('[data-error-for="' + name + '"]');
    if (el) el.textContent = msg || '';
    const field = el && el.closest('.jb-field');
    if (field) field.classList.toggle('has-error', !!msg);
  }

  function validateStep() {
    const step = steps()[current];
    let ok = true;
    const form = $('#jbForm');

    $$('[data-error-for]', step).forEach(function (e) { setError(e.dataset.errorFor, ''); });

    $$('[data-required]', step).forEach(function (group) {
      const name = group.dataset.required;
      if (!form.querySelector('input[name="' + name + '"]:checked')) {
        setError(name, 'Elige una opción para continuar.');
        ok = false;
      }
    });

    $$('select[required], input[required]', step).forEach(function (el) {
      if (el.type === 'checkbox') {
        if (!el.checked) { setError(el.name, 'Necesitamos tu consentimiento para continuar.'); ok = false; }
        return;
      }
      if (!el.value.trim()) { setError(el.name, 'Este campo es necesario.'); ok = false; return; }
      if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) {
        setError(el.name, 'Revisa el email.'); ok = false;
      }
    });

    if (step.querySelector('#jbPairs')) {
      const missing = PAIRS.some(function (_, idx) { return !form.querySelector('input[name="pair_' + idx + '"]:checked'); });
      if (missing) { setError('personalidad', 'Marca un círculo en cada fila.'); ok = false; }
    }

    if (step.querySelector('#jbLangs')) {
      const data = readForm();
      const region = REGION[data.canton] || 'de';
      const any = ['de', 'fr', 'it', 'en'].some(function (l) { return data.langs[l] > 0; });
      if (!any && data.langs.es < 5) { setError('idiomas', 'Marca al menos un idioma.'); ok = false; }
      void region;
    }

    if (!ok) {
      const first = step.querySelector('.jb-error:not(:empty)');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      retranslate();
    }
    return ok;
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: LECTURA DEL FORMULARIO                                     */
  /* ------------------------------------------------------------------ */
  function readForm() {
    const f = $('#jbForm');
    const val = function (name) { const el = f.elements[name]; return el ? (el.value || '').trim() : ''; };
    const checked = function (name) { const el = f.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; };
    const langs = {};
    LANGS.forEach(function (l) { langs[l[0]] = Number(checked('lang_' + l[0]) || 0); });
    const pers = {};
    PAIRS.forEach(function (p, idx) { pers[p[2]] = Number(checked('pair_' + idx) || 0); });
    return {
      situacion: checked('situacion'),
      canton: val('canton'),
      permiso: val('permiso'),
      langs: langs,
      sector: val('sector'),
      puesto: val('puesto'),
      anios: Number(val('anios') || 0),
      aniosSuiza: Number(val('aniosSuiza') || 0),
      equipo: Number(val('equipo') || 0),
      formacion: Number(val('formacion') || 0),
      reconocido: val('reconocido'),
      pers: pers,
      docs: $$('input[name="docs"]:checked', f).map(function (i) { return i.value; }),
      paginas: Number(val('paginas') || 0),
      candidaturas: Number(val('candidaturas') || 0),
      entrevistas: Number(val('entrevistas') || 0),
      salario: val('salario').replace(/[^\d]/g, ''),
      cv: f.elements.cv && f.elements.cv.files[0] ? f.elements.cv.files[0] : null,
      nombre: val('nombre'),
      email: val('email'),
      telefono: val('telefono'),
      idiomaDocs: val('idiomaDocs')
    };
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: EVALUACIÓN                                                 */
  /* ------------------------------------------------------------------ */
  function evaluate(d) {
    const p = d.pers;
    const has = function (doc) { return d.docs.indexOf(doc) !== -1; };

    /* Orientación operativo ↔ directivo (0–100) */
    const orient = Math.round(
      Math.min(d.anios, 16) / 16 * 30 +
      d.equipo / 3 * 35 +
      d.formacion / 4 * 15 +
      (p.liderazgo + p.autonomia + p.estrategia + 6) / 12 * 20
    );
    let orientKey = 'operativo';
    if (orient >= 66) orientKey = 'directivo';
    else if (orient >= 40) orientKey = 'medio';

    const ORIENT_TEXT = {
      operativo: ['Perfil operativo', 'Tu fuerza está en la ejecución: hacer bien el trabajo del día a día. En Suiza esto se valora mucho si tu CV muestra fiabilidad, puntualidad y referencias concretas. Busca puestos donde tu experiencia práctica sea lo primero que se vea.'],
      medio: ['Perfil de mando medio', 'Tienes experiencia y criterio para coordinar. Encajas en puestos de responsable de turno, jefe/a de equipo o especialista sénior. Tu CV debe mostrar resultados medibles y personas o procesos a tu cargo.'],
      directivo: ['Perfil directivo', 'Tu experiencia y tu forma de trabajar apuntan a puestos de dirección. En Suiza estos puestos se consiguen sobre todo con una red de contactos y un LinkedIn cuidado, no solo enviando candidaturas.']
    };

    /* Tipo de personalidad */
    const ranked = Object.keys(p).sort(function (a, b) { return p[b] - p[a]; });
    const top = ranked[0];
    const PERSONA = {
      liderazgo: ['Líder', 'asumes responsabilidad y tomas decisiones'],
      estrategia: ['Organizador/a', 'planificas y pones orden'],
      social: ['Conector/a', 'creas buena relación con clientes y equipos'],
      iniciativa: ['Mejorador/a', 'buscas formas mejores de hacer las cosas'],
      autonomia: ['Independiente', 'trabajas con autonomía y criterio propio'],
      cambio: ['Resolutivo/a', 'te creces con los retos y los cambios']
    };
    let persona = PERSONA[top];
    if (p[top] <= 0) persona = ['Fiable y constante', 'sigues los procesos y das estabilidad al equipo, algo muy valorado en Suiza'];

    /* Puntuaciones */
    const region = REGION[d.canton] || 'de';
    const localLevel = d.canton === 'TODA' ? Math.max(d.langs.de, d.langs.fr) : d.langs[region];
    const needed = orientKey === 'directivo' ? 4 : orientKey === 'medio' ? 3 : 2;
    const langScore = Math.round(Math.min(100, localLevel / needed * 80 + (d.langs.en >= 3 ? 10 : 0) + (localLevel >= 5 ? 10 : 0)));

    let docScore = 0;
    if (has('cv')) docScore += 30;
    if (has('foto')) docScore += 15;
    if (has('carta')) docScore += 20;
    if (has('zeugnis')) docScore += 25;
    if (has('linkedin')) docScore += 10;
    if (d.paginas >= 3) docScore -= 15;
    docScore = Math.max(0, Math.min(100, docScore));

    let marketScore = { 0: 20, 1: 45, 3: 70, 6: 90 }[d.aniosSuiza] || 20;
    if (d.reconocido === 'si') marketScore += 10;
    if (d.reconocido === 'no' && d.formacion >= 2) marketScore -= 10;
    if (d.permiso === 'NO_UE') marketScore -= 25;
    if (d.permiso === 'CH' || d.permiso === 'C') marketScore += 5;
    marketScore = Math.max(5, Math.min(100, marketScore));

    const scores = [
      ['Idioma local (' + LANG_NAME[region] + ')', langScore],
      ['Documentos de candidatura', docScore],
      ['Encaje en el mercado suizo', marketScore]
    ];
    let rate = null;
    if (d.candidaturas > 0) {
      rate = Math.round(Math.min(100, (d.entrevistas / d.candidaturas) / 0.15 * 100));
      scores.push(['Respuesta a tus candidaturas', rate]);
    }

    /* Puntos débiles y fuertes */
    const weak = [];
    const strong = [];
    if (localLevel < needed) {
      weak.push('Tu nivel de ' + LANG_NAME[region] + ' está por debajo de lo que suelen pedir para un perfil como el tuyo (' + LEVELS[needed] + ' o más). Conviene indicarlo con un certificado o un plan de curso en marcha.');
    } else {
      strong.push('Tu nivel de ' + LANG_NAME[region] + ' es suficiente para la región donde buscas.');
    }
    if (region === 'de' && localLevel >= 2 && localLevel < 5) {
      weak.push('En la zona alemana se habla suizo-alemán. Mencionar que lo entiendes, aunque sea poco, te da ventaja.');
    }
    if (!has('cv')) weak.push('Aún no tienes CV. Sin él no puedes empezar: es lo primero que hay que preparar.');
    if (has('cv') && !has('foto')) weak.push('Tu CV no lleva foto. En Suiza casi todas las empresas la esperan, y sin ella el CV parece incompleto.');
    if (d.paginas >= 3) weak.push('Tu CV tiene 3 páginas o más. El estándar suizo es de 1 a 2 páginas, claras y en orden cronológico inverso.');
    if (!has('zeugnis')) weak.push('No tienes certificados de trabajo (Arbeitszeugnisse) ni referencias. En Suiza pesan tanto como el CV: hay que suplirlos con referencias de contacto.');
    else strong.push('Tienes certificados de trabajo o referencias, que en Suiza abren muchas puertas.');
    if (!has('carta') && d.situacion !== 'nuevo') weak.push('No tienes carta de motivación. Muchas ofertas la piden y sin ella se descarta la candidatura.');
    if (has('carta')) strong.push('Ya tienes carta de motivación: hay que adaptarla a cada oferta.');
    if (d.reconocido === 'no' && d.formacion >= 1) weak.push('Tu título no está reconocido. Para profesiones reguladas (salud, educación, oficios) el reconocimiento del SBFI es imprescindible; para el resto, conviene explicar la equivalencia en el CV.');
    if (d.reconocido === 'si') strong.push('Tu formación está reconocida en Suiza.');
    if (rate !== null && rate < 40) weak.push('Has enviado ' + (d.candidaturas >= 40 ? 'más de 30' : 'bastantes') + ' candidaturas con pocas entrevistas. El problema rara vez eres tú: suele estar en el formato y en a quién envías.');
    if (orientKey === 'directivo' && !has('linkedin')) weak.push('Para puestos directivos, un LinkedIn cuidado es casi obligatorio: muchos de estos puestos nunca se publican.');
    if (d.permiso === 'NO_UE') weak.push('Sin permiso y desde fuera de la UE, la empresa tiene que justificar tu contratación. Hay que apuntar a puestos de alta cualificación y a empresas que ya contratan internacionalmente.');
    if (d.permiso === 'C' || d.permiso === 'CH') strong.push('Tu permiso te da acceso sin trabas a cualquier empleador.');
    if (d.aniosSuiza >= 3) strong.push('Tienes experiencia laboral en Suiza, lo que más valoran las empresas.');
    if (d.langs.en >= 3) strong.push('Tu inglés te abre empresas internacionales, sobre todo en Zúrich, Basilea, Zug y Ginebra.');
    if (d.anios >= 5) strong.push('Tus ' + (d.anios >= 15 ? 'más de 15' : 'varios') + ' años de experiencia son tu mejor argumento.');
    strong.push('Tu forma de trabajar (' + persona[0].toLowerCase() + ') es un argumento que la carta de motivación debe aprovechar.');

    /* Paquete recomendado */
    let pack = 'p1';
    if (orientKey === 'directivo' || d.situacion === 'crecer' || d.situacion === 'extranjero') pack = 'p3';
    else if (d.situacion === 'rechazos' || !has('carta') || orientKey === 'medio') pack = 'p2';

    return {
      orient: orient,
      orientKey: orientKey,
      orientTitle: ORIENT_TEXT[orientKey][0],
      orientText: ORIENT_TEXT[orientKey][1],
      persona: persona,
      scores: scores,
      weak: weak.slice(0, 5),
      strong: strong.slice(0, 4),
      pack: pack
    };
  }

  function scoreColor(v) {
    if (v >= 70) return 'var(--green)';
    if (v >= 45) return 'var(--gold)';
    return 'var(--red)';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderResult(d, ev) {
    $('#jbOrientTitle').textContent = ev.orientTitle;
    $('#jbOrientText').textContent = ev.orientText;
    $('#jbPersona').innerHTML = '<b>Tu forma de trabajar: ' + escapeHtml(ev.persona[0]) + '.</b> ' +
      'Destacas porque ' + escapeHtml(ev.persona[1]) + '.';
    $('#jbScores').innerHTML = ev.scores.map(function (s) {
      return '<div class="jb-score"><div class="jb-row"><span>' + escapeHtml(s[0]) + '</span><span>' + s[1] + '/100</span></div>' +
        '<div class="jb-bar"><i style="width:0;background:' + scoreColor(s[1]) + '" data-w="' + s[1] + '"></i></div></div>';
    }).join('');
    $('#jbWeak').innerHTML = ev.weak.length
      ? ev.weak.map(function (w) { return '<li>' + escapeHtml(w) + '</li>'; }).join('')
      : '<li>No vemos fallos graves. Con unos documentos bien adaptados a cada oferta, tienes buenas opciones.</li>';
    $('#jbStrong').innerHTML = ev.strong.map(function (w) { return '<li>' + escapeHtml(w) + '</li>'; }).join('');

    const res = $('#jbResult');
    res.classList.add('is-visible');
    $('#jbForm').style.display = 'none';
    requestAnimationFrame(function () {
      $('#jbOrientDot').style.left = ev.orient + '%';
      $$('#jbScores i').forEach(function (i) { i.style.width = i.dataset.w + '%'; });
    });

    /* Paquete recomendado */
    $$('.jb-pack').forEach(function (p) {
      const reco = p.dataset.pack === ev.pack;
      p.classList.toggle('is-reco', reco);
      const btn = p.querySelector('[data-choose]');
      btn.classList.toggle('jb-btn-red', reco);
      btn.classList.toggle('jb-btn-ghost', !reco);
    });
    $('#jbPackIntro').textContent = (d.nombre ? d.nombre + ', según' : 'Según') +
      ' tu evaluación te recomendamos «' + PACKS[ev.pack].name + '». Documentos en PDF y Word, entregados en 48 horas y con 48 horas de soporte.';
    $('#jbToPacks').textContent = 'Ver «' + PACKS[ev.pack].name + '», el paquete que te recomendamos →';

    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    retranslate();
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: PEDIDO Y ENVÍO                                             */
  /* ------------------------------------------------------------------ */
  function payOnline() {
    const links = SERVICIO_CONFIG.payment.links || {};
    return SERVICIO_CONFIG.payment.enabled && !!links[chosenPack];
  }

  function renderOrder() {
    const d = readForm();
    const pack = PACKS[chosenPack];
    const rows = [['Paquete', pack.name], ['Precio', 'CHF ' + pack.price], ['Entrega', 'En 48 horas, PDF + Word']];
    if (d.nombre) rows.push(['Nombre', d.nombre]);
    if (d.email) rows.push(['Email', d.email]);
    if (evaluation) rows.push(['Perfil', evaluation.orientTitle]);
    if (d.cv) rows.push(['CV adjunto', d.cv.name]);
    $('#jbSummary').innerHTML = rows.map(function (r) {
      return '<dt>' + escapeHtml(r[0]) + '</dt><dd>' + escapeHtml(r[1]) + '</dd>';
    }).join('');
    $('#jbNoProfile').style.display = evaluation ? 'none' : 'block';

    const enabled = SERVICIO_CONFIG.payment.enabled;
    $('#jbPay').style.display = enabled ? 'grid' : 'none';
    $('#jbPayTitle').textContent = enabled ? 'Forma de pago' : 'Enviar solicitud';
    $('#jbPayNote').textContent = enabled
      ? 'Pago seguro. Empezamos a trabajar en cuanto se confirma el pago.'
      : 'No pagas nada ahora. Hernán revisa tu solicitud y te escribe en menos de 24 horas con los siguientes pasos y las instrucciones de pago (Twint o transferencia).';
    $('#jbConfirm').textContent = enabled ? 'Confirmar y pagar CHF ' + pack.price : 'Enviar solicitud a Hernán';

    $('#jbOrderGrid').style.display = '';
    $('#jbDone').classList.remove('is-visible');
    const order = $('#jbOrder');
    order.classList.add('is-visible');
    order.scrollIntoView({ behavior: 'smooth', block: 'start' });
    retranslate();
  }

  function summaryText(d) {
    const pack = PACKS[chosenPack];
    const lines = [
      'Nueva solicitud · ' + SERVICIO_CONFIG.brand,
      'Paquete: ' + pack.name + ' (CHF ' + pack.price + ')',
      'Nombre: ' + (d.nombre || '-'),
      'Email: ' + (d.email || '-'),
      'WhatsApp: ' + (d.telefono || '-')
    ];
    if (evaluation) {
      lines.push('Perfil: ' + evaluation.orientTitle + ' · ' + evaluation.persona[0]);
      lines.push('Puesto: ' + d.puesto + ' (' + d.sector + ')');
      lines.push('Cantón: ' + d.canton + ' · Permiso: ' + d.permiso);
      lines.push('Idiomas: ' + LANGS.map(function (l) { return l[0].toUpperCase() + ' ' + LEVELS[d.langs[l[0]]]; }).join(', '));
    }
    if (SERVICIO_CONFIG.payment.enabled) {
      const pay = $('input[name="pago"]:checked');
      lines.push('Pago: ' + (pay ? pay.value : '-'));
    }
    return lines.join('\n');
  }

  async function confirmOrder() {
    const d = readForm();
    const btn = $('#jbConfirm');
    btn.disabled = true;
    const text = summaryText(d);
    let sent = false;

    if (SERVICIO_CONFIG.formEndpoint) {
      try {
        const fd = new FormData();
        fd.append('resumen', text);
        fd.append('paquete', chosenPack);
        fd.append('email', d.email);
        fd.append('nombre', d.nombre);
        fd.append('datos', JSON.stringify(Object.assign({}, d, { cv: d.cv ? d.cv.name : null, evaluacion: evaluation })));
        if (d.cv) fd.append('cv', d.cv);
        const r = await fetch(SERVICIO_CONFIG.formEndpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
        sent = r.ok;
      } catch (_) { sent = false; }
    }

    const pay = $('input[name="pago"]:checked');
    if (payOnline() && pay && pay.value !== 'transferencia') {
      location.href = SERVICIO_CONFIG.payment.links[chosenPack];
      return;
    }

    let title = '¡Solicitud enviada!';
    let msg = 'Gracias' + (d.nombre ? ', ' + d.nombre : '') + '. Hernán revisa tu caso y te escribe en menos de 24 horas a ' + (d.email || 'tu email') + '. Tus documentos llegan 48 horas después del pago.';

    if (!sent && SERVICIO_CONFIG.whatsapp) {
      window.open('https://wa.me/' + SERVICIO_CONFIG.whatsapp + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      msg = 'Se ha abierto WhatsApp con tu solicitud ya escrita: solo tienes que pulsar Enviar.' + (d.cv ? ' Adjunta allí también tu CV.' : '');
    } else if (!sent && SERVICIO_CONFIG.email) {
      location.href = 'mailto:' + SERVICIO_CONFIG.email + '?subject=' + encodeURIComponent('Solicitud ' + SERVICIO_CONFIG.brand + ' · ' + PACKS[chosenPack].name) + '&body=' + encodeURIComponent(text);
      msg = 'Se ha abierto tu email con la solicitud ya escrita: solo tienes que enviarla.' + (d.cv ? ' Adjunta también tu CV.' : '');
    } else if (!sent) {
      title = 'Vista previa: solicitud lista';
      msg = 'Esta página está en modo vista previa y no ha enviado nada. Cuando se configure el WhatsApp o el email de Hernán, la solicitud le llegará directamente.';
    }

    $('#jbDoneTitle').textContent = title;
    $('#jbDoneText').textContent = msg;
    $('#jbOrderGrid').style.display = 'none';
    $('#jbDone').classList.add('is-visible');
    btn.disabled = false;
    retranslate();
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: SUBIDA DEL CV                                              */
  /* ------------------------------------------------------------------ */
  function setupUpload() {
    const drop = $('#jbDrop');
    const input = $('#jbCv');
    const show = function () {
      const file = input.files[0];
      setError('cv', '');
      if (!file) { $('#jbFileName').textContent = ''; return; }
      if (file.size > 8 * 1024 * 1024) {
        input.value = '';
        $('#jbFileName').textContent = '';
        setError('cv', 'El archivo pesa más de 8 MB.');
        return;
      }
      $('#jbFileName').textContent = '✓ ' + file.name;
    };
    input.addEventListener('change', show);
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); });
    });
    drop.addEventListener('drop', function (e) {
      if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; show(); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: INICIO                                                     */
  /* ------------------------------------------------------------------ */
  function init() {
    applyBrand();
    buildLangs();
    buildPairs();
    setupUpload();
    showStep(0);

    $('#jbNext').addEventListener('click', function () {
      if (!validateStep()) return;
      if (current < steps().length - 1) {
        showStep(current + 1);
        $('#jbForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const d = readForm();
      evaluation = evaluate(d);
      renderResult(d, evaluation);
    });
    $('#jbPrev').addEventListener('click', function () { showStep(current - 1); });

    /* Avanzar con Enter en los campos de texto */
    $('#jbForm').addEventListener('submit', function (e) { e.preventDefault(); $('#jbNext').click(); });

    $$('[data-choose]').forEach(function (b) {
      b.addEventListener('click', function () { chosenPack = b.dataset.choose; renderOrder(); });
    });
    $('#jbConfirm').addEventListener('click', confirmOrder);

    /* Si cambia la configuración (p. ej. activar o quitar el pago), refrescar el pedido. */
    document.addEventListener('jobhernan:config', function () {
      if (chosenPack && $('#jbOrder').classList.contains('is-visible')) renderOrder();
    });

    if (SERVICIO_CONFIG.whatsapp) {
      const a = document.createElement('a');
      a.className = 'jb-btn jb-btn-green';
      a.href = 'https://wa.me/' + SERVICIO_CONFIG.whatsapp;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = '💬 WhatsApp';
      $('#jbContact').appendChild(a);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
