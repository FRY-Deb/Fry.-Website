(function () {
  var body = document.getElementById("encBody");
  if (!body) return;
  var bar = document.getElementById("encBar"), stepLabel = document.getElementById("encStepLabel");
  var btnBack = document.getElementById("encBack"), btnNext = document.getElementById("encNext");
  var msg = document.getElementById("encMsg"), form = document.getElementById("encForm");

  // type: "one" = una opción, "many" = varias, "text" = texto libre (opcional)
  var STEPS = [
    { title: "Tú y FRY.", qs: [
      { id: "freq", t: "one", q: "¿Cuántas veces has pedido en FRY.?", o: ["Es mi primera vez", "2 o 3 veces", "Más de 3 veces"] },
      { id: "fav", t: "many", q: "¿Qué sueles pedir?", o: ["Tiras", "Hamburguesa", "FRY BITES", "Patatas Especiales", "Fiesta Mixta", "Combo"] },
      { id: "how", t: "one", q: "¿Cómo nos conociste?", o: ["Instagram", "TikTok", "Un amigo o familiar", "Un cupón en el portal o buzón", "Buscando en internet", "Otro"] }
    ] },
    { title: "Las tiras", qs: [
      { id: "t_size", t: "one", q: "El tamaño de las tiras", o: ["Pequeñas", "Perfectas", "Podrían ser más grandes"] },
      { id: "t_crisp", t: "one", q: "El crujiente", o: ["Poco crujientes", "Justo como me gusta", "Demasiado duras"] },
      { id: "t_hot", t: "one", q: "El picante", o: ["Poco picante", "Perfecto", "Demasiado picante", "Me gustaría elegir el nivel"] }
    ] },
    { title: "La hamburguesa", qs: [
      { id: "h_size", t: "one", q: "El tamaño de la hamburguesa", o: ["Pequeña", "Perfecta", "Demasiado grande"] },
      { id: "h_add", t: "many", q: "¿Qué le añadirías?", o: ["Bacon", "Cebolla crujiente", "Jalapeños", "Lechuga y tomate", "Otro tipo de queso", "Nada, está bien así"] },
      { id: "h_rem", t: "many", q: "¿Qué le quitarías?", o: ["Pepinillos", "Salsa", "Queso", "Nada, está bien así"] }
    ] },
    { title: "Salsas y precio", qs: [
      { id: "s_taste", t: "one", q: "La salsa FRY.: el sabor", o: ["Está bien así", "Más ácida", "Más dulce", "Más picante", "Menos picante"] },
      { id: "s_tex", t: "one", q: "La salsa FRY.: la textura", o: ["Perfecta", "Más espesa", "Más líquida"] },
      { id: "s_qty", t: "one", q: "La cantidad de salsa", o: ["Poca", "Justa", "Quiero más"] },
      { id: "s_new", t: "many", q: "¿Qué salsas nuevas probarías?", o: ["Bourbon", "Sweet Chilli", "Habanero Mango", "Ninguna"] },
      { id: "p_tiras", t: "one", q: "El precio de las tiras", o: ["Barato", "Justo", "Caro"] },
      { id: "p_burger", t: "one", q: "El precio de la hamburguesa", o: ["Barato", "Justo", "Caro"] },
      { id: "p_ship", t: "one", q: "El precio del envío", o: ["Justo", "Caro"] }
    ] },
    { title: "Tu opinión", qs: [
      { id: "n_new", t: "many", q: "¿Qué producto nuevo te gustaría que sacáramos?", o: ["Alitas", "Nuggets", "Wrap", "Ensalada", "Postre", "Menú individual", "Otras bebidas", "Otra cosa"] },
      { id: "n_new_txt", t: "text", q: "Si es otra cosa, cuéntanos cuál (opcional)", max: 200 },
      { id: "d_time", t: "one", q: "El tiempo de entrega", o: ["Rápido", "Bien", "Lento"] },
      { id: "d_pack", t: "one", q: "Cómo te llega la comida", o: ["Caliente y perfecta", "Algo tibia", "Aplastada o mal envasada"] },
      { id: "rec", t: "one", q: "¿Nos recomendarías a un amigo?", o: ["Seguro que sí", "Probablemente", "No estoy seguro", "No"] },
      { id: "free", t: "text", q: "¿Algo más que quieras decirnos? (opcional)", max: 500 }
    ] }
  ];

  var answers = {};   // id -> texto (una) | [textos] (varias) | texto libre
  var step = 0;
  var allQs = [];
  STEPS.forEach(function (s) { s.qs.forEach(function (q) { allQs.push(q); }); });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function show(text, cls) { msg.textContent = text; msg.className = "enc-msg " + (cls || ""); }

  function render() {
    var s = STEPS[step];
    var html = "<h2>" + esc(s.title) + "</h2>";
    s.qs.forEach(function (q) {
      var cur = answers[q.id];
      html += '<fieldset class="enc-q"><legend>' + esc(q.q) + "</legend>";
      if (q.t === "many") html += '<span class="enc-hint">Puedes elegir varias</span>';
      if (q.t === "text") {
        html += '<textarea data-q="' + q.id + '" maxlength="' + q.max + '" placeholder="Escribe aquí…">' + esc(cur || "") + "</textarea>";
      } else {
        html += '<div class="enc-opts">' + q.o.map(function (o) {
          var on = q.t === "many" ? (cur || []).indexOf(o) >= 0 : cur === o;
          return '<label class="enc-opt"><input type="' + (q.t === "many" ? "checkbox" : "radio") + '" name="' + q.id + '" value="' + esc(o) + '" data-q="' + q.id + '"' + (on ? " checked" : "") + "><span>" + esc(o) + "</span></label>";
        }).join("") + "</div>";
      }
      html += "</fieldset>";
    });
    body.innerHTML = html;
    var pct = Math.round((step / STEPS.length) * 100);
    bar.style.width = Math.max(6, pct) + "%";
    stepLabel.textContent = "Paso " + (step + 1) + " de " + STEPS.length;
    btnBack.style.display = step === 0 ? "none" : "";
    btnNext.textContent = step === STEPS.length - 1 ? "Enviar mis respuestas" : "Siguiente";
    show("");
    try { window.scrollTo({ top: Math.max(0, form.getBoundingClientRect().top + window.pageYOffset - 140), behavior: "smooth" }); } catch (e) {}
  }

  function qById(id) { for (var i = 0; i < allQs.length; i++) if (allQs[i].id === id) return allQs[i]; return null; }

  body.addEventListener("change", function (e) {
    var t = e.target, id = t.dataset && t.dataset.q; if (!id) return;
    var q = qById(id); if (!q) return;
    if (q.t === "many") {
      var list = answers[id] || [], v = t.value, i = list.indexOf(v);
      if (t.checked && i < 0) list.push(v);
      if (!t.checked && i >= 0) list.splice(i, 1);
      if (list.length) answers[id] = list; else delete answers[id];
    } else if (q.t === "one") {
      answers[id] = t.value;
    }
  });
  body.addEventListener("input", function (e) {
    var t = e.target, id = t.dataset && t.dataset.q; if (!id || t.tagName !== "TEXTAREA") return;
    var v = t.value.trim();
    if (v) answers[id] = v.slice(0, 500); else delete answers[id];
  });

  btnBack.addEventListener("click", function () { if (step > 0) { step--; render(); } });
  btnNext.addEventListener("click", function () {
    if (step < STEPS.length - 1) { step++; render(); return; }
    send();
  });

  function send() {
    if (!Object.keys(answers).length) { show("Responde al menos una pregunta para poder enviarla.", "is-error"); return; }
    if (typeof firebase === "undefined" || typeof FRY_FIREBASE_CONFIG === "undefined") {
      show("No hemos podido conectar. Inténtalo de nuevo en un momento.", "is-error"); return;
    }
    try { if (!firebase.apps.length) firebase.initializeApp(FRY_FIREBASE_CONFIG); }
    catch (err) { show("No hemos podido conectar. Inténtalo de nuevo en un momento.", "is-error"); return; }

    // Para Firebase: por identificador. Para la hoja y el resumen semanal: con el texto de la pregunta.
    var byText = {};
    allQs.forEach(function (q) { if (answers[q.id] != null) byText[q.q] = answers[q.id]; });

    btnNext.disabled = true; btnBack.disabled = true;
    show("Enviando…", "");
    var fbOk = firebase.database().ref("surveys").push({
      v: 1,
      ts: firebase.database.ServerValue.TIMESTAMP,
      a: answers
    }).then(function () { return true; }).catch(function () { return false; });

    var shOk = Promise.resolve(false);
    if (typeof FRY_SHEETS !== "undefined" && FRY_SHEETS.url) {
      shOk = fetch(FRY_SHEETS.url, { method: "POST", mode: "no-cors", body: JSON.stringify({ token: FRY_SHEETS.token, action: "survey", a: byText }) })
        .then(function () { return true; }).catch(function () { return false; });
    }
    Promise.all([fbOk, shOk]).then(function (r) {
      if (!r[0] && !r[1]) {
        btnNext.disabled = false; btnBack.disabled = false;
        show("No hemos podido enviar tus respuestas. Inténtalo de nuevo en un momento.", "is-error");
        return;
      }
      try { localStorage.setItem("fryEncuestaDone", String(Date.now())); } catch (e) {}
      done();
    });
  }

  function done() {
    bar.style.width = "100%";
    stepLabel.textContent = "";
    document.getElementById("encIntro").style.display = "none";
    form.innerHTML = '<div class="enc-done"><h2>¡Gracias!</h2>' +
      "<p>Hemos recibido tus respuestas. Las leemos todas y nos ayudan a mejorar FRY.</p>" +
      '<a class="btn btn-primary" href="carta.html">Ver la carta</a></div>';
  }

  render();
})();
