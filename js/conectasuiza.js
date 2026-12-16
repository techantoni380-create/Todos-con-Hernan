/* ==========================================================================
   CONECTASUIZA · Servicio de CV en Suiza · Todos con Hernán
   Profiling por pasos, evaluación al instante y CV + carta escritos por IA.
   Todo funciona en el navegador (la web es estática, en GitHub Pages).
   ========================================================================== */

/* ==========================================================================
   TÍTULO: CONFIGURACIÓN · lo único que hay que tocar
   ========================================================================== */
const SERVICIO_CONFIG = {
  /* Nombre del servicio: se cambia aquí y aparece en toda la página. */
  brand: 'ConectaSuiza',

  /* Dirección del Worker de Cloudflare que escribe el CV con IA
     (ver worker/LEEME-conectasuiza-ia.txt). Vacío = modo vista previa:
     se muestra un CV de ejemplo hecho con las respuestas, sin IA. */
  aiEndpoint: 'https://conectasuiza-ia.techantoni380.workers.dev'
};

(function () {
  'use strict';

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


    return {
      orient: orient,
      orientKey: orientKey,
      orientTitle: ORIENT_TEXT[orientKey][0],
      orientText: ORIENT_TEXT[orientKey][1],
      persona: persona,
      scores: scores,
      weak: weak.slice(0, 5),
      strong: strong.slice(0, 4)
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

    $('#jbToPacks').textContent = (d.nombre ? d.nombre + ', pide' : 'Pide') + ' tu CV y tu carta gratis →';

    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    retranslate();
  }

  /* ------------------------------------------------------------------ */
  /* TÍTULO: GENERADOR DE CV Y CARTA CON IA                             */
  /* ------------------------------------------------------------------ */
  const DOC_TEXT = {
    de: {
      cv: 'Lebenslauf', carta: 'Bewerbungsschreiben', perfil: 'Profil', experiencia: 'Berufserfahrung',
      formacion: 'Ausbildung', idiomas: 'Sprachen', competencias: 'Kompetenzen', datos: 'Persönliche Angaben',
      wohnort: 'Wohnregion', permiso: 'Aufenthaltsbewilligung', email: 'E-Mail', tel: 'Telefon',
      referencias: 'Arbeitszeugnisse und Referenzen auf Anfrage.', foto: 'Foto hinzufügen', hoy: 'de-CH',
      levels: ['', 'Grundkenntnisse (A1–A2)', 'Gute Kenntnisse (B1)', 'Sehr gute Kenntnisse (B2)', 'Verhandlungssicher (C1–C2)', 'Muttersprache'],
      langs: { de: 'Deutsch', fr: 'Französisch', it: 'Italienisch', en: 'Englisch', es: 'Spanisch' }
    },
    es: {
      cv: 'Currículum vitae', carta: 'Carta de motivación', perfil: 'Perfil', experiencia: 'Experiencia profesional',
      formacion: 'Formación', idiomas: 'Idiomas', competencias: 'Competencias', datos: 'Datos personales',
      wohnort: 'Región', permiso: 'Permiso de residencia', email: 'Email', tel: 'Teléfono',
      referencias: 'Certificados de trabajo y referencias a petición.', foto: 'Añadir foto', hoy: 'es-ES',
      levels: ['', 'Básico (A1–A2)', 'Intermedio (B1)', 'Avanzado (B2)', 'Dominio (C1–C2)', 'Lengua materna'],
      langs: { de: 'Alemán', fr: 'Francés', it: 'Italiano', en: 'Inglés', es: 'Español' }
    },
    fr: {
      cv: 'Curriculum vitae', carta: 'Lettre de motivation', perfil: 'Profil', experiencia: 'Expérience professionnelle',
      formacion: 'Formation', idiomas: 'Langues', competencias: 'Compétences', datos: 'Données personnelles',
      wohnort: 'Région', permiso: 'Permis de séjour', email: 'E-mail', tel: 'Téléphone',
      referencias: 'Certificats de travail et références sur demande.', foto: 'Ajouter une photo', hoy: 'fr-CH',
      levels: ['', 'Notions (A1–A2)', 'Intermédiaire (B1)', 'Avancé (B2)', 'Courant (C1–C2)', 'Langue maternelle'],
      langs: { de: 'Allemand', fr: 'Français', it: 'Italien', en: 'Anglais', es: 'Espagnol' }
    },
    en: {
      cv: 'Curriculum vitae', carta: 'Cover letter', perfil: 'Profile', experiencia: 'Work experience',
      formacion: 'Education', idiomas: 'Languages', competencias: 'Skills', datos: 'Personal details',
      wohnort: 'Region', permiso: 'Residence permit', email: 'Email', tel: 'Phone',
      referencias: 'Work certificates and references available on request.', foto: 'Add photo', hoy: 'en-GB',
      levels: ['', 'Basic (A1–A2)', 'Intermediate (B1)', 'Upper intermediate (B2)', 'Fluent (C1–C2)', 'Native'],
      langs: { de: 'German', fr: 'French', it: 'Italian', en: 'English', es: 'Spanish' }
    }
  };
  const CANTON_NAME = {
    ZH: 'Zürich', BE: 'Bern', BS: 'Basel', LU: 'Luzern', SG: 'St. Gallen', AG: 'Aargau', TG: 'Thurgau', ZG: 'Zug',
    SO: 'Solothurn', GR: 'Graubünden', SZ: 'Schwyz', OTRO_DE: 'Deutschschweiz', GE: 'Genève', VD: 'Vaud',
    NE: 'Neuchâtel', FR: 'Fribourg', VS: 'Valais', JU: 'Jura', TI: 'Ticino', TODA: 'Schweiz'
  };
  const PERMIT_NAME = {
    CH: 'Schweizer/in', C: 'C', B: 'B', L: 'L', G: 'G', F_N: 'F / N', UE_SIN: 'EU/EFTA', NO_UE: ''
  };
  const SCRIPT_BASE = document.currentScript ? new URL('.', document.currentScript.src).href : 'js/';

  let generated = null;
  let photoUrl = '';

  /* Lee el texto de un PDF en el navegador (pdf.js de la propia web). */
  async function pdfText(file) {
    try {
      const pdfjs = await import(SCRIPT_BASE + 'pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = SCRIPT_BASE + 'pdfjs/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = '';
      for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map(function (it) { return it.str; }).join(' ') + '\n';
      }
      return text.replace(/[ \t]+/g, ' ').trim().slice(0, 12000);
    } catch (_) {
      return '';
    }
  }

  function aiInput(d, cvText) {
    const idiomas = {};
    LANGS.forEach(function (l) { if (d.langs[l[0]] > 0) idiomas[l[1]] = LEVELS[d.langs[l[0]]]; });
    const sel = function (id) { const el = $(id); return el && el.selectedIndex > 0 ? el.options[el.selectedIndex].text : ''; };
    return {
      idioma: d.idiomaDocs || 'de',
      perfil: {
        nombre: d.nombre, email: d.email, telefono: d.telefono,
        region: CANTON_NAME[d.canton] || '', permiso: sel('#jbPermiso'),
        sector: d.sector, puesto: d.puesto, experiencia: sel('#jbAnios'), experienciaSuiza: sel('#jbSuiza'),
        equipo: sel('#jbEquipo'), formacion: sel('#jbFormacion'), tituloReconocido: sel('#jbReconocido'),
        idiomas: idiomas, documentos: d.docs, situacion: d.situacion
      },
      evaluacion: evaluation ? { orientacion: evaluation.orientTitle, formaDeTrabajar: evaluation.persona[0] } : null,
      experienciaTexto: ($('#jbExperiencia') ? $('#jbExperiencia').value : '').trim().slice(0, 6000),
      cvTexto: cvText || ''
    };
  }

  /* Ejemplo local cuando aún no hay IA conectada (vista previa). */
  function demoDocs(d) {
    const lang = DOC_TEXT[d.idiomaDocs] ? d.idiomaDocs : 'de';
    const de = lang === 'de';
    const puesto = d.puesto || (de ? 'Fachkraft' : 'Profesional');
    const lines = ($('#jbExperiencia') ? $('#jbExperiencia').value : '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    const experiencia = lines.length ? lines.map(function (l) {
      const m = l.match(/^([\d\s–\-\/.]+|[^·:]{0,14}\d{4}[^·:]*)\s*[·:]\s*(.+)$/);
      return m ? { periodo: m[1].trim(), puesto: m[2].trim(), empresa: '', logros: [] } : { periodo: '', puesto: l, empresa: '', logros: [] };
    }) : [{
      periodo: '2019 – 2024', puesto: puesto, empresa: de ? 'Beispielfirma AG, Zürich' : 'Empresa de ejemplo, Madrid',
      logros: de ? ['Selbständige Erledigung der täglichen Aufgaben mit hoher Qualität.', 'Einarbeitung neuer Mitarbeitender.']
                 : ['Organización del trabajo diario con alta calidad.', 'Formación de nuevos compañeros.']
    }];
    const name = d.nombre || 'Laura Ejemplo';
    return {
      cv: {
        nombre: name,
        titular: puesto,
        perfil: de
          ? 'Engagierte/r ' + puesto + ' mit Erfahrung im Bereich ' + (d.sector || 'Dienstleistung') + '. Zuverlässig, lernbereit und motiviert, mich in einem Schweizer Team einzubringen.'
          : puesto + ' con experiencia en ' + (d.sector || 'el sector') + '. Persona fiable, con ganas de aprender y motivada para aportar a un equipo en Suiza.',
        experiencia: experiencia,
        formacion: [{ periodo: '', titulo: ($('#jbFormacion') && $('#jbFormacion').selectedIndex > 0) ? $('#jbFormacion').options[$('#jbFormacion').selectedIndex].text : (de ? 'Berufsausbildung' : 'Formación profesional'), centro: '' }],
        competencias: de ? ['Teamfähigkeit', 'Zuverlässigkeit', 'Belastbarkeit', 'Kundenorientierung'] : ['Trabajo en equipo', 'Fiabilidad', 'Resistencia al estrés', 'Orientación al cliente']
      },
      carta: {
        asunto: de ? 'Bewerbung als ' + puesto : 'Candidatura para el puesto de ' + puesto,
        saludo: de ? 'Sehr geehrte Damen und Herren' : 'Estimados señores y señoras:',
        parrafos: de ? [
          'Mit grossem Interesse bewerbe ich mich als ' + puesto + '. Die Arbeit in der Schweiz reizt mich besonders, weil Qualität, Zuverlässigkeit und Teamgeist hier einen hohen Stellenwert haben – Werte, die auch mich auszeichnen.',
          'In meiner bisherigen Tätigkeit habe ich gelernt, selbständig und sorgfältig zu arbeiten und auch in hektischen Momenten den Überblick zu behalten.',
          'Gerne überzeuge ich Sie in einem persönlichen Gespräch von meiner Motivation. Ich freue mich auf Ihre Rückmeldung.'
        ] : [
          'Me dirijo a ustedes con gran interés por el puesto de ' + puesto + '. Trabajar en Suiza me motiva especialmente porque aquí se valoran la calidad, la fiabilidad y el trabajo en equipo, valores que también me definen.',
          'En mi experiencia he aprendido a trabajar de forma autónoma y cuidadosa, y a mantener la calma en los momentos de más trabajo.',
          'Me encantaría explicarles mi motivación en una entrevista personal. Quedo a la espera de su respuesta.'
        ],
        despedida: de ? 'Freundliche Grüsse' : 'Atentamente,'
      },
      demo: true
    };
  }

  function list(arr) { return Array.isArray(arr) ? arr.filter(Boolean) : []; }

  function renderDocs(d, out) {
    const lang = DOC_TEXT[out.idioma || d.idiomaDocs] ? (out.idioma || d.idiomaDocs) : 'de';
    const T = DOC_TEXT[lang];
    const e = escapeHtml;
    const cv = out.cv || {};
    const carta = out.carta || {};
    const contact = [d.email, d.telefono, CANTON_NAME[d.canton]].filter(Boolean).map(e).join(' · ');
    const idiomas = LANGS.filter(function (l) { return d.langs[l[0]] > 0; }).sort(function (a, b) { return d.langs[b[0]] - d.langs[a[0]]; })
      .map(function (l) { return '<li><b>' + e(T.langs[l[0]]) + '</b> – ' + e(T.levels[d.langs[l[0]]]) + '</li>'; }).join('');
    const photo = '<button type="button" class="jb-photo" data-no-translate title="' + e(T.foto) + '">' +
      (photoUrl ? '<img src="' + photoUrl + '" alt="">' : '<span>📷<br>' + e(T.foto) + '</span>') + '</button>';
    const row = function (periodo, main, sub, items) {
      return '<div class="jb-row-doc"><div class="jb-when">' + e(periodo || '') + '</div><div><b>' + e(main || '') + '</b>' +
        (sub ? '<div class="jb-sub-doc">' + e(sub) + '</div>' : '') +
        (list(items).length ? '<ul>' + list(items).map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
    };
    const permit = PERMIT_NAME[d.permiso];
    const datos = [
      d.canton ? '<li><b>' + e(T.wohnort) + ':</b> ' + e(CANTON_NAME[d.canton]) + '</li>' : '',
      permit ? '<li><b>' + e(T.permiso) + ':</b> ' + e(permit) + '</li>' : ''
    ].join('');
    const today = new Date().toLocaleDateString(T.hoy, { day: 'numeric', month: 'long', year: 'numeric' });

    $('#jbDocs').innerHTML =
      '<article class="jb-doc" data-no-translate contenteditable="true" spellcheck="true" lang="' + lang + '">' +
        '<header class="jb-doc-head"><div><p class="jb-doc-kicker">' + e(T.cv) + '</p><h1>' + e(cv.nombre || d.nombre) + '</h1>' +
        '<p class="jb-doc-role">' + e(cv.titular || d.puesto) + '</p><p class="jb-doc-contact">' + contact + '</p></div>' + photo + '</header>' +
        (cv.perfil ? '<h2>' + e(T.perfil) + '</h2><p>' + e(cv.perfil) + '</p>' : '') +
        (list(cv.experiencia).length ? '<h2>' + e(T.experiencia) + '</h2>' + list(cv.experiencia).map(function (x) {
          return row(x.periodo, x.puesto, x.empresa, x.logros);
        }).join('') : '') +
        (list(cv.formacion).length ? '<h2>' + e(T.formacion) + '</h2>' + list(cv.formacion).map(function (x) {
          return row(x.periodo, x.titulo, x.centro, []);
        }).join('') : '') +
        (idiomas ? '<h2>' + e(T.idiomas) + '</h2><ul class="jb-cols">' + idiomas + '</ul>' : '') +
        (list(cv.competencias).length ? '<h2>' + e(T.competencias) + '</h2><ul class="jb-cols">' + list(cv.competencias).map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '') +
        (datos ? '<h2>' + e(T.datos) + '</h2><ul class="jb-cols">' + datos + '</ul>' : '') +
        '<p class="jb-doc-foot">' + e(T.referencias) + '</p>' +
      '</article>' +
      '<article class="jb-doc jb-letter" data-no-translate contenteditable="true" spellcheck="true" lang="' + lang + '">' +
        '<p class="jb-sender"><b>' + e(cv.nombre || d.nombre) + '</b><br>' + contact + '</p>' +
        '<p class="jb-date">' + e(CANTON_NAME[d.canton] && d.canton !== 'TODA' ? CANTON_NAME[d.canton] + ', ' : '') + e(today) + '</p>' +
        '<p class="jb-subject"><b>' + e(carta.asunto || '') + '</b></p>' +
        '<p>' + e(carta.saludo || '') + '</p>' +
        list(carta.parrafos).map(function (p) { return '<p>' + e(p) + '</p>'; }).join('') +
        '<p>' + e(carta.despedida || '') + '</p><p class="jb-sign">' + e(cv.nombre || d.nombre) + '</p>' +
      '</article>';

    $('#jbGenNote').textContent = out.demo
      ? 'Vista previa: esto es un EJEMPLO hecho con tus respuestas. Cuando la IA esté conectada, aquí aparecerá tu CV escrito por ella. Puedes hacer clic en cualquier texto para cambiarlo.'
      : 'Escrito por inteligencia artificial: revísalo bien antes de enviarlo. Haz clic en cualquier texto para cambiarlo, añade tu foto y descarga el PDF.';
  }

  async function generate() {
    const d = readForm();
    const sec = $('#generar');
    sec.hidden = false;
    $('#jbDocs').innerHTML = '';
    $('#jbGenError').hidden = true;
    $('#jbLoading').hidden = false;
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    retranslate();

    let out = null;
    try {
      if (SERVICIO_CONFIG.aiEndpoint) {
        const cvText = d.cv ? await pdfText(d.cv) : '';
        const r = await fetch(SERVICIO_CONFIG.aiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(aiInput(d, cvText))
        });
        const data = await r.json().catch(function () { return null; });
        if (!r.ok || !data || !data.cv) throw new Error((data && data.error) || 'error');
        out = data;
      } else {
        await new Promise(function (res) { setTimeout(res, 1200); });
        out = demoDocs(d);
      }
    } catch (err) {
      $('#jbLoading').hidden = true;
      const el = $('#jbGenError');
      el.textContent = err && err.message === 'limite'
        ? 'Hoy se han creado muchos CVs y la IA ha llegado a su límite diario. Vuelve a intentarlo mañana.'
        : 'La IA no ha podido escribir tu CV ahora mismo. Inténtalo de nuevo en unos minutos.';
      el.hidden = false;
      retranslate();
      return;
    }
    generated = out;
    $('#jbLoading').hidden = true;
    renderDocs(d, out);
    retranslate();
  }

  function setupGenerator() {
    $('#jbToPacks').addEventListener('click', function (e) { e.preventDefault(); generate(); });
    $('#jbRegen').addEventListener('click', generate);
    $('#jbPdf').addEventListener('click', function () {
      document.body.classList.add('jb-printing');
      try { window.print(); } catch (_) { /* algunos visores no permiten imprimir */ }
      setTimeout(function () { document.body.classList.remove('jb-printing'); }, 500);
    });
    $('#jbPhoto').addEventListener('change', function () {
      const f = this.files[0];
      if (!f) return;
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = URL.createObjectURL(f);
      $$('.jb-photo').forEach(function (b) { b.innerHTML = '<img src="' + photoUrl + '" alt="">'; });
    });
    $('#jbDocs').addEventListener('click', function (e) {
      if (e.target.closest('.jb-photo')) { e.preventDefault(); $('#jbPhoto').click(); }
    });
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

    setupGenerator();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
