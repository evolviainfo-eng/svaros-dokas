/* ŠVAROS DOKAS — interactions
   - before/after sliders (pointer + keyboard + first-view hint)
   - scroll reveals, stat count-up, header state, mobile menu, lead form
*/
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Header scrolled state ---------- */
  var header = document.getElementById('header');
  var onScroll = function () {
    header.classList.toggle('scrolled', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('mobileMenu');
  var toggleMenu = function (open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', function () {
    toggleMenu(!menu.classList.contains('open'));
  });
  menu.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function () { toggleMenu(false); });
  });

  /* ---------- Before / After sliders ---------- */
  function setPos(ba, pos) {
    pos = Math.max(3, Math.min(97, pos));
    ba.style.setProperty('--pos', pos + '%');
    var handle = ba.querySelector('.ba__handle');
    if (handle) handle.setAttribute('aria-valuenow', Math.round(pos));
  }

  document.querySelectorAll('[data-ba]').forEach(function (ba) {
    var dragging = false;
    var rect = null;

    var posFromEvent = function (e) {
      rect = rect || ba.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width * 100;
      setPos(ba, x);
    };
    var start = function (e) {
      dragging = true;
      rect = ba.getBoundingClientRect();
      ba.setPointerCapture && e.pointerId != null && ba.setPointerCapture(e.pointerId);
      posFromEvent(e);
    };
    var move = function (e) { if (dragging) posFromEvent(e); };
    var end = function () { dragging = false; rect = null; };

    ba.addEventListener('pointerdown', start);
    ba.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    ba.addEventListener('pointercancel', end);

    // keyboard on handle
    var handle = ba.querySelector('.ba__handle');
    if (handle) {
      handle.addEventListener('keydown', function (e) {
        var cur = parseFloat(ba.style.getPropertyValue('--pos')) || 50;
        if (e.key === 'ArrowLeft') { setPos(ba, cur - 3); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { setPos(ba, cur + 3); e.preventDefault(); }
        else if (e.key === 'Home') { setPos(ba, 5); e.preventDefault(); }
        else if (e.key === 'End') { setPos(ba, 95); e.preventDefault(); }
      });
      // prevent the button click from also jumping via pointerdown bubbling
      handle.addEventListener('click', function (e) { e.preventDefault(); });
    }
  });

  /* ---------- First-view "hint" wiggle (hero slider only) ---------- */
  function hint(ba) {
    if (reduce) return;
    var base = parseFloat(ba.style.getPropertyValue('--pos')) || 50;
    var keys = [base, base + 16, base - 14, base], dur = 1500, t0 = null;
    function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var seg = p * (keys.length - 1), i = Math.floor(seg), f = ease(seg - i);
      var from = keys[i], to = keys[Math.min(i + 1, keys.length - 1)];
      ba.style.setProperty('--pos', (from + (to - from) * f) + '%');
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Count-up ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
    var node = el.querySelector('span:not(.u)') || el;
    if (reduce) { node.textContent = target.toFixed(dec); return; }
    var dur = 1400, t0 = null;
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      node.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Reveal + trigger observers ---------- */
  var heroSliderHinted = false;
  if ('IntersectionObserver' in window) {
    var revObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); revObs.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { revObs.observe(el); });

    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { countUp(en.target); countObs.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('[data-count]').forEach(function (el) { countObs.observe(el); });

    var heroBa = document.querySelector('.hero__frame [data-ba]');
    if (heroBa) {
      var hintObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && !heroSliderHinted) {
            heroSliderHinted = true;
            setTimeout(function () { hint(heroBa); }, 550);
            hintObs.disconnect();
          }
        });
      }, { threshold: 0.6 });
      hintObs.observe(heroBa);
    }
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
    document.querySelectorAll('[data-count]').forEach(countUp);
  }

  /* ---------- Lead form ---------- */
  var form = document.getElementById('leadForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      var endpoint = form.getAttribute('action') || '';
      var configured = endpoint && endpoint.indexOf('your-id') === -1 && endpoint.indexOf('formspree') !== -1;
      // basic required validation
      var name = form.querySelector('#name'), phone = form.querySelector('#phone');
      if (!name.value.trim() || !phone.value.trim()) { return; /* let native required handle */ }

      e.preventDefault();
      var showSuccess = function () {
        document.getElementById('formFields').style.display = 'none';
        document.getElementById('formSuccess').classList.add('show');
      };
      if (configured) {
        fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
          .then(function () { showSuccess(); })
          .catch(function () { showSuccess(); });
      } else {
        // demo mode (no endpoint wired yet)
        showSuccess();
      }
    });
  }

  /* ---------- Work gallery lightbox ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('.work__item'));
  var lb = document.getElementById('lightbox');
  if (items.length && lb) {
    var lbImg = document.getElementById('lightboxImg');
    var lbCount = document.getElementById('lightboxCount');
    var idx = 0;
    var zoomSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8.5v5M8.5 11h5"/></svg>';
    var imgs = items.map(function (it) {
      var z = document.createElement('span'); z.className = 'work__zoom'; z.innerHTML = zoomSvg; it.appendChild(z);
      return it.querySelector('img');
    });
    var show = function (i) {
      idx = (i + imgs.length) % imgs.length;
      lbImg.src = imgs[idx].src; lbImg.alt = imgs[idx].alt || '';
      lbCount.textContent = (idx + 1) + ' / ' + imgs.length;
    };
    var openLb = function (i) { show(i); lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; };
    var closeLb = function () { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; };
    items.forEach(function (it, i) { it.addEventListener('click', function () { openLb(i); }); });
    document.getElementById('lightboxClose').addEventListener('click', closeLb);
    document.getElementById('lightboxPrev').addEventListener('click', function (e) { e.stopPropagation(); show(idx - 1); });
    document.getElementById('lightboxNext').addEventListener('click', function (e) { e.stopPropagation(); show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
    });
  }
})();
