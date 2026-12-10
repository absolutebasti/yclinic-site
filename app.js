// Nur Bedienung und Bewegung: Öffnungsstatus, heutiger Tag, Behandlungen aufklappen, Terminanfrage, Karte nach Klick,
// Fotos groß, Scroll-Effekte. Ohne JavaScript bleibt alles sichtbar und jeder Knopf führt direkt zu Instagram.
(function () {
  "use strict";

  var cfg = window.__YC__ || { zeiten: [], zu: [], behandlungen: [] };
  var TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var doc = document.documentElement;

  // ---------- Öffnungsstatus (Uhrzeit in Berlin, egal wie das Gerät eingestellt ist) ----------
  function jetztBerlin() {
    var teile = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    var o = {};
    teile.forEach(function (t) { o[t.type] = t.value; });
    return { datum: new Date(Date.UTC(+o.year, +o.month - 1, +o.day)), minuten: (+o.hour % 24) * 60 + +o.minute };
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function plusTage(d, n) { var x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; }
  function ostern(j) {
    var a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451), monat = Math.floor((h + l - 7 * m + 114) / 31),
      tag = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(j, monat - 1, tag));
  }
  // Gesetzliche Feiertage in Berlin
  function feiertage(j) {
    var o = ostern(j);
    return [j + "-01-01", j + "-03-08", iso(plusTage(o, -2)), iso(plusTage(o, 1)), j + "-05-01",
      iso(plusTage(o, 39)), iso(plusTage(o, 50)), j + "-10-03", j + "-12-25", j + "-12-26"];
  }
  function istFeiertag(d) { return feiertage(d.getUTCFullYear()).indexOf(iso(d)) !== -1; }
  function zeitenAm(d) {
    if (istFeiertag(d) || (cfg.zu || []).indexOf(iso(d)) !== -1) return null;
    for (var i = 0; i < cfg.zeiten.length; i++) if (cfg.zeiten[i].tag === d.getUTCDay()) return cfg.zeiten[i];
    return null;
  }
  function min(hhmm) { var p = hhmm.split(":"); return +p[0] * 60 + +p[1]; }
  function kurz(hhmm) { return hhmm.replace(/:00$/, ""); }
  function status() {
    var n = jetztBerlin(), heute = zeitenAm(n.datum);
    if (heute && n.minuten >= min(heute.von) && n.minuten < min(heute.bis)) return { offen: true, text: "Heute geöffnet bis " + kurz(heute.bis) + " Uhr" };
    if (heute && n.minuten < min(heute.von)) return { offen: false, text: "Öffnet heute um " + kurz(heute.von) + " Uhr" };
    for (var t = 1; t <= 14; t++) {
      var d = plusTage(n.datum, t), z = zeitenAm(d);
      if (z) return { offen: false, text: "Geschlossen · öffnet " + (t === 1 ? "morgen" : TAGE[d.getUTCDay()]) + " um " + kurz(z.von) + " Uhr" };
    }
    return null;
  }
  var s = status();
  if (s) {
    document.querySelectorAll("[data-status], [data-status-pill]").forEach(function (el) {
      el.textContent = s.text; el.setAttribute("data-open", String(s.offen));
    });
  }
  var heuteTag = jetztBerlin().datum.getUTCDay();
  document.querySelectorAll('[data-tag="' + heuteTag + '"]').forEach(function (el) { el.classList.add("today"); });

  // ---------- Behandlungen aufklappen ----------
  var posten = Array.prototype.slice.call(document.querySelectorAll("[data-akk] .pos"));
  function setze(pos, offen) {
    pos.classList.toggle("offen", offen);
    var b = pos.querySelector(".pos-btn");
    if (b) b.setAttribute("aria-expanded", String(offen));
  }
  posten.forEach(function (pos) {
    setze(pos, pos.classList.contains("offen"));
    pos.querySelector(".pos-btn").addEventListener("click", function () { setze(pos, !pos.classList.contains("offen")); });
  });
  // Link direkt auf eine Behandlung (#b-microneedling) klappt sie auf
  function ausAdresse() {
    var ziel = location.hash && document.getElementById(location.hash.slice(1));
    if (ziel && ziel.classList.contains("pos")) setze(ziel, true);
  }
  ausAdresse();
  window.addEventListener("hashchange", ausAdresse);

  // ---------- Einblenden beim Scrollen (einmal) ----------
  var reveal = document.querySelectorAll("[data-reveal]");
  var bewegt = !ruhig && "IntersectionObserver" in window;
  if (bewegt) {
    doc.classList.add("rv");
    var rv = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -7% 0px" });
    reveal.forEach(function (el) { rv.observe(el); });
  }

  // ---------- Scroll-Effekte ----------
  var kopf = document.querySelector(".head");
  var pxScroll = Array.prototype.slice.call(document.querySelectorAll("[data-px-s]"));   // Hero: läuft mit dem Scrollweg
  var pxMitte = Array.prototype.slice.call(document.querySelectorAll("[data-px]"));      // Bild im Rahmen
  var worte = Array.prototype.slice.call(document.querySelectorAll("[data-worte]")).map(function (el) {
    return { el: el, w: el.querySelectorAll(".w"), n: -1 };
  });
  var reihen = Array.prototype.slice.call(document.querySelectorAll("[data-lauf]")).map(function (el) {
    return { el: el, dir: +el.getAttribute("data-lauf"), sichtbar: false };
  });
  var fortschritt = document.querySelector("[data-fortschritt]");
  var heroL = document.querySelector(".hb-l"), heroR = document.querySelector(".hb-r");
  var heroLogo = document.querySelector(".hb-logo img");
  var letztesY = window.scrollY, geplant = false;

  // zweite Fotoreihe beginnt am Ende, damit beide gegeneinander laufen können
  function reihenStart() {
    reihen.forEach(function (r) { if (r.dir < 0) r.el.scrollLeft = r.el.scrollWidth; });
  }
  if (bewegt && reihen.length) {
    reihenStart();
    window.addEventListener("load", reihenStart);
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { reihen.forEach(function (r) { if (r.el === e.target) r.sichtbar = e.isIntersecting; }); });
    });
    reihen.forEach(function (r) { ro.observe(r.el); });
  }

  function bild() {
    geplant = false;
    var y = window.scrollY, vh = window.innerHeight, dy = y - letztesY;

    // Kopfleiste: Linie, sobald gescrollt; beim Runterscrollen weg, beim Hochscrollen wieder da
    if (kopf) {
      kopf.classList.toggle("lift", y > 8);
      if (y < 160 || dy < -4) kopf.classList.remove("weg");
      else if (dy > 4) kopf.classList.add("weg");
    }

    if (bewegt) {
      // Lesefortschritt oben
      if (fortschritt) {
        var hoehe = doc.scrollHeight - vh;
        fortschritt.style.transform = "scaleX(" + (hoehe > 0 ? Math.min(1, y / hoehe) : 0).toFixed(4) + ")";
      }

      // Hero: Bilder wandern unterschiedlich schnell, die Seitenbilder weichen nach außen, das Logo kommt näher
      if (y < vh * 1.4) {
        pxScroll.forEach(function (el) { el.style.setProperty("--py", (y * +el.getAttribute("data-px-s")).toFixed(1) + "px"); });
        var p = Math.min(1, y / (vh * 0.9)), weg = (p * Math.min(48, window.innerWidth * 0.06)).toFixed(1);
        if (heroL) heroL.style.setProperty("--px", "-" + weg + "px");
        if (heroR) heroR.style.setProperty("--px", weg + "px");
        if (heroLogo) heroLogo.style.scale = (1 + p * 0.1).toFixed(4);
      }

      // Bild im Rahmen: leicht gegenläufig, gemessen am Rahmen (der sich selbst nicht bewegt)
      pxMitte.forEach(function (el) {
        var r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var ab = (r.top + r.height / 2 - vh / 2) * +el.getAttribute("data-px");
        var grenze = r.height * 0.06;
        el.style.setProperty("--py", Math.max(-grenze, Math.min(grenze, -ab)).toFixed(1) + "px");
      });

      // Einleitung: Wörter werden nacheinander dunkel
      worte.forEach(function (o) {
        var r = o.el.getBoundingClientRect();
        var p = (vh * 0.86 - r.top) / (r.height + vh * 0.3);
        var n = Math.round(Math.max(0, Math.min(1, p)) * o.w.length);
        if (n === o.n) return;
        for (var i = 0; i < o.w.length; i++) o.w[i].classList.toggle("an", i < n);
        o.n = n;
      });

      // Fotoreihen laufen beim Scrollen gegeneinander; Wischen von Hand bleibt möglich
      if (dy) reihen.forEach(function (r) { if (r.sichtbar) r.el.scrollLeft += dy * 0.42 * r.dir; });
    }
    letztesY = y;
  }
  function planen() { if (!geplant) { geplant = true; requestAnimationFrame(bild); } }
  window.addEventListener("scroll", planen, { passive: true });
  window.addEventListener("resize", planen);
  bild();

  // ---------- Feste Leiste am Handy ----------
  var dock = document.querySelector("[data-dock]");
  if (dock && "IntersectionObserver" in window) {
    var heroCta = document.querySelector("[data-hero-cta]");
    var zustand = { vorbei: false, kontakt: false, fuss: false };
    function dockSetzen() { dock.classList.toggle("an", zustand.vorbei && !zustand.kontakt && !zustand.fuss); }
    var d1 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { zustand.vorbei = !e.isIntersecting && e.boundingClientRect.top < 0; });
      dockSetzen();
    });
    if (heroCta) d1.observe(heroCta);
    var d2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.target.hasAttribute("data-kontakt")) zustand.kontakt = e.isIntersecting; else zustand.fuss = e.isIntersecting;
      });
      dockSetzen();
    });
    var kb = document.querySelector("[data-kontakt]"), fuss = document.querySelector(".foot");
    if (kb) d2.observe(kb);
    if (fuss) d2.observe(fuss);
  }

  // ---------- Karte erst nach Klick (Einwilligung) ----------
  document.querySelectorAll("[data-karte-laden]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = btn.closest("[data-karte]");
      var f = document.createElement("iframe");
      f.src = box.getAttribute("data-karte");
      f.title = "Karte: Anfahrt zur YClinic";
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      box.innerHTML = "";
      box.appendChild(f);
    });
  });

  // ---------- Terminanfrage ----------
  var dlg = document.getElementById("anfrage");
  if (dlg && typeof dlg.showModal === "function") {
    var wahl = dlg.querySelector("[data-wahl]");
    var wunsch = dlg.querySelector("[data-wunsch]");
    var text = dlg.querySelector("[data-text]");
    var hinweis = dlg.querySelector("[data-hinweis]");
    var hinweisStart = hinweis ? hinweis.textContent : "";
    var selbstGeschrieben = false;

    function vorschlag() {
      var b = null;
      for (var i = 0; i < cfg.behandlungen.length; i++) if (cfg.behandlungen[i].id === wahl.value) b = cfg.behandlungen[i];
      var was = b ? "einen Termin für " + b.satz + " (" + b.minuten + " Min.)" : "einen Beratungstermin";
      var w = wunsch.value.trim();
      return "Hallo, ich hätte gern " + was + "." + (w ? " Am besten passt mir: " + w + "." : "") + " Wann hätten Sie Zeit?";
    }
    function aktualisieren() { if (!selbstGeschrieben) text.value = vorschlag(); }
    wahl.addEventListener("change", aktualisieren);
    wunsch.addEventListener("input", aktualisieren);
    text.addEventListener("input", function () { selbstGeschrieben = true; });

    document.querySelectorAll("[data-anfrage]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var id = a.getAttribute("data-anfrage");
        if (id) wahl.value = id;
        selbstGeschrieben = false;
        if (hinweis) hinweis.textContent = hinweisStart;
        aktualisieren();
        dlg.showModal();
      });
    });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

    function kopieren(t) {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; });
      try {
        text.select(); var ok = document.execCommand("copy"); return Promise.resolve(ok);
      } catch (err) { return Promise.resolve(false); }
    }
    dlg.querySelectorAll("[data-senden]").forEach(function (a) {
      a.addEventListener("click", function () {
        var t = text.value.trim();
        var art = a.getAttribute("data-senden");
        if (art === "whatsapp") a.href = a.href.split("?")[0] + "?text=" + encodeURIComponent(t);
        if (art === "email") a.href = a.href.split("?")[0] + "?subject=" + encodeURIComponent("Terminanfrage") + "&body=" + encodeURIComponent(t);
        if (art === "instagram") {
          kopieren(t).then(function (ok) {
            if (hinweis) hinweis.textContent = ok ? "Text kopiert. In Instagram einfügen und senden." : "Bitte den Text oben markieren und kopieren.";
          });
        }
      });
    });
  }

  // ---------- Fotos groß ----------
  var lb = document.getElementById("lightbox");
  var fotos = Array.prototype.slice.call(document.querySelectorAll("[data-gross]"));
  if (lb && fotos.length && typeof lb.showModal === "function") {
    var lbBild = lb.querySelector("[data-lb-bild]");
    var aktuell = 0;
    function zeige(i) {
      aktuell = (i + fotos.length) % fotos.length;
      lbBild.src = fotos[aktuell].getAttribute("data-gross");
      lbBild.alt = fotos[aktuell].getAttribute("data-alt") || "";
    }
    fotos.forEach(function (f, i) { f.addEventListener("click", function () { zeige(i); lb.showModal(); }); });
    lb.querySelectorAll("[data-lb]").forEach(function (b) {
      b.addEventListener("click", function () { zeige(aktuell + +b.getAttribute("data-lb")); });
    });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-in")) lb.close(); });
    lb.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") zeige(aktuell + 1);
      if (e.key === "ArrowLeft") zeige(aktuell - 1);
    });
    var startX = null;
    lb.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) zeige(aktuell + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }
})();
