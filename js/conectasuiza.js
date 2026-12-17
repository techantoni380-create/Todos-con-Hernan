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
    $('#jbNext').textContent = current === all.length - 1 ? 'Ver mi CV y mis oportunidades →' : 'Siguiente →';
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
      ciudad: val('ciudad').trim(),
      destinos: val('destino').split(/[,;\/]| y /).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5),
      edad: val('edad'),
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
        region: CANTON_NAME[d.canton] || '', ciudad: d.ciudad, edad: d.edad, permiso: sel('#jbPermiso'),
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
    const contact = [d.email, d.telefono, d.ciudad || CANTON_NAME[d.canton]].filter(Boolean).map(e).join(' · ');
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
      (d.ciudad || d.canton) ? '<li><b>' + e(T.wohnort) + ':</b> ' + e(d.ciudad || CANTON_NAME[d.canton]) + '</li>' : '',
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
        '<p class="jb-date">' + e(d.ciudad ? d.ciudad + ', ' : CANTON_NAME[d.canton] && d.canton !== 'TODA' ? CANTON_NAME[d.canton] + ', ' : '') + e(today) + '</p>' +
        '<p class="jb-subject"><b>' + e(carta.asunto || '') + '</b></p>' +
        '<p>' + e(carta.saludo || '') + '</p>' +
        list(carta.parrafos).map(function (p) { return '<p>' + e(p) + '</p>'; }).join('') +
        '<p>' + e(carta.despedida || '') + '</p><p class="jb-sign">' + e(cv.nombre || d.nombre) + '</p>' +
      '</article>';

    $('#jbGenNote').textContent = out.demo
      ? 'Vista previa: esto es un EJEMPLO hecho con tus respuestas. Cuando la IA esté conectada, aquí aparecerá tu CV escrito por ella. Puedes hacer clic en cualquier texto para cambiarlo.'
      : 'Escrito por inteligencia artificial: revísalo bien antes de enviarlo. Haz clic en cualquier texto para cambiarlo, añade tu foto y descarga el PDF.';
  }

  async function generate(auto) {
    const d = readForm();
    const sec = $('#generar');
    sec.hidden = false;
    $('#jbDocs').innerHTML = '';
    $('#jbGenError').hidden = true;
    $('#jbLoading').hidden = false;
    if (auto !== true) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    termFromCv(d, out);
    retranslate();
  }

  function setupGenerator() {
    $('#jbToPacks').addEventListener('click', function (e) { e.preventDefault(); $('#generar').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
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
  /* TÍTULO: OPORTUNIDADES (empresas, ofertas, idiomas, Lehre)           */
  /* Solo enlaces verificables: búsquedas ya filtradas en portales       */
  /* reales y mapas. Nunca se inventan ofertas ni empresas.              */
  /* ------------------------------------------------------------------ */
  const SECTOR_INFO = {
    'Gastronomía y hostelería': { kw: { de: 'Koch', fr: 'cuisinier', it: 'cuoco' }, emp: ['restaurant', 'hotel', 'heim', 'spital'],
      lehre: { de: ['Koch/Köchin EFZ', 'Küchenangestellte/r EBA', 'Restaurationsfachmann/-frau EFZ', 'Hotelfachmann/-frau EFZ'], fr: ['Cuisinier/ère CFC', 'Employé/e en cuisine AFP', 'Spécialiste en restauration CFC', 'Spécialiste en hôtellerie CFC'] } },
    'Limpieza y mantenimiento': { kw: { de: 'Reinigung', fr: 'nettoyage', it: 'pulizia' }, emp: ['reinigung', 'spital', 'hotel', 'temporaer'],
      lehre: { de: ['Fachmann/-frau Betriebsunterhalt EFZ', 'Gebäudereiniger/in EFZ', 'Unterhaltspraktiker/in EBA'], fr: ['Agent/e d\'exploitation CFC', 'Agent/e de propreté CFC', 'Praticien/ne en entretien AFP'] } },
    'Construcción y oficios': { kw: { de: 'Bau', fr: 'construction', it: 'edilizia' }, emp: ['bau', 'temporaer', 'industrie', 'gemeinde'],
      lehre: { de: ['Maurer/in EFZ', 'Baupraktiker/in EBA', 'Maler/in EFZ', 'Elektroinstallateur/in EFZ'], fr: ['Maçon/ne CFC', 'Aide-maçon/ne AFP', 'Peintre CFC', 'Installateur/trice-électricien/ne CFC'] } },
    'Logística y transporte': { kw: { de: 'Logistik', fr: 'logistique', it: 'logistica' }, emp: ['logistik', 'laden', 'industrie', 'temporaer'],
      lehre: { de: ['Logistiker/in EFZ', 'Logistiker/in EBA', 'Strassentransportfachmann/-frau EFZ'], fr: ['Logisticien/ne CFC', 'Logisticien/ne AFP', 'Conducteur/trice de véhicules lourds CFC'] } },
    'Salud y cuidados': { kw: { de: 'Pflege', fr: 'soins', it: 'cure' }, emp: ['spital', 'heim', 'spitex', 'temporaer'],
      lehre: { de: ['Fachmann/-frau Gesundheit EFZ (FaGe)', 'Assistent/in Gesundheit und Soziales EBA', 'Pflegehelfer/in SRK (Kurs)'], fr: ['Assistant/e en soins et santé communautaire CFC (ASSC)', 'Aide en soins et accompagnement AFP', 'Auxiliaire de santé CRS (cours)'] } },
    'Comercio y ventas': { kw: { de: 'Verkauf', fr: 'vente', it: 'vendita' }, emp: ['laden', 'logistik', 'temporaer', 'restaurant'],
      lehre: { de: ['Detailhandelsfachmann/-frau EFZ', 'Detailhandelsassistent/in EBA'], fr: ['Gestionnaire du commerce de détail CFC', 'Assistant/e du commerce de détail AFP'] } },
    'Administración y finanzas': { kw: { de: 'Sachbearbeiter', fr: 'employé de commerce', it: 'impiegato' }, emp: ['bank', 'gemeinde', 'uni', 'spital'],
      lehre: { de: ['Kaufmann/Kauffrau EFZ', 'Büroassistent/in EBA'], fr: ['Employé/e de commerce CFC', 'Assistant/e de bureau AFP'] } },
    'Tecnología e informática': { kw: { de: 'Informatik', fr: 'informatique', it: 'informatica' }, emp: ['it', 'bank', 'uni', 'spital'],
      lehre: { de: ['Informatiker/in EFZ', 'ICT-Fachmann/-frau EFZ', 'Mediamatiker/in EFZ'], fr: ['Informaticien/ne CFC', 'Opérateur/trice en informatique CFC', 'Médiamaticien/ne CFC'] } },
    'Ingeniería e industria': { kw: { de: 'Produktion', fr: 'production', it: 'produzione' }, emp: ['industrie', 'temporaer', 'uni', 'logistik'],
      lehre: { de: ['Polymechaniker/in EFZ', 'Produktionsmechaniker/in EFZ', 'Automatiker/in EFZ', 'Mechanikpraktiker/in EBA'], fr: ['Polymécanicien/ne CFC', 'Mécanicien/ne de production CFC', 'Automaticien/ne CFC', 'Praticien/ne en mécanique AFP'] } },
    'Educación y social': { kw: { de: 'Betreuung', fr: 'éducateur', it: 'educatore' }, emp: ['schule', 'heim', 'gemeinde', 'uni'],
      lehre: { de: ['Fachmann/-frau Betreuung EFZ (FaBe)', 'Assistent/in Gesundheit und Soziales EBA'], fr: ['Assistant/e socio-éducatif/ve CFC (ASE)', 'Aide en soins et accompagnement AFP'] } },
    'Marketing y comunicación': { kw: { de: 'Marketing', fr: 'marketing', it: 'marketing' }, emp: ['agentur', 'laden', 'bank', 'uni'],
      lehre: { de: ['Kaufmann/Kauffrau EFZ', 'Mediamatiker/in EFZ', 'Grafiker/in EFZ'], fr: ['Employé/e de commerce CFC', 'Médiamaticien/ne CFC', 'Graphiste CFC'] } },
    'Otro': { kw: { de: '', fr: '', it: '' }, emp: ['temporaer', 'gemeinde', 'spital', 'laden'], lehre: { de: [], fr: [] } }
  };

  /* Tipos de empleador: [icono, nombre, búsqueda de) en cada idioma] */
  const EMPLOYERS = {
    spital: ['🏥', 'Hospitales y clínicas', { de: 'Spital', fr: 'hôpital', it: 'ospedale' }],
    heim: ['🏡', 'Residencias de mayores', { de: 'Alters- und Pflegeheim', fr: 'EMS établissement médico-social', it: 'casa per anziani' }],
    spitex: ['🚑', 'Cuidados a domicilio (Spitex)', { de: 'Spitex', fr: 'soins à domicile', it: 'Spitex servizio cure a domicilio' }],
    hotel: ['🏨', 'Hoteles', { de: 'Hotel', fr: 'hôtel', it: 'albergo' }],
    restaurant: ['🍽️', 'Restaurantes y catering', { de: 'Restaurant', fr: 'restaurant', it: 'ristorante' }],
    uni: ['🎓', 'Universidades y escuelas superiores', { de: 'Universität Hochschule', fr: 'université haute école', it: 'università' }],
    gemeinde: ['🏛️', 'Ayuntamiento y administración pública', { de: 'Gemeindeverwaltung', fr: 'administration communale', it: 'amministrazione comunale' }],
    temporaer: ['🤝', 'Agencias de trabajo temporal', { de: 'Temporärbüro Personalvermittlung', fr: 'agence de placement', it: 'agenzia di collocamento' }],
    industrie: ['🏭', 'Industria y fábricas', { de: 'Industrie Produktion', fr: 'entreprise industrielle', it: 'azienda industriale' }],
    logistik: ['📦', 'Centros logísticos', { de: 'Logistikzentrum', fr: 'centre logistique', it: 'centro logistico' }],
    reinigung: ['🧽', 'Empresas de limpieza', { de: 'Reinigungsfirma', fr: 'entreprise de nettoyage', it: 'impresa di pulizie' }],
    bau: ['🏗️', 'Constructoras', { de: 'Bauunternehmung', fr: 'entreprise de construction', it: 'impresa di costruzioni' }],
    schule: ['🧸', 'Escuelas y guarderías', { de: 'Kita Schule', fr: 'crèche école', it: 'asilo nido scuola' }],
    bank: ['🏦', 'Bancos y aseguradoras', { de: 'Bank Versicherung', fr: 'banque assurance', it: 'banca assicurazione' }],
    laden: ['🛒', 'Supermercados y tiendas', { de: 'Supermarkt Detailhandel', fr: 'supermarché', it: 'supermercato' }],
    it: ['💻', 'Empresas de informática', { de: 'Informatik Firma', fr: 'entreprise informatique', it: 'azienda informatica' }],
    agentur: ['📣', 'Agencias de comunicación', { de: 'Werbeagentur', fr: 'agence de communication', it: 'agenzia di comunicazione' }]
  };

  const enc = encodeURIComponent;
  const mapsUrl = function (q) { return 'https://www.google.com/maps/search/?api=1&query=' + enc(q); };
  const googleUrl = function (q) { return 'https://www.google.com/search?q=' + enc(q); };

  let currentCity = '';
  let currentCanton = '';
  const cityCanton = {};

  function oppContext(d) {
    const lang = REGION[currentCanton || d.canton] || 'de';
    const place = currentCity || d.destinos[0] || d.ciudad || (d.canton && d.canton !== 'TODA' && d.canton !== 'OTRO_DE' ? CANTON_NAME[d.canton] : '') || '';
    const info = SECTOR_INFO[d.sector] || SECTOR_INFO.Otro;
    return { lang: lang, place: place, info: info };
  }

  function portalLinks(term, place, lang) {
    const t = enc(term);
    const l = enc(place);
    const list = [];
    if (lang === 'fr') {
      list.push(['jobup.ch', 'El portal n.º 1 de la Suiza francesa', 'https://www.jobup.ch/fr/emplois/?term=' + t + '&location=' + l]);
      list.push(['jobs.ch', 'Miles de ofertas en toda Suiza', 'https://www.jobs.ch/fr/offres-emplois/?term=' + t + '&location=' + l]);
    } else {
      list.push(['jobs.ch', 'El portal más grande de Suiza', 'https://www.jobs.ch/de/stellenangebote/?term=' + t + '&location=' + l]);
      if (lang === 'it') list.push(['e-lavoro.ch', 'Ofertas del Tesino', 'https://www.e-lavoro.ch/']);
    }
    list.push(['Indeed', 'Reúne ofertas de muchas webs', 'https://ch.indeed.com/jobs?q=' + t + '&l=' + l]);
    list.push(['LinkedIn', 'Ofertas y contacto directo con empresas', 'https://www.linkedin.com/jobs/search/?keywords=' + t + '&location=' + l]);
    list.push(['Job-Room (RAV)', 'Portal oficial del Estado, gratis', 'https://www.job-room.ch/']);
    return list;
  }

  function renderPortals(d) {
    const c = oppContext(d);
    const term = $('#jbTerm').value.trim();
    const where = c.place || 'Schweiz';
    $('#jbPortals').innerHTML = portalLinks(term, where, c.lang).map(function (p) {
      return '<a class="jb-portal" href="' + p[2] + '" target="_blank" rel="noopener"><b data-no-translate>' + escapeHtml(p[0]) + '</b>' +
        '<span>' + escapeHtml(p[1]) + '</span><em>Ver ofertas →</em></a>';
    }).join('');
    $('#jbEmployers').innerHTML = c.info.emp.filter(function (key) { return key !== 'temporaer'; }).map(function (key) {
      const em = EMPLOYERS[key];
      const word = em[2][c.lang] || em[2].de;
      return '<div class="jb-employer"><div class="jb-emp-ico">' + em[0] + '</div><div><b>' + escapeHtml(em[1]) + '</b>' +
        '<p class="jb-hint">' + (c.place ? 'en ' + escapeHtml(c.place) : 'cerca de ti') + '</p>' +
        '<div class="jb-emp-links"><a href="' + mapsUrl(word + ' ' + where) + '" target="_blank" rel="noopener">📍 Ver empresas en el mapa</a>' +
        '<a href="' + googleUrl(word + ' ' + where + ' ' + (c.lang === 'fr' ? 'emploi' : c.lang === 'it' ? 'lavoro' : 'Stellen')) + '" target="_blank" rel="noopener">💼 Sus páginas de empleo</a></div></div></div>';
    }).join('');
  }

  function renderIdiomas(d, c) {
    const L = c.lang;
    const nombre = { de: 'alemán', fr: 'francés', it: 'italiano' }[L];
    const nivel = d.langs[L] || 0;
    const where = c.place || CANTON_NAME[d.canton] || 'Schweiz';
    const curso = { de: 'Deutschkurs', fr: 'cours de français', it: 'corso di italiano' }[L];
    const club = { de: ['Klubschule Migros', 'https://www.klubschule.ch/'], fr: ['École-club Migros', 'https://www.ecole-club.ch/'], it: ['Scuola-club Migros', 'https://www.scuola-club.ch/'] }[L];
    const msg = nivel >= 3
      ? 'Tu ' + nombre + ' ya está en <b>' + LEVELS[nivel] + '</b>: suficiente para la mayoría de trabajos y para una Lehre. Un curso de nivel superior o el certificado <b>fide</b> te dará un papel que lo demuestre.'
      : 'Tu ' + nombre + ' está en <b>' + LEVELS[nivel] + '</b>. Para una Lehre o un trabajo de cara al público suelen pedir <b>B1–B2</b>. Empieza por aquí:';
    $('#jbIdiomasBox').innerHTML = '<h3>🗣️ Aprende ' + nombre + ' cerca de ti</h3><p>' + msg + '</p><ul class="jb-links">' +
      '<li><a href="' + mapsUrl(curso + ' ' + where) + '" target="_blank" rel="noopener">📍 Escuelas de ' + nombre + ' en ' + escapeHtml(where) + ' (mapa)</a></li>' +
      '<li><a href="https://fide-info.ch/' + L + '" target="_blank" rel="noopener">fide: cursos y certificado oficial de idioma para la integración</a></li>' +
      '<li><a href="' + club[1] + '" target="_blank" rel="noopener" data-no-translate>' + club[0] + '</a> · <a href="https://www.ecap.ch/" target="_blank" rel="noopener">ECAP</a> (cursos para personas migrantes)</li>' +
      '<li><a href="' + googleUrl((L === 'fr' ? 'bureau de l\'intégration cours de langue ' : L === 'it' ? 'servizio integrazione corsi di lingua ' : 'Integrationsfachstelle Sprachkurse ') + (CANTON_NAME[d.canton] || where)) + '" target="_blank" rel="noopener">Oficina de integración de tu cantón: cursos gratis o subvencionados</a></li>' +
      '<li><a href="idiomas.html">Aprende con Todos con Hernán (vídeos gratis)</a></li></ul>';
  }

  function renderLehre(d, c) {
    const fr = c.lang === 'fr';
    const portal = fr ? ['orientation.ch', 'https://www.orientation.ch/'] : c.lang === 'it' ? ['orientamento.ch', 'https://www.orientamento.ch/'] : ['berufsberatung.ch', 'https://www.berufsberatung.ch/'];
    const lista = (fr ? c.info.lehre.fr : c.info.lehre.de) || [];
    const edad = Number(d.edad) || 0;
    const adulto = edad >= 25 || d.anios >= 5;
    const html = ['<h3>🎓 Lehre y estudios</h3>',
      '<p>La <b>Lehre</b> (aprendizaje) es el camino suizo para tener un título oficial (' + (fr ? 'CFC / AFP' : 'EFZ / EBA') + '): trabajas en una empresa y vas a clase uno o dos días por semana, cobrando un sueldo. Suelen pedir <b>B1–B2</b> del idioma del cantón.</p>'];
    if (lista.length) {
      html.push('<p><b>Profesiones con título que encajan con tu sector:</b></p><ul class="jb-links">' + lista.map(function (b) {
        return '<li><a href="' + googleUrl(b + ' ' + portal[0]) + '" target="_blank" rel="noopener" data-no-translate>' + escapeHtml(b) + '</a></li>';
      }).join('') + '</ul>');
    }
    if (adulto) {
      html.push('<p>' + (edad ? 'Con ' + edad + ' años' : 'Con tu experiencia') + ' te interesa sobre todo el <b>título profesional para adultos</b> (' + (fr ? '"Certification professionnelle pour adultes"' : '"Berufsabschluss für Erwachsene"') + '): si ya tienes varios años trabajando en tu profesión, puedes conseguir el título suizo sin hacer la Lehre completa.</p>');
    }
    html.push('<ul class="jb-links">' +
      '<li><a href="' + portal[1] + '" target="_blank" rel="noopener" data-no-translate>' + portal[0] + '</a>: el portal oficial de orientación profesional (profesiones, Lehrstellen, cursos)</li>' +
      (fr ? '' : '<li><a href="https://www.berufsberatung.ch/dyn/show/2930" target="_blank" rel="noopener">Buscar plazas de Lehre (Lehrstellen) en tu cantón</a></li>') +
      '<li><a href="' + googleUrl((fr ? 'certification professionnelle pour adultes ' : 'Berufsabschluss für Erwachsene ') + (CANTON_NAME[d.canton] || '')) + '" target="_blank" rel="noopener">Título profesional para adultos en tu cantón</a></li>' +
      '<li><a href="' + googleUrl(fr ? 'SEFRI reconnaissance diplômes étrangers' : 'SBFI Anerkennung ausländischer Diplome') + '" target="_blank" rel="noopener">Reconocer tu título de fuera de Suiza</a></li>' +
      '<li><a href="' + mapsUrl((fr ? 'orientation professionnelle ' : 'Berufsberatung BIZ ') + (c.place || CANTON_NAME[d.canton] || '')) + '" target="_blank" rel="noopener">📍 Centro de orientación profesional más cercano (gratis)</a></li></ul>');
    $('#jbLehreBox').innerHTML = html.join('');
  }

  /* Trabajar y formarte a la vez: vías con sueldo hacia un título suizo. */
  function jobsSearch(term, place, lang) {
    return lang === 'fr'
      ? 'https://www.jobs.ch/fr/offres-emplois/?term=' + enc(term) + '&location=' + enc(place)
      : 'https://www.jobs.ch/de/stellenangebote/?term=' + enc(term) + '&location=' + enc(place);
  }

  function renderFormarte(d, c) {
    const fr = c.lang === 'fr';
    const where = c.place || CANTON_NAME[d.canton] || '';
    const edad = Number(d.edad) || 0;
    const salud = d.sector === 'Salud y cuidados' || d.sector === 'Educación y social';
    const cards = [];
    cards.push(['⭐', 'Empresas que te pagan la formación para que te quedes',
      'Muchas empresas buscan "' + (fr ? 'reconversion / formation assurée' : 'Quereinsteiger') + '": personas sin título a las que forman y pagan el curso a cambio de quedarse con ellas.',
      [[fr ? 'Offres avec formation assurée (jobs.ch)' : 'Stellen für Quereinsteiger (jobs.ch)', jobsSearch(fr ? 'formation assurée' : 'Quereinsteiger', where, c.lang)]], true]);
    cards.push(['💶', 'Lehre con sueldo',
      'Trabajas en una empresa, cobras un salario de aprendiz y sales con el título federal. Plazas abiertas en ' + escapeHtml(where || 'tu zona') + ':',
      [[fr ? 'Places d\'apprentissage (jobs.ch)' : 'Lehrstellen (jobs.ch)', jobsSearch(fr ? 'apprentissage' : 'Lehrstelle', where, c.lang)]].concat(
        fr ? [] : [['Lehrstellen (yousty.ch)', 'https://www.yousty.ch/de-CH/lehrstellen']])]);
    cards.push(['🧑‍🔧', 'Título para adultos trabajando',
      (edad >= 25 ? 'Con ' + edad + ' años, ' : '') + 'si ya llevas años en tu oficio puedes sacar el título suizo sin dejar tu trabajo: muchas empresas te dan los días de clase y algunas pagan el curso.',
      [[fr ? 'Formations en cours d\'emploi (jobs.ch)' : 'Berufsbegleitende Ausbildung (jobs.ch)', jobsSearch(fr ? 'formation en cours d\'emploi' : 'berufsbegleitend', where, c.lang)]]]);
    if (salud) {
      cards.push(['🩺', 'Empezar en salud con formación pagada',
        'Residencias y hospitales contratan a personas sin título y les pagan el curso ' + (fr ? 'd\'auxiliaire de santé CRS' : 'Pflegehelfer/in SRK') + '. Desde ahí se puede llegar a ' + (fr ? 'ASSC CFC' : 'FaGe EFZ') + '.',
        [[fr ? 'Offres auxiliaire de santé CRS' : 'Stellen Pflegehelfer/in SRK', jobsSearch(fr ? 'auxiliaire de santé CRS' : 'Pflegehelfer SRK', where, c.lang)]]]);
    }
    cards.push(['🚀', 'Prácticas y trabajos de entrada',
      'Un Praktikum o un puesto de ayudante te da la primera experiencia suiza y referencias, y a menudo acaba en contrato o en plaza de Lehre.',
      [[fr ? 'Stages (jobs.ch)' : 'Praktikum (jobs.ch)', jobsSearch(fr ? 'stage' : 'Praktikum', where, c.lang)]]]);
    $('#jbFormarteBox').innerHTML = cards.map(function (k) {
      return '<div class="jb-employer' + (k[4] ? ' jb-star' : '') + '"><div class="jb-emp-ico">' + k[0] + '</div><div><b>' + k[1] + '</b><p class="jb-hint">' + k[2] + '</p>' +
        '<div class="jb-emp-links">' + k[3].map(function (a) {
          return '<a href="' + a[1] + '" target="_blank" rel="noopener">' + escapeHtml(a[0]) + ' →</a>';
        }).join('') + '</div></div></div>';
    }).join('');
  }

  /* Puestos por sector: [nombre, término de, término fr, nivel de idioma (índice LEVELS), años, título, vale inglés] */
  const ROLES = {
    'Gastronomía y hostelería': [['Ayudante de cocina', 'Küchenhilfe', 'aide de cuisine', 1, 0, false], ['Camarero/a', 'Servicemitarbeiter', 'serveur', 3, 1, false], ['Cocinero/a', 'Koch', 'cuisinier', 2, 2, true], ['Jefe/a de partida', 'Chef de partie', 'chef de partie', 2, 5, true]],
    'Limpieza y mantenimiento': [['Limpieza', 'Reinigungskraft', 'agent d\'entretien', 1, 0, false], ['Camarera de pisos', 'Zimmermädchen', 'femme de chambre', 1, 0, false], ['Conserje / mantenimiento', 'Hauswart', 'concierge', 2, 2, false]],
    'Construcción y oficios': [['Peón de obra', 'Bauarbeiter', 'manœuvre', 1, 0, false], ['Albañil', 'Maurer', 'maçon', 2, 2, true], ['Pintor/a', 'Maler', 'peintre', 2, 2, true], ['Electricista', 'Elektroinstallateur', 'électricien', 3, 3, true]],
    'Logística y transporte': [['Mozo/a de almacén', 'Lagermitarbeiter', 'magasinier', 1, 0, false], ['Carretillero/a', 'Staplerfahrer', 'cariste', 1, 1, false], ['Conductor/a de camión', 'Chauffeur C', 'chauffeur poids lourd', 2, 2, true], ['Planificador/a logístico', 'Disponent', 'disponent', 3, 3, false]],
    'Salud y cuidados': [['Auxiliar de cuidados', 'Pflegehelfer SRK', 'auxiliaire de santé CRS', 2, 0, false], ['Cuidador/a de personas mayores', 'Betreuer Altersheim', 'accompagnant EMS', 3, 1, false], ['Técnico/a en cuidados (FaGe)', 'Fachfrau Gesundheit', 'ASSC', 3, 2, true], ['Enfermero/a', 'Pflegefachfrau', 'infirmier', 4, 2, true]],
    'Comercio y ventas': [['Cajero/a', 'Kassierer', 'caissier', 2, 0, false], ['Dependiente/a', 'Verkäufer', 'vendeur', 3, 0, false], ['Encargado/a de tienda', 'Filialleiter', 'gérant de magasin', 4, 5, false]],
    'Administración y finanzas': [['Recepcionista', 'Empfang', 'réceptionniste', 3, 1, false], ['Administrativo/a', 'Sachbearbeiter', 'employé de commerce', 4, 2, true], ['Contable', 'Buchhalter', 'comptable', 4, 3, true]],
    'Tecnología e informática': [['Soporte informático', 'IT Support', 'support informatique', 3, 1, false, true], ['Desarrollador/a de software', 'Software Engineer', 'développeur', 2, 3, true, true], ['Administrador/a de sistemas', 'System Engineer', 'ingénieur système', 3, 3, true, true]],
    'Ingeniería e industria': [['Operario/a de producción', 'Produktionsmitarbeiter', 'opérateur de production', 1, 0, false], ['Mecánico/a', 'Mechaniker', 'mécanicien', 2, 3, true], ['Ingeniero/a', 'Ingenieur', 'ingénieur', 3, 3, true, true]],
    'Educación y social': [['Ayudante en guardería', 'Kita Miterzieher', 'auxiliaire crèche', 3, 0, false], ['Educador/a en residencia', 'Betreuer Wohnheim', 'éducateur', 3, 2, false], ['Educador/a social', 'Sozialpädagoge', 'éducateur social', 4, 3, true]],
    'Marketing y comunicación': [['Asistente de marketing', 'Marketing Assistent', 'assistant marketing', 4, 1, false, true], ['Social media', 'Social Media Manager', 'social media manager', 3, 2, false, true], ['Diseñador/a gráfico', 'Grafiker', 'graphiste', 2, 2, true, true]]
  };
  const PERMIT_SCORE = { CH: 10, C: 10, B: 10, G: 9, L: 7, UE_SIN: 6, F_N: 5, NO_UE: 2 };

  /* Estimación de compatibilidad por tipo de puesto (no por oferta real). */
  function matchRole(d, role, lang) {
    const nombre = { de: 'alemán', fr: 'francés', it: 'italiano' }[lang];
    let lvl = d.langs[lang] || 0;
    if (role[6]) lvl = Math.max(lvl, d.langs.en || 0);
    const needLvl = role[3];
    const langPts = Math.min(1, lvl / needLvl) * 40;
    const expPts = role[4] === 0 ? 25 : Math.min(1, (d.anios || 0) / role[4]) * 25;
    const titlePts = !role[5] ? 15 : (d.formacion >= 1 ? (d.reconocido === 'si' ? 15 : d.reconocido === 'tramite' ? 11 : 7) : 2);
    const chPts = role[4] === 0 ? 10 : ({ 0: 3, 1: 6, 3: 9, 6: 10 }[d.aniosSuiza] || 3);
    const pct = Math.round(Math.max(5, Math.min(98, langPts + expPts + titlePts + chPts + (PERMIT_SCORE[d.permiso] || 4))));
    const falta = [];
    if (lvl < needLvl) falta.push('Sube tu ' + (role[6] ? nombre + ' (o inglés)' : nombre) + ' a ' + LEVELS[needLvl] + ' (ahora: ' + LEVELS[lvl] + ').');
    if (role[4] && (d.anios || 0) < role[4]) falta.push('Suelen pedir ' + role[4] + ' años o más de experiencia: empieza por un puesto de ayudante.');
    if (role[5] && d.formacion < 1) falta.push('Normalmente piden un título del oficio: mira la Lehre o el título para adultos más abajo.');
    else if (role[5] && d.reconocido !== 'si') falta.push('Haz reconocer tu título en Suiza (SBFI): sube mucho tus opciones.');
    if (!falta.length) falta.push('Tu perfil encaja: envía tu CV suizo y la carta a estas ofertas.');
    return { pct: pct, falta: falta };
  }

  function renderRoles(d) {
    const c = oppContext(d);
    const roles = ROLES[d.sector] || (d.puesto ? [[d.puesto, d.puesto, d.puesto, 2, 1, false]] : []);
    const where = c.place || 'Schweiz';
    $('#jbRoles').innerHTML = roles.map(function (r) {
      const m = matchRole(d, r, c.lang);
      const term = c.lang === 'fr' ? r[2] : r[1];
      const col = m.pct >= 70 ? 'var(--pct-hi,#4fe08a)' : m.pct >= 45 ? 'var(--pct-mid,#f2c46d)' : 'var(--pct-lo,#ff6b70)';
      return '<div class="jb-role"><div class="jb-role-top"><div><b>' + escapeHtml(r[0]) + '</b><small data-no-translate>' + escapeHtml(term) + '</small></div>' +
        '<span class="jb-pct" style="color:' + col + '">' + m.pct + '%</span></div>' +
        '<div class="jb-bar"><i style="width:' + m.pct + '%;background:' + col + '"></i></div>' +
        '<ul>' + m.falta.map(function (f) { return '<li>' + escapeHtml(f) + '</li>'; }).join('') + '</ul>' +
        '<a class="jb-btn jb-btn-red jb-btn-sm" href="' + jobsSearch(term, where, c.lang) + '" target="_blank" rel="noopener">Ver ofertas en ' + escapeHtml(c.place || 'Suiza') + ' →</a></div>';
    }).join('');
  }

  /* Agencias de trabajo temporal: la vía más rápida para empezar. */
  const AGENCIES = [
    ['Adecco', 'https://www.adecco.com/de-ch'],
    ['Interiman', ''],
    ['Coople', 'https://www.coople.com/ch/en/workers/find-work'],
    ['Careerplus', ''],
    ['Universal-Job', ''],
    ['Valjob', ''],
    ['Randstad', 'https://www.randstad.ch/'],
    ['Manpower', '']
  ];

  function renderAgencies(d) {
    const c = oppContext(d);
    const where = c.place || 'Schweiz';
    const term = $('#jbTerm').value.trim();
    const temp = c.lang === 'fr' ? 'temporaire' : 'temporär';
    $('#jbAgencies').innerHTML = AGENCIES.map(function (a) {
      const web = a[1] || googleUrl(a[0] + ' Schweiz Jobs ' + where);
      return '<div class="jb-agency"><b data-no-translate>' + escapeHtml(a[0]) + '</b>' +
        '<a href="' + mapsUrl(a[0] + ' ' + where) + '" target="_blank" rel="noopener">📍 Oficina en ' + escapeHtml(c.place || 'tu zona') + '</a>' +
        '<a href="' + web + '" target="_blank" rel="noopener">🌐 Sus ofertas</a></div>';
    }).join('') +
      '<a class="jb-agency jb-agency-all" href="' + jobsSearch((term ? term + ' ' : '') + temp, where, c.lang) + '" target="_blank" rel="noopener"><b>Todos los trabajos temporales</b><span>de ' + escapeHtml(term || 'tu sector') + ' en ' + escapeHtml(c.place || 'Suiza') + ' →</span></a>';
  }

  /* 1 · Talento: qué profesión le corresponde en Suiza y si su título necesita reconocimiento. */
  function renderTalento(d) {
    const c = oppContext(d);
    const roles = (ROLES[d.sector] || []).map(function (r) { return { r: r, m: matchRole(d, r, c.lang) }; })
      .sort(function (a, b) { return b.m.pct - a.m.pct; }).slice(0, 3);
    const fr = c.lang === 'fr';
    const talento = d.puesto || d.sector || 'tu oficio';
    const html = ['<h4>Tu talento en Suiza</h4>',
      '<p>Lo que sabes hacer (<b>' + escapeHtml(talento) + '</b>) en Suiza se busca con estos nombres de profesión. Úsalos en tu CV y en los buscadores:</p>'];
    if (roles.length) {
      html.push('<div class="jb-tal-roles">' + roles.map(function (x) {
        const col = x.m.pct >= 70 ? 'var(--pct-hi,#4fe08a)' : x.m.pct >= 45 ? 'var(--pct-mid,#f2c46d)' : 'var(--pct-lo,#ff6b70)';
        return '<div class="jb-tal-role"><span class="jb-pct" style="color:' + col + '">' + x.m.pct + '%</span><div><b>' + escapeHtml(x.r[0]) + '</b>' +
          '<small data-no-translate>' + escapeHtml(fr ? x.r[2] : x.r[1]) + '</small></div></div>';
      }).join('') + '</div><p class="jb-hint">% de compatibilidad estimado con tu perfil para cada tipo de puesto. En "3 · Empleo" ves qué te falta y las ofertas.</p>');
    }
    if (d.formacion >= 1 && d.reconocido !== 'si') {
      html.push('<p>🎓 <b>Tu título de fuera de Suiza</b>' + (d.reconocido === 'tramite' ? ' está en trámite: cuando lo tengas, tus opciones suben mucho.' : ' puede necesitar reconocimiento para trabajar de lo tuyo.') +
        ' <a href="' + googleUrl(fr ? 'SEFRI reconnaissance diplômes étrangers' : 'SBFI Anerkennung ausländischer Diplome') + '" target="_blank" rel="noopener">Cómo reconocerlo (' + (fr ? 'SEFRI' : 'SBFI') + ') →</a></p>');
    } else if (d.formacion < 1) {
      html.push('<p>🎓 Aún no tienes un título del oficio: en Suiza puedes conseguirlo <b>trabajando y cobrando</b>. Lo tienes en <a href="#formacion">4 · Oportunidades</a>.</p>');
    }
    $('#jbTalento').innerHTML = html.join('');
  }

  /* Para quien ya trabaja: salario de referencia y cómo subir de nivel. */
  const SALARIUM = 'https://www.bfs.admin.ch/bfs/fr/home/statistiques/travail-remuneration/salaires-revenus-cout-travail/niveau-salaires-suisse/salarium.html';

  function renderMejorar(d) {
    const box = $('#jbMejorar');
    if (d.situacion !== 'crecer') { box.hidden = true; return; }
    const c = oppContext(d);
    const fr = c.lang === 'fr';
    const roles = ROLES[d.sector] || [];
    const scored = roles.map(function (r, i) { return { r: r, i: i, m: matchRole(d, r, c.lang) }; });
    const fit = scored.filter(function (x) { return x.m.pct >= 60; });
    const cur = fit.length ? fit[fit.length - 1] : scored[0];
    const next = cur ? scored[cur.i + 1] : null;
    const html = ['<h3>📈 Gana más o sube de nivel</h3>',
      '<p>Antes de cambiar de trabajo o negociar, mira cuánto se paga tu profesión en tu región con la calculadora oficial del Estado: eliges región, sector, profesión, edad y años de experiencia y te da el salario de referencia.' +
      (d.salario ? ' Tú quieres ganar <b>CHF ' + Number(d.salario).toLocaleString('de-CH') + '</b> al año: compáralo antes de tu próxima entrevista.' : '') + '</p>',
      '<p><a class="jb-btn jb-btn-red jb-btn-sm" href="' + SALARIUM + '" target="_blank" rel="noopener">Calcular mi salario (Salarium, Oficina Federal de Estadística) →</a></p>'];
    if (next) {
      const term = fr ? next.r[2] : next.r[1];
      html.push('<p><b>Tu siguiente nivel:</b> ' + escapeHtml(next.r[0]) + ' (<span data-no-translate>' + escapeHtml(term) + '</span>), ahora con un <b>' + next.m.pct + '%</b> de compatibilidad. ' +
        escapeHtml(next.m.falta[0]) + '</p>');
    }
    const cert = fr ? 'brevet fédéral' : 'eidg. Fachausweis';
    const base = cur ? (fr ? cur.r[2] : cur.r[1]) : (d.puesto || '');
    html.push('<p>En Suiza lo que más sube el sueldo es un certificado de formación continua: el <b>' + cert + '</b> (examen profesional), una escuela superior (' + (fr ? 'ES' : 'HF') + ') o un curso de responsable de equipo. Muchos se hacen mientras trabajas y la empresa a veces los paga.</p>' +
      '<ul class="jb-links"><li><a href="' + googleUrl(base + ' ' + cert + ' Weiterbildung') + '" target="_blank" rel="noopener">Formación continua para ' + escapeHtml(base || 'tu profesión') + ' →</a></li>' +
      '<li><a href="' + jobsSearch(next ? (fr ? next.r[2] : next.r[1]) : base, c.place || 'Schweiz', c.lang) + '" target="_blank" rel="noopener">' + (next ? 'Ofertas del siguiente nivel' : 'Ofertas mejor pagadas de tu profesión') + ' en ' + escapeHtml(c.place || 'Suiza') + ' →</a></li></ul>');
    box.innerHTML = html.join('');
    box.hidden = false;
  }

  function renderOpportunities(d) {
    const cities = d.destinos.length ? d.destinos : (d.ciudad ? [d.ciudad] : []);
    if (cities.indexOf(currentCity) === -1) currentCity = cities[0] || '';
    $('#jbCities').innerHTML = cities.length > 1 ? cities.map(function (ct) {
      return '<button type="button" class="jb-city' + (ct === currentCity ? ' is-on' : '') + '" data-city="' + escapeHtml(ct) + '" data-no-translate>📍 ' + escapeHtml(ct) + '</button>';
    }).join('') : '';
    const c = oppContext(d);
    $('#jbOppCity').textContent = c.place || 'Suiza';
    const term = $('#jbTerm');
    if (!term.dataset.touched) term.value = (term.dataset.aiLang === c.lang && term.dataset.ai) || c.info.kw[c.lang] || d.puesto || '';
    $('#jbTermHint').textContent = 'Cámbialo por tu profesión en ' + { de: 'alemán', fr: 'francés', it: 'italiano' }[c.lang] + ' (p. ej. ' +
      { de: '"Koch", "Pflegehelferin", "Lagerist"', fr: '"cuisinier", "aide-soignante", "magasinier"', it: '"cuoco", "badante", "magazziniere"' }[c.lang] + ') y los enlaces se actualizan.';
    renderTalento(d);
    renderMejorar(d);
    renderRoles(d);
    renderPortals(d);
    renderAgencies(d);
    renderIdiomas(d, c);
    renderLehre(d, c);
    renderFormarte(d, c);
    $('#empresas').hidden = false;
    $('#formacion').hidden = false;
  }

  /* Cuando la IA escribe el CV en el idioma del cantón, su titular es el mejor término de búsqueda. */
  function termFromCv(d, out) {
    const c = oppContext(d);
    const titular = out && out.cv && out.cv.titular;
    if (titular && !out.demo && (out.idioma || d.idiomaDocs) === c.lang && !$('#jbTerm').dataset.touched) {
      $('#jbTerm').value = $('#jbTerm').dataset.ai = titular.split(/[|,·(]/)[0].trim().slice(0, 60);
      $('#jbTerm').dataset.aiLang = c.lang;
      renderPortals(d);
    }
  }

  function setupOpportunities() {
    let t = null;
    $('#jbCities').addEventListener('click', function (e) {
      const b = e.target.closest('.jb-city');
      if (!b) return;
      currentCity = b.dataset.city;
      currentCanton = cityCanton[currentCity] || '';
      renderOpportunities(readForm());
      retranslate();
    });
    $('#jbTerm').addEventListener('input', function () {
      this.dataset.touched = '1';
      clearTimeout(t);
      t = setTimeout(function () { const d = readForm(); renderPortals(d); renderAgencies(d); retranslate(); }, 300);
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
      renderOpportunities(d);
      generate(true);
    });
    $('#jbPrev').addEventListener('click', function () { showStep(current - 1); });

    /* Avanzar con Enter en los campos de texto */
    $('#jbForm').addEventListener('submit', function (e) { e.preventDefault(); $('#jbNext').click(); });

    setupGenerator();
    setupOpportunities();

    /* Pequeña API para el mapa interactivo (js/conectasuiza-mapa.js). */
    window.ConectaSuiza = {
      readForm: readForm,
      hasResult: function () { return !$('#empresas').hidden; },
      term: function () { return $('#jbTerm').value.trim(); },
      jobsSearch: jobsSearch,
      mapsUrl: mapsUrl,
      escapeHtml: escapeHtml,
      retranslate: retranslate,
      useZone: function (city, canton, region) {
        currentCity = city;
        currentCanton = canton;
        cityCanton[city] = canton;
        if (!$('#empresas').hidden) {
          const d = readForm();
          if (d.destinos.indexOf(city) === -1 && d.ciudad !== city) $('#jbDestino').value = (d.destinos.length ? d.destinos.join(', ') : d.ciudad) + ', ' + city;
          renderOpportunities(readForm());
          retranslate();
          $('#empresas').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          $('#jbCiudad').value = $('#jbCiudad').value || '';
          $('#jbDestino').value = city;
          if (region && $('#jbCanton').querySelector('option[value="' + canton + '"]')) $('#jbCanton').value = canton;
          else if (region) $('#jbCanton').value = region === 'fr' ? 'VD' : region === 'it' ? 'TI' : 'OTRO_DE';
          $('#profiling').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
