// Kufsteiner – Haupt-Skript (ohne jQuery, ohne Bibliotheken)
document.documentElement.classList.add('js');

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// Header: Schatten beim Scrollen + Mobile-Leiste einblenden
// ---------------------------------------------------------------------------
const header = $('[data-header]');
const mbar = $('.mbar');
let quoteVisible = false;
let ticking = false;
const onScroll = () => {
  const y = window.scrollY;
  header?.classList.toggle('is-scrolled', y > 10);
  mbar?.classList.toggle('is-visible', y > 400 && !quoteVisible);
  ticking = false;
};
addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
onScroll();

// ---------------------------------------------------------------------------
// Mobile-Menü
// ---------------------------------------------------------------------------
const burger = $('[data-menu]');
const nav = $('#nav');
const setMenu = (open) => {
  burger.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
};
burger?.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
nav?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav?.classList.contains('is-open')) { setMenu(false); burger.focus(); } });

// ---------------------------------------------------------------------------
// Scroll-Reveal
// ---------------------------------------------------------------------------
const revealEls = $$('[data-reveal]');
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  // Geschwister in Gruppen leicht versetzt einblenden
  revealEls.forEach((el) => {
    if (!el.style.getPropertyValue('--d')) {
      const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
      const i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i, 6) * 70 + 'ms');
    }
    io.observe(el);
  });
} else {
  revealEls.forEach((el) => el.classList.add('is-in'));
}

// ---------------------------------------------------------------------------
// Video im Band: erst laden, wenn sichtbar (nicht bei Datensparmodus / reduzierter Bewegung).
// Handy (< 700 px) bekommt eine kleine Hochformat-Version (*-sm, ~300 KB).
// ---------------------------------------------------------------------------
const vband = $('[data-video]');
const saveData = navigator.connection && navigator.connection.saveData;
if (vband && !reduceMotion && !saveData && 'IntersectionObserver' in window) {
  const small = !matchMedia('(min-width: 700px)').matches;
  const vio = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    const v = $('video', vband);
    $$('source', v).forEach((s) => { s.src = small ? s.dataset.src.replace(/(\.\w+)$/, '-sm$1') : s.dataset.src; });
    v.load();
    v.play().catch(() => {});
    vio.disconnect();
  }, { rootMargin: '200px' });
  vio.observe(vband);
}

// Poster-Bild erst laden, wenn das Band in die Nähe kommt
if (vband && 'IntersectionObserver' in window) {
  const pio = new IntersectionObserver(([en]) => {
    if (en.isIntersecting) { vband.style.backgroundImage = 'url(' + $('video', vband).dataset.poster + ')'; pio.disconnect(); }
  }, { rootMargin: '300px' });
  pio.observe(vband);
}

// ---------------------------------------------------------------------------
// Google Maps erst nach Klick (Datenschutz)
// ---------------------------------------------------------------------------
$$('[data-map]').forEach((box) => {
  $('[data-map-load]', box)?.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = box.dataset.map;
    f.title = 'Google Maps';
    f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.allowFullscreen = true;
    box.innerHTML = '';
    box.appendChild(f);
  });
});

// ---------------------------------------------------------------------------
// Anfrage-Assistent (Klick-Formular)
// ---------------------------------------------------------------------------
const quote = $('[data-quote]');
if (quote) initQuote(quote);

// Mobile-Leiste ausblenden, solange das Formular sichtbar ist (verdeckt sonst die Buttons)
if (quote && mbar && 'IntersectionObserver' in window) {
  new IntersectionObserver(([en]) => { quoteVisible = en.isIntersecting; onScroll(); }, { threshold: 0.05 }).observe(quote);
}

// Links „Angebot“ → sanft zum Formular scrollen
$$('[data-quote-link]').forEach((a) => a.addEventListener('click', (e) => {
  const target = $('#ponuda');
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', '#ponuda');
}));

function initQuote(root) {
  const form = $('[data-form]', root);
  const steps = $$('.qf__step', form);
  const bar = $('.qf__progress span', root);
  const barWrap = $('.qf__progress', root);
  const stepNow = $('[data-step-now]', root);
  const success = $('[data-success]', root);
  const I = JSON.parse($('[data-i18n]', root).textContent);
  const lang = root.dataset.lang;
  const KEY = 'kuf-quote';
  const startedAt = Date.now();
  let token = '';
  let current = 1;

  // Token vom Server holen (Bot-Schutz) – erst wenn jemand das Formular benutzt
  const getToken = () => {
    if (token) return Promise.resolve(token);
    return fetch('/mailer.php?token=1', { headers: { Accept: 'application/json' } })
      .then((r) => r.json()).then((d) => (token = d.t || '')).catch(() => '');
  };
  form.addEventListener('pointerdown', getToken, { once: true });
  form.addEventListener('focusin', getToken, { once: true });

  // ---- Zustand speichern / laden (nur für die Sitzung) ----
  const save = () => {
    const d = new FormData(form);
    const o = { services: d.getAll('services[]') };
    ['object', 'size', 'when', 'name', 'phone', 'email', 'city', 'contact_pref', 'message'].forEach((k) => { o[k] = d.get(k) || ''; });
    try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* privat-Modus */ }
  };
  const load = () => {
    let o;
    try { o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    const pre = root.dataset.preselect || new URLSearchParams(location.search).get('usluga');
    if (pre) {
      const cb = $(`input[name="services[]"][value="${CSS.escape(pre)}"]`, form);
      if (cb) cb.checked = true;
      const obj = I.objectFor[pre];
      if (obj && !(o && o.object)) { const r = $(`input[name="object"][value="${obj}"]`, form); if (r) r.checked = true; }
    }
    if (!o) return;
    (o.services || []).forEach((v) => { const cb = $(`input[name="services[]"][value="${CSS.escape(v)}"]`, form); if (cb) cb.checked = true; });
    ['object', 'size', 'when', 'contact_pref'].forEach((k) => { if (o[k]) { const r = $(`input[name="${k}"][value="${CSS.escape(o[k])}"]`, form); if (r) r.checked = true; } });
    ['name', 'phone', 'email', 'city', 'message'].forEach((k) => { if (o[k]) form.elements[k].value = o[k]; });
  };
  load();

  // Fallback für Browser ohne :has()
  const syncTiles = () => $$('.tile', form).forEach((t) => t.classList.toggle('is-checked', $('input', t).checked));
  syncTiles();

  // ---- Schritte ----
  const skipSize = () => (new FormData(form).get('object') === 'vozilo');
  const show = (n, back = false) => {
    if (n === 3 && skipSize()) n = back ? 2 : 4;
    current = n;
    steps.forEach((s) => {
      const on = Number(s.dataset.step) === n;
      s.hidden = !on;
      s.classList.toggle('is-active', on);
      s.classList.toggle('is-back', on && back);
    });
    bar.style.width = (n / steps.length) * 100 + '%';
    barWrap.setAttribute('aria-valuenow', String(n));
    stepNow.textContent = String(n);
    if (n === 5) renderSummary();
    // Fokus auf Überschrift des Schritts (Barrierefreiheit), ohne Scrollsprung
    const legend = $(`[data-step="${n}"] .qf__legend`, form);
    legend?.setAttribute('tabindex', '-1');
    legend?.focus({ preventScroll: true });
    const top = root.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.6) root.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const err = (key, msg) => {
    const el = $(`[data-err="${key}"]`, form);
    if (!el) return;
    if (msg) { el.textContent = msg; el.hidden = false; } else { el.hidden = true; }
  };

  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-next]')) {
      if (current === 1 && !$('input[name="services[]"]:checked', form)) { err('services', I.errService); return; }
      err('services');
      show(current + 1);
    }
    if (e.target.closest('[data-prev]')) show(current - 1, true);
  });

  form.addEventListener('change', (e) => {
    syncTiles();
    save();
    if (e.target.name === 'services[]') err('services');
    // Einzelauswahl → automatisch weiter (kleine Pause für das visuelle Feedback)
    if (e.target.type === 'radio' && ['object', 'size', 'when'].includes(e.target.name)) {
      setTimeout(() => show(current + 1), reduceMotion ? 0 : 280);
    }
  });
  form.addEventListener('input', save);

  // ---- Zusammenfassung (Klick → zurück zum Schritt) ----
  function renderSummary() {
    const d = new FormData(form);
    const chips = [];
    d.getAll('services[]').forEach((v) => chips.push([1, I.labels.services[v]]));
    if (d.get('object')) chips.push([2, I.labels.object[d.get('object')]]);
    if (d.get('size')) chips.push([3, I.labels.size[d.get('size')]]);
    if (d.get('when')) chips.push([4, I.labels.when[d.get('when')]]);
    $('[data-summary]', form).innerHTML = chips.map(([s, l]) => `<button type="button" data-goto="${s}">${escapeHtml(l)} ✎</button>`).join('');
  }
  $('[data-summary]', form).addEventListener('click', (e) => {
    const b = e.target.closest('[data-goto]');
    if (b) show(Number(b.dataset.goto), true);
  });

  // ---- Validierung Kontakt ----
  const validContact = () => {
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    const email = form.elements.email.value.trim();
    [form.elements.name, form.elements.phone, form.elements.email].forEach((f) => f.removeAttribute('aria-invalid'));
    if (name.length < 2) { form.elements.name.setAttribute('aria-invalid', 'true'); form.elements.name.focus(); return I.errName; }
    if (!phone && !email) { form.elements.phone.setAttribute('aria-invalid', 'true'); form.elements.phone.focus(); return I.errContact; }
    if (phone && phone.replace(/\D/g, '').length < 6) { form.elements.phone.setAttribute('aria-invalid', 'true'); form.elements.phone.focus(); return I.errContact; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { form.elements.email.setAttribute('aria-invalid', 'true'); form.elements.email.focus(); return I.errEmail; }
    return '';
  };

  // ---- WhatsApp-Nachricht ----
  $('[data-wa]', form).addEventListener('click', () => {
    const d = new FormData(form);
    const lines = [I.waIntro];
    const sv = d.getAll('services[]').map((v) => I.labels.services[v]);
    if (sv.length) lines.push('• ' + sv.join(', '));
    ['object', 'size', 'when'].forEach((k) => { if (d.get(k)) lines.push('• ' + I.labels[k][d.get(k)]); });
    if (d.get('city')) lines.push('• ' + d.get('city'));
    if (d.get('message')) lines.push('', String(d.get('message')));
    if (d.get('name')) lines.push('', '— ' + d.get('name'));
    window.open('https://wa.me/38166269269?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
  });

  // ---- Absenden ----
  const submitBtn = $('[data-submit]', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err('form');
    if (current !== 5) { show(5); return; }
    const msg = validContact();
    if (msg) { err('form', msg); return; }
    if (form.elements.website.value) return; // Honeypot

    root.classList.add('is-sending');
    submitBtn.disabled = true;
    $('span', submitBtn).textContent = I.sending;

    try {
      await getToken();
      const d = new FormData(form);
      d.append('t', token);
      d.append('lang', lang);
      d.append('page', location.pathname);
      d.append('elapsed', String(Math.round((Date.now() - startedAt) / 1000)));
      const res = await fetch('/mailer.php', { method: 'POST', body: d, headers: { Accept: 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'send');
      try { sessionStorage.removeItem(KEY); } catch (er) { /* */ }
      form.hidden = true;
      $('.quote__head', root).hidden = true;
      success.hidden = false;
      success.focus();
    } catch (er) {
      err('form', I.errSend);
    } finally {
      root.classList.remove('is-sending');
      submitBtn.disabled = false;
      $('span', submitBtn).textContent = I.send;
    }
  });

  $('[data-again]', root).addEventListener('click', () => {
    form.reset();
    syncTiles();
    success.hidden = true;
    form.hidden = false;
    $('.quote__head', root).hidden = false;
    show(1, true);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
