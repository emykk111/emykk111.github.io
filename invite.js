/* ==========================================================
   Comportamiento compartido de las invitaciones:
   - aparición al hacer scroll
   - elementos flotantes decorativos
   - cuenta regresiva
   - invitado personalizado (?invitado=Familia%20Pérez&lugares=4)
   - agregar al calendario (Google Calendar / archivo .ics)
   - confirmación de asistencia (WhatsApp o formulario externo)
   ========================================================== */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // Dentro de un iframe (portafolio) se oculta la barra de demo
  if (window.self !== window.top) document.documentElement.classList.add('embedded');

  /* ---------- Aparición al hacer scroll ---------- */
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { threshold: 0.15 })
    : null;
  $$('.reveal').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  /* ---------- Elementos flotantes ---------- */
  $$('[data-float]').forEach((box) => {
    const n = parseInt(box.dataset.float, 10) || 12;
    const shapes = (box.dataset.shapes || '✦').split(',');
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.textContent = shapes[i % shapes.length];
      s.style.left = Math.random() * 100 + '%';
      s.style.fontSize = 12 + Math.random() * 18 + 'px';
      s.style.animationDuration = 9 + Math.random() * 10 + 's';
      s.style.animationDelay = -Math.random() * 14 + 's';
      box.appendChild(s);
    }
  });

  /* ---------- Invitado personalizado ---------- */
  const params = new URLSearchParams(location.search);
  const guest = (params.get('invitado') || '').trim().slice(0, 60);
  const seats = parseInt(params.get('lugares'), 10);
  if (guest) {
    $$('[data-guest]').forEach((el) => (el.textContent = guest)); // textContent: evita inyección de HTML
    $$('.if-guest').forEach((el) => (el.hidden = false));
  }
  if (seats > 0 && seats <= 20) {
    $$('[data-seats]').forEach((el) => (el.textContent = seats));
    $$('.if-seats').forEach((el) => (el.hidden = false));
  }

  /* ---------- Cuenta regresiva ---------- */
  const cd = $('[data-countdown]');
  if (cd) {
    const target = new Date(cd.dataset.countdown).getTime();
    const pad = (n) => String(n).padStart(2, '0');
    const u = {
      d: $('[data-u=d]', cd), h: $('[data-u=h]', cd),
      m: $('[data-u=m]', cd), s: $('[data-u=s]', cd),
    };
    let timer = null;
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        cd.innerHTML = '<p class="cd-done">¡Hoy es el gran día!</p>';
        clearInterval(timer);
        return;
      }
      u.d.textContent = pad(Math.floor(diff / 864e5));
      u.h.textContent = pad(Math.floor(diff / 36e5) % 24);
      u.m.textContent = pad(Math.floor(diff / 6e4) % 60);
      u.s.textContent = pad(Math.floor(diff / 1e3) % 60);
    };
    timer = setInterval(tick, 1000);
    tick();
  }

  /* ---------- Agregar al calendario ---------- */
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  $$('[data-event]').forEach((box) => {
    const d = box.dataset;
    const start = new Date(d.start);
    const end = new Date(d.end);
    if (isNaN(start) || isNaN(end)) return;
    const g = $('[data-gcal]', box);
    if (g) {
      g.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(d.title) +
        '&dates=' + fmt(start) + '/' + fmt(end) +
        '&location=' + encodeURIComponent(d.location || '') +
        '&details=' + encodeURIComponent(d.details || '');
      g.target = '_blank';
      g.rel = 'noopener';
    }
    const b = $('[data-ics]', box);
    if (b) {
      b.addEventListener('click', () => {
        const ics = [
          'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invitacion digital//ES', 'BEGIN:VEVENT',
          'UID:' + Date.now() + '@invitacion', 'DTSTAMP:' + fmt(new Date()),
          'DTSTART:' + fmt(start), 'DTEND:' + fmt(end),
          'SUMMARY:' + esc(d.title), 'LOCATION:' + esc(d.location || ''),
          'DESCRIPTION:' + esc(d.details || ''), 'END:VEVENT', 'END:VCALENDAR',
        ].join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
        a.download = 'evento.ics';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    }
  });

  /* ---------- Confirmación de asistencia (RSVP) ---------- */
  const form = $('#rsvp');
  if (form) {
    const sel = $('#asistentes');
    if (sel) {
      const max = seats > 0 ? seats : parseInt(sel.dataset.max, 10) || 6;
      for (let i = 1; i <= max; i++) {
        const o = document.createElement('option');
        o.value = o.textContent = String(i);
        sel.appendChild(o);
      }
    }
    const nameInput = $('[name=nombre]', form);
    if (guest && nameInput && !nameInput.value) nameInput.value = guest;

    $$('input[name=asistencia]', form).forEach((r) =>
      r.addEventListener('change', () => {
        const yes = form.elements.asistencia.value === 'si';
        $$('[data-if-yes]', form).forEach((el) => (el.hidden = !yes));
      })
    );

    const status = $('#rsvp-status');
    const show = (msg) => { status.hidden = false; status.textContent = msg; };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const yes = fd.get('asistencia') === 'si';
      const ev = form.dataset.event || 'el evento';
      const lines = [
        yes ? 'Hola 👋 Confirmo mi asistencia a ' + ev + '.' : 'Hola 👋 Lamentablemente no podré asistir a ' + ev + '.',
        'Nombre: ' + (fd.get('nombre') || '').toString().trim(),
      ];
      if (yes) {
        lines.push('Personas: ' + fd.get('asistentes'));
        const r = (fd.get('restricciones') || '').toString().trim();
        if (r) lines.push('Restricciones alimentarias: ' + r);
      }
      const m = (fd.get('mensaje') || '').toString().trim();
      if (m) lines.push('Mensaje: ' + m);
      const text = lines.join('\n');

      const endpoint = form.dataset.endpoint;
      const num = (form.dataset.whatsapp || '').replace(/\D/g, '');

      if (endpoint) {
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(Object.fromEntries(fd)),
        })
          .then((r) => (r.ok ? show('¡Gracias! Tu respuesta fue enviada.') : Promise.reject()))
          .catch(() => show('No se pudo enviar. Intenta de nuevo o escríbenos por WhatsApp.'));
        return;
      }
      if (form.hasAttribute('data-demo') || !num) {
        show('Vista de demostración — aquí se abriría WhatsApp con este mensaje:\n\n' + text);
        return;
      }
      window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      show('¡Gracias! Se abrió WhatsApp para enviar tu respuesta.');
    });
  }
})();
