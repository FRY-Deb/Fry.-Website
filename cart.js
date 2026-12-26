(function () {
  "use strict";

  var CART_KEY = "fryCart";
  var SHIPPING_KEY = "fryShipping";
  var PAYMENT_KEY = "fryPayment";
  var SCHEDULE_TYPE_KEY = "fryScheduleType";
  var SCHEDULE_TIME_KEY = "fryScheduleTime";
  var DISCOUNT_KEY = "fryDiscountApplied";
  var MODE_KEY = "fryDeliveryMode";
  var REWARD_KEY = "fryReward";
  var NAME_KEY = "fryCustomerName";
  var STREET_KEY = "fryStreet";
  var POSTAL_KEY = "fryPostal";
  var FLOOR_KEY = "fryFloor";
  var ACCESS_NOTES_KEY = "fryAccessNotes";
  var HOW_FOUND_KEY = "fryHowFound";
  var MKT_KEY = "fryMarketing";
  var MKT_EMAIL_KEY = "fryMktEmail";
  var SAVE_KEY = "frySaveData";
  var LAST_ORDER_KEY = "fryLastOrder";
  var WHATSAPP_NUMBER = "34669765785"; // debe coincidir con lib/manifest.js
  var DEFAULT_SHIPPING = ""; // "" = todavía no hay un código postal válido (obligatorio antes de pedir)
  var DEFAULT_PAYMENT = "Efectivo";

  var HOW_FOUND_OPTIONS = ["Instagram", "TikTok", "Boca a boca", "Vi el flyer", "Otro"];

  // Los códigos y sus porcentajes viven en offers-requirements.js
  // (FRY_OFFERS); aquí solo se guarda qué código tiene aplicado el
  // cliente y se comprueba en vivo si el admin lo tiene activado.

  // Tiempo estimado de entrega por zona: cocina (15 min) + reparto real,
  // con un mínimo de 30 min incluso en la zona más cercana.
  var TIME_ESTIMATES = {
    "Villaverde": "30-40 min",
    "Puente de Vallecas": "35-45 min",
    "Usera": "35-45 min",
    "Getafe": "35-45 min",
    "Villa de Vallecas": "35-45 min",
    "Arganzuela": "40-50 min",
    "Carabanchel": "40-50 min",
    "Leganés": "40-50 min",
    "Moratalaz": "40-50 min",
    "Fuera de estas zonas": "A confirmar por WhatsApp"
  };

  function timeEstimateFor(shipping) {
    if (TIME_ESTIMATES[shipping.zone]) return TIME_ESTIMATES[shipping.zone];
    return (typeof FRY_tiempoPorCoste === "function") ? FRY_tiempoPorCoste(shipping.cost) : "30-40 min";
  }

  function escHTML(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Precios vigentes. Un carrito guardado antes de un cambio de precio
  // conserva el precio viejo en el navegador del cliente; aquí se corrige.
  var CURRENT_PRICES = {
    "Ración 4 Tiras": 9.5,
    "Hamburguesa FRY.": 9.5,
    "Hamburguesa FRY. + filete extra": 13.5,
    "Patatas Especiales FRY. — Grande": 10.5,
    "Coca-Cola 2L": 3.9,
    "Coca-Cola Zero 2L": 3.9,
    "Fanta Naranja 2L": 3.9,
    "FRY BITES — 10 uds": 4.5,
    "FRY BITES — 20 uds": 8.5,
    "FRY BITES — 30 uds": 11.9,
    "Salsa FRY. (vaso 473 ml)": 3,
    "Miel": 1.5,
    "Ranch FRY. (vaso 473 ml)": 3,
    "Maple Syrup Bourbon": 4,
    "Combo Black": 36,  // solo en Black Friday (ver blackfriday-config.js)
    "Combo Loud": 40
  };

  // Nombres antiguos de la Ranch (30 g y 200 g) en carritos guardados antes del cambio.
  var LEGACY_NAMES = {
    "Miel — Tarrina 30g": "Miel",
    "Salsa Ranch FRY — Tarrina 30g": "Ranch FRY. (vaso 473 ml)",
    "Salsa Ranch FRY — Tarrina 200g": "Ranch FRY. (vaso 473 ml)",
    "Tarrina de Salsa Ranch FRY.": "Ranch FRY. (vaso 473 ml)",
    "Tarrina de Salsa FRY.": "Salsa FRY. (vaso 473 ml)"
  };

  function getCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      var cart = raw ? JSON.parse(raw) : [];
      // las piezas ya no se venden: si estaban en un carrito guardado, se quitan
      cart = cart.filter(function (i) { return i.name !== "Ración 2 Piezas" && !/^Fiesta Mixta/.test(i.name); });  // la Fiesta Mixta ya no se vende
      // el Combo Black solo se vende en Black Friday: pasada la fecha se quita de carritos guardados
      var bfOn = !window.FRY_BF || window.FRY_BF.active();
      cart = cart.filter(function (i) { return bfOn || i.name !== "Combo Black"; });
      if (selActive()) cart = cart.filter(function (i) { return FRY_SEL_OUT.indexOf(i.name) === -1; });
      cart.forEach(function (i) {
        if (LEGACY_NAMES.hasOwnProperty(i.name)) i.name = LEGACY_NAMES[i.name];
        if (CURRENT_PRICES.hasOwnProperty(i.name)) i.price = CURRENT_PRICES[i.name];
        if (/^Fiesta Mixta/.test(i.name)) i.price = window.FRY_BF ? window.FRY_BF.fiesta() : 61.9;
      });
      return cart;
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) {
      /* almacenamiento no disponible: seguimos sin persistencia */
    }
    updateBadge();
    refreshAllQtyControls();
  }

  function parsePrice(str) {
    var cleaned = String(str).replace(/[^\d,.-]/g, "").replace(",", ".");
    var n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  function formatPrice(num) {
    return num.toFixed(2).replace(".", ",");
  }

  function addToCart(name, priceStr) {
    var cart = getCart();
    var existing = cart.filter(function (i) { return i.name === name; })[0];
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ name: name, price: parsePrice(priceStr), qty: 1 });
    }
    saveCart(cart);
    renderCartPage();
  }

  function removeFromCart(name) {
    var cart = getCart().filter(function (i) { return i.name !== name; });
    saveCart(cart);
    renderCartPage();
  }

  function updateQty(name, delta) {
    var cart = getCart();
    var item = cart.filter(function (i) { return i.name === name; })[0];
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      removeFromCart(name);
      return;
    }
    saveCart(cart);
    renderCartPage();
  }

  function cartCount() {
    return getCart().reduce(function (sum, i) { return sum + i.qty; }, 0);
  }

  function cartTotal() {
    return getCart().reduce(function (sum, i) { return sum + i.qty * i.price; }, 0);
  }

  // Copia en memoria: si el navegador no deja usar localStorage (navegadores
  // integrados de Instagram/TikTok, modo privado...), el selector sigue funcionando.
  var memDeliveryMode = null;
  function getDeliveryMode() {
    if (memDeliveryMode) return memDeliveryMode;
    try { return localStorage.getItem(MODE_KEY) === "pickup" ? "pickup" : "delivery"; } catch (e) { return "delivery"; }
  }

  function saveDeliveryMode(mode) {
    memDeliveryMode = mode === "pickup" ? "pickup" : "delivery";
    try { localStorage.setItem(MODE_KEY, memDeliveryMode); } catch (e) { /* sin persistencia */ }
  }


  // ---------------------------------------------------------------
  // Puntos y recompensas (solo con sesión iniciada)
  // ---------------------------------------------------------------
  var authUser = null;
  var userProfile = null;
  var userBalance = 0;
  var pointsLogRef = null;
  var authReady = false;

  function getRewardId() {
    try { return localStorage.getItem(REWARD_KEY) || ""; } catch (e) { return ""; }
  }

  function saveRewardId(id) {
    try { localStorage.setItem(REWARD_KEY, id || ""); } catch (e) { /* sin persistencia */ }
  }

  // Recompensa aplicada y vigente (con sesión y puntos suficientes), o null.
  function activeReward() {
    var id = getRewardId();
    if (!id || !authUser || typeof FRY_REWARDS === "undefined" || !FRY_REWARDS[id]) return null;
    if (userBalance < FRY_REWARDS[id].points) return null;
    if (FRY_REWARDS[id].type === "shipping" && !rewardShippingFits(FRY_REWARDS[id], parseShippingRaw(getShippingValue()))) return null;
    return { id: id, def: FRY_REWARDS[id] };
  }

  // ¿Vale esta recompensa de envío gratis para la zona elegida? (solo a domicilio)
  function rewardShippingFits(def, shipping) {
    if (getDeliveryMode() === "pickup" || shipping.zone === "") return false;
    if (shipping.cost === null) return !!def.outside;
    return def.zones.indexOf(shipping.zone) !== -1;
  }

  function currentRewardFreeItem() {
    var r = activeReward();
    return r && r.def.type === "freeitem" ? { name: r.def.itemName, price: 0, qty: 1 } : null;
  }

  // Descuento (€) de la recompensa porcentual, sobre el subtotal ya con código.
  function currentRewardDiscount(subtotalAfterCode) {
    var r = activeReward();
    if (!r || r.def.type !== "percent") return 0;
    return Math.max(0, Math.min(subtotalAfterCode * r.def.rate, r.def.maxDiscount));
  }

  function initAuth() {
    if (!ensureFirebaseInitialized() || !firebase.auth) { authReady = true; return; }
    try {
      firebase.auth().onAuthStateChanged(function (user) {
        authUser = user || null;
        userProfile = null;
        userBalance = 0;
        authReady = true;
        if (!authUser) maybeShowAccountPrompt();
        if (pointsLogRef) { pointsLogRef.off(); pointsLogRef = null; }
        if (authUser) {
          firebase.database().ref("users/" + authUser.uid).once("value").then(function (s) {
            userProfile = s.val();
            applyProfileDefaults();
            renderCartPage();
          }).catch(function () {});
          pointsLogRef = firebase.database().ref("points/" + authUser.uid + "/log");
          pointsLogRef.on("value", function (s) {
            userBalance = typeof FRY_computeBalance === "function" ? FRY_computeBalance(s.val() || {}, Date.now(), authUser && authUser.email).available : 0;
            renderCartPage();
          }, function () {});
        }
        renderCartPage();
      });
    } catch (e) { authReady = true; }
  }


  // Puntos que daría el pedido actual (100 por cada 1 pagado, sin envío).
  function pointsForCurrentOrder() {
    var cart = getCart();
    var subtotal = cartTotal();
    var codeDiscount = currentDiscountAmount(cart, subtotal);
    var rewardDiscount = currentRewardDiscount(subtotal - codeDiscount);
    var payable = Math.max(0, subtotal - codeDiscount - rewardDiscount);
    var perEuro = typeof FRY_pointsPerEuro === "function" ? FRY_pointsPerEuro(Date.now()) : (typeof FRY_POINTS_PER_EURO !== "undefined" ? FRY_POINTS_PER_EURO : 100);
    return Math.floor(payable * perEuro);
  }

  var ACCOUNT_PROMPT_KEY = "fryAccountPromptShown";

  function closeAccountPrompt() {
    var o = document.querySelector("[data-account-prompt]");
    if (o) o.classList.remove("is-open");
  }

  // ---------------------------------------------------------------
  // Venta sugerida: ventana "¿Completamos tu pedido?" al abrir el carrito.
  // Sale UNA vez por sesión, solo con sugerencias que aún no están en el pedido,
  // y se cierra con la X, "Continuar", Esc o tocando fuera (nunca bloquea el resto).
  // ---------------------------------------------------------------
  var UPSELL_KEY = "fryUpsellShown";
  var upsellOpen = false, accountPromptPending = false;
  var UPSELL_POTATOES = [
    { value: "Patatas Fritas — Pequeña", price: "3,40", label: "Fritas pequeñas — 3,40" },
    { value: "Patatas Fritas — Mediana", price: "5,20", label: "Fritas medianas — 5,20" },
    { value: "Patatas Fritas — Grande", price: "6,50", label: "Fritas familiares — 6,50" },
    { value: "Patatas Especiales FRY. — Pequeña", price: "5,20", label: "Especiales pequeñas (con Ranch y miel) — 5,20" },
    { value: "Patatas Especiales FRY. — Grande", price: "10,50", label: "Especiales familiares (con Ranch y miel) — 10,50" }
  ];
  var UPSELL_BITES = [
    { value: "FRY BITES — 10 uds", price: "4,50", label: "10 uds — 4,50" },
    { value: "FRY BITES — 20 uds", price: "8,50", label: "20 uds — 8,50" },
    { value: "FRY BITES — 30 uds", price: "11,90", label: "30 uds — 11,90" }
  ];
  var UPSELL_DRINKS = [
    { value: "Coca-Cola 2L", price: "3,90", label: "Coca-Cola — 3,90" },
    { value: "Coca-Cola Zero 2L", price: "3,90", label: "Coca-Cola Zero — 3,90" },
    { value: "Fanta Naranja 2L", price: "3,90", label: "Fanta Naranja — 3,90" },
    { value: "Nestea 1,5L", price: "3,50", label: "Nestea (1,5 L) — 3,50" }
  ];

  function upsellSuggestions() {
    var names = getCart().map(function (i) { return i.name; });
    var has = function (re) { return names.some(function (n) { return re.test(n); }); };
    var fiesta = has(/^Fiesta Mixta/);
    var list = [];
    if (!fiesta && !has(/^Patatas/)) list.push({ title: "Patatas", text: "Fritas con sazón cajún o especiales. Elige el tamaño.", options: UPSELL_POTATOES, sel: 1 });
    if (!has(/^FRY BITES/)) list.push({ title: "FRY BITES", text: "Bocaditos de pollo rebozado, crujientes y picantes, para picar.", options: UPSELL_BITES, sel: 0 });
    if (!fiesta && !has(/(Coca-Cola|Fanta|Nestea|Refresco)/i)) list.push({ title: "Bebida de 2 L", text: "Para compartir. Elige tu sabor.", options: UPSELL_DRINKS, sel: 0 });
    return list;
  }

  function closeUpsell() {
    var o = document.querySelector("[data-upsell-overlay]");
    if (o) o.classList.remove("is-open");
    upsellOpen = false;
    if (accountPromptPending) { accountPromptPending = false; maybeShowAccountPrompt(); }
  }

  function maybeShowUpsell() {
    if (!document.querySelector("[data-cart-items]")) return;       // solo en la página del carrito
    if (!getCart().length) return;
    if (isPausedToday()) return;                                     // día sin pedidos: nada de sugerencias
    try {
      if (sessionStorage.getItem(UPSELL_KEY)) return;
    } catch (e) { /* sin sessionStorage: se muestra igualmente */ }
    var sugg = upsellSuggestions();
    if (!sugg.length) return;
    try { sessionStorage.setItem(UPSELL_KEY, "1"); } catch (e) {}

    upsellOpen = true;
    var overlay = document.createElement("div");
    overlay.className = "upsell-overlay";
    overlay.setAttribute("data-upsell-overlay", "");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    var items = sugg.map(function (g, idx) {
      var opts = '<select class="menu-card-select upsell-select" data-upsell-select aria-label="Elegir ' + escHTML(g.title) + '">' +
        g.options.map(function (o, k) { return '<option value="' + escHTML(o.value) + '" data-price="' + escHTML(o.price) + '"' + (k === g.sel ? " selected" : "") + ">" + escHTML(o.label) + "</option>"; }).join("") + "</select>";
      return '<div class="upsell-item" data-upsell-idx="' + idx + '">' +
        '<p class="upsell-item-text"><strong>' + escHTML(g.title) + "</strong><br>" + escHTML(g.text) + "</p>" +
        '<div class="upsell-row">' + opts +
        '<button type="button" class="menu-card-add upsell-add" data-upsell-add>+ Añadir</button></div>' +
      "</div>";
    }).join("");
    overlay.innerHTML =
      '<div class="upsell-box">' +
        '<button type="button" class="upsell-close" data-upsell-close aria-label="Cerrar">×</button>' +
        '<span class="eyebrow upsell-eyebrow">Para completar tu pedido</span>' +
        '<h2 class="upsell-title">¿Te apetece añadir algo?</h2>' +
        items +
        '<button type="button" class="upsell-dismiss" data-upsell-close>Continuar con mi pedido</button>' +
      "</div>";
    document.body.appendChild(overlay);

    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeUpsell(); });
    var closers = overlay.querySelectorAll("[data-upsell-close]");
    for (var i = 0; i < closers.length; i++) closers[i].addEventListener("click", closeUpsell);
    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape" && upsellOpen) { closeUpsell(); document.removeEventListener("keydown", onKey); }
    });
    var addBtns = overlay.querySelectorAll("[data-upsell-add]");
    for (var k = 0; k < addBtns.length; k++) {
      addBtns[k].addEventListener("click", function () {
        var row = this.closest(".upsell-item");
        var sel = row.querySelector("[data-upsell-select]");
        var opt = sel.options[sel.selectedIndex];
        addToCart(opt.value, opt.getAttribute("data-price"));
        this.textContent = "✓ Añadido";
        this.disabled = true;
        row.classList.add("is-added");
      });
    }
    setTimeout(function () { overlay.classList.add("is-open"); }, 30);
  }

  // Ventana que invita a crear una cuenta (solo a quien no ha iniciado sesión,
  // una vez por sesión del navegador).
  function maybeShowAccountPrompt() {
    if (!document.querySelector("[data-cart-items]")) return;
    if (isPausedToday()) return;                                     // día sin pedidos: sin avisos
    if (upsellOpen) { accountPromptPending = true; return; }       // primero las sugerencias; después, este aviso
    if (authUser || !getCart().length) return;
    try {
      if (sessionStorage.getItem(ACCOUNT_PROMPT_KEY)) return;
      sessionStorage.setItem(ACCOUNT_PROMPT_KEY, "1");
    } catch (e) { /* sin sessionStorage: se muestra igualmente */ }

    var pts = pointsForCurrentOrder();
    var overlay = document.createElement("div");
    overlay.className = "upsell-overlay";
    overlay.setAttribute("data-account-prompt", "");
    overlay.innerHTML =
      '<div class="upsell-box">' +
        '<button type="button" class="upsell-close" data-prompt-close aria-label="Cerrar">×</button>' +
        '<span class="eyebrow upsell-eyebrow">Programa de puntos</span>' +
        '<h2 class="upsell-title">Crea tu cuenta y gana recompensas</h2>' +
        '<p class="upsell-item-text">Si creas una cuenta, cada pedido te da puntos que puedes canjear por <strong>patatas, refrescos, hamburguesas gratis o un 50% de descuento</strong>. ' +
          'Con esta compra conseguirías <strong>(' + FRY_formatPoints(pts) + ' puntos)</strong>.</p>' +
        '<div class="prompt-actions">' +
          '<a class="btn btn-primary" href="cuenta.html">Crear cuenta o entrar</a>' +
          '<button type="button" class="upsell-dismiss" data-prompt-close>Seguir sin cuenta</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(overlay);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeAccountPrompt(); });
    var closers = overlay.querySelectorAll("[data-prompt-close]");
    for (var i = 0; i < closers.length; i++) closers[i].addEventListener("click", closeAccountPrompt);
    setTimeout(function () { overlay.classList.add("is-open"); }, 30);
  }

  function renderPointsBox() {
    var box = document.querySelector("[data-points-box]");
    if (!box) return;
    if (typeof FRY_REWARDS === "undefined") { box.parentNode.style.display = "none"; return; }
    if (!authReady) { box.innerHTML = '<p class="cart-points-line">Cargando tus puntos…</p>'; return; }
    if (!authUser) {
      box.innerHTML = '<p class="cart-points-line" style="margin:0;"><a href="cuenta.html">Inicia sesión o crea tu cuenta</a> y gana <strong>' + (window.FRY_BF && window.FRY_BF.active() ? '200 puntos por cada 1 (doble de puntos Black Friday)' : '100 puntos por cada 1') + '</strong> que gastes.</p>';
      return;
    }
    var applied = getRewardId();
    var options = FRY_REWARD_ORDER.map(function (id) {
      var r = FRY_REWARDS[id];
      var ok = userBalance >= r.points;
      return '<option value="' + id + '"' + (ok ? "" : " disabled") + (applied === id ? " selected" : "") + ">" +
        escHTML(r.label) + " — " + FRY_formatPoints(r.points) + " pts" + (ok ? "" : " (te faltan " + FRY_formatPoints(r.points - userBalance) + ")") + "</option>";
    }).join("");
    var name = (userProfile && userProfile.name) ? escHTML(userProfile.name) : "tu cuenta";
    box.innerHTML =
      '<p class="cart-points-line">Hola, ' + name + '. Tienes <strong>' + FRY_formatPoints(userBalance) + '</strong> puntos. <a href="cuenta.html">Ver mi cuenta</a></p>' +
      '<div class="cart-points-row">' +
        '<select data-reward-select aria-label="Elegir recompensa"><option value="">— Elige una recompensa —</option>' + options + "</select>" +
        '<button type="button" class="cart-discount-btn" data-reward-apply>Canjear</button>' +
        (applied ? '<button type="button" class="cart-discount-btn" data-reward-remove>Quitar</button>' : "") +
      "</div>" +
      '<p class="cart-points-msg" data-reward-msg></p>';

    var sel = box.querySelector("[data-reward-select]");
    var msg = box.querySelector("[data-reward-msg]");
    var applyBtn = box.querySelector("[data-reward-apply]");
    var removeBtn = box.querySelector("[data-reward-remove]");
    var act = activeReward();
    if (act) {
      msg.textContent = "Canje aplicado: " + act.def.label + ". Se descontarán " + FRY_formatPoints(act.def.points) + " puntos cuando FRY. confirme el pedido.";
      msg.className = "cart-points-msg is-ok";
    } else if (applied && FRY_REWARDS[applied] && FRY_REWARDS[applied].type === "shipping" && userBalance >= FRY_REWARDS[applied].points) {
      msg.textContent = "Ese canje de envío no vale para la zona que has elegido (o para recogida). Cambia de zona o elige otra recompensa; no se te descontarán puntos.";
      msg.className = "cart-points-msg is-error";
    }
    applyBtn.addEventListener("click", function () {
      if (!sel.value) { msg.textContent = "Elige primero una recompensa."; msg.className = "cart-points-msg is-error"; return; }
      if (userBalance < FRY_REWARDS[sel.value].points) { msg.textContent = "No tienes puntos suficientes para esa recompensa."; msg.className = "cart-points-msg is-error"; return; }
      saveRewardId(sel.value);
      renderCartPage();
    });
    if (removeBtn) removeBtn.addEventListener("click", function () { saveRewardId(""); renderCartPage(); });
  }

  function getShippingValue() {
    if (getDeliveryMode() === "pickup") return "Recogida en el local|0";
    var z = postalInfo();
    if (!z) return DEFAULT_SHIPPING;
    return z.zone + "|" + (z.cost === null ? "" : z.cost.toFixed(2));
  }

  // Zona y envío según el código postal escrito (null = vacío o no válido).
  function postalInfo() {
    return (typeof FRY_zonaPorCP === "function") ? FRY_zonaPorCP(getField(POSTAL_KEY)) : null;
  }

  // Por qué no se puede pedir: texto exacto del error y campo donde está.
  function postalProblem() {
    var raw = getField(POSTAL_KEY).replace(/\s/g, "");
    if (typeof FRY_zonaPorCP !== "function") return "No hemos podido cargar las zonas de reparto. Recarga la página e inténtalo otra vez.";
    if (raw === "") return "Falta el código postal. Escríbelo en el campo «Cód. postal» (5 cifras) para calcular el envío y poder pedir.";
    if (!/^\d+$/.test(raw)) return "El código postal solo lleva números. Revisa el campo «Cód. postal».";
    if (raw.length !== 5) return "El código postal tiene que tener 5 cifras y has puesto " + raw.length + ". Revisa el campo «Cód. postal».";
    if (!FRY_zonaPorCP(raw)) return "Ese código postal no existe. Revisa el campo «Cód. postal».";
    return "";
  }

  function saveShippingValue(value) {
    try {
      localStorage.setItem(SHIPPING_KEY, value);
    } catch (e) {
      /* sin persistencia disponible */
    }
  }

  function parseShippingRaw(value) {
    var parts = String(value).split("|");
    var zone = parts[0];
    var cost = parts[1] ? parseFloat(parts[1]) : null; // null = "fuera de zona, a consultar"
    return { zone: zone, cost: cost };
  }

  // Envío a pagar: si hay un canje de envío gratis que vale para la zona, se descuenta (hasta su tope).
  // waived = euros de envío que cubre el canje; fuera de zona sigue "a consultar".
  function parseShippingValue(value) {
    var s = parseShippingRaw(value);
    s.waived = 0;
    var r = activeReward();
    if (r && r.def.type === "shipping") {
      if (s.cost !== null) {
        s.waived = Math.min(s.cost, r.def.maxShipping);
        s.cost = Math.round((s.cost - s.waived) * 100) / 100;
      } else {
        s.waived = r.def.maxShipping;
      }
    }
    return s;
  }

  function getPaymentMethod() {
    try {
      var v = localStorage.getItem(PAYMENT_KEY);
      return (v === "Efectivo" || v === "Bizum") ? v : DEFAULT_PAYMENT;   // solo Efectivo y Bizum (si quedaba guardado Tarjeta, vuelve al valor por defecto)
    } catch (e) {
      return DEFAULT_PAYMENT;
    }
  }

  function savePaymentMethod(value) {
    try { localStorage.setItem(PAYMENT_KEY, value); } catch (e) { /* sin persistencia */ }
  }

  function getScheduleType() {
    try {
      return localStorage.getItem(SCHEDULE_TYPE_KEY) || "now";
    } catch (e) {
      return "now";
    }
  }

  function saveScheduleType(value) {
    try { localStorage.setItem(SCHEDULE_TYPE_KEY, value); } catch (e) { /* sin persistencia */ }
  }

  function getScheduleTime() {
    try {
      return localStorage.getItem(SCHEDULE_TIME_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function saveScheduleTime(value) {
    try { localStorage.setItem(SCHEDULE_TIME_KEY, value); } catch (e) { /* sin persistencia */ }
  }

  function getAppliedOfferCode() {
    try {
      return localStorage.getItem(DISCOUNT_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function saveAppliedOfferCode(code) {
    try { localStorage.setItem(DISCOUNT_KEY, code || ""); } catch (e) { /* sin persistencia */ }
  }

  // Estado en vivo (Firebase) de qué códigos están activados desde el admin.
  var lastOffersActive = {};
  var offersLoaded = false;

  // El estado de cada oferta vive en "soldOut/OFERTA_<código>" (true = activa):
  // es una ruta que las reglas de Firebase ya dejan leer a cualquier cliente.
  function offerStateKey(code) {
    return "OFERTA_" + String(code).replace(/[.#$\[\]\/]/g, "_");
  }

  function isOfferActive(code) {
    return !!(FRY_OFFERS && FRY_OFFERS[code]) && lastOffersActive[offerStateKey(code)] === true;
  }

  function refreshOffersFromFirebase() {
    if (!ensureFirebaseInitialized()) return;
    try {
      firebase.database().ref("soldOut").on("value", function (snapshot) {
        lastOffersActive = snapshot.val() || {};
        offersLoaded = true;
        renderCartPage();
      });
    } catch (e) { /* sin ofertas en vivo: ninguna se considera activa */ }
  }

  // Regalo (0) del código aplicado, si está activo y se cumplen las condiciones.
  function currentFreeItem(subtotal) {
    var code = getAppliedOfferCode();
    if (!code || !isOfferActive(code) || typeof FRY_computeFreeItem !== "function") return null;
    return FRY_computeFreeItem(code, subtotal);
  }

  // Descuento (en €) que aporta el código que el cliente tiene guardado,
  // solo si ese código sigue activo ahora mismo.
  function currentDiscountAmount(cart, subtotal) {
    var code = getAppliedOfferCode();
    if (!code || !isOfferActive(code)) return 0;
    return typeof FRY_computeOfferDiscount === "function" ? FRY_computeOfferDiscount(code, cart, subtotal) : 0;
  }

  // --- datos del cliente: nombre, dirección, notas, cómo nos conoció ---
  function getField(key) {
    try { return localStorage.getItem(key) || ""; } catch (e) { return ""; }
  }
  function saveField(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* sin persistencia */ }
  }

  // Recalcula si el botón de pedido debe estar activo (zona, nombre,
  // dirección, horario) sin tener que reconstruir toda la lista de
  // productos del carrito — se llama en cada pulsación de tecla.
  function refreshOrderButtonState() {
    renderCartPage();
  }

  function bindPersistedField(elementId, storageKey) {
    var el = document.getElementById(elementId);
    if (!el) return;
    if (!el.dataset.filled) {
      el.dataset.filled = "1";
      el.value = getField(storageKey);
    }
    if (!el.dataset.bound) {
      el.dataset.bound = "1";
      el.addEventListener("input", function () {
        saveField(storageKey, el.value);
        refreshOrderButtonState();
      });
    }
  }

  // --- novedades por email y datos guardados (casillas del carrito) ---
  function isEmailOk(e) {
    return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e) && !/\.(con|cmo|ocm|vom)$/i.test(e) && !/@(gmial|gmai|hotmial|hotmal|outlok|yaho)\./i.test(e);
  }
  function marketingChecked() { return getField(MKT_KEY) === "1"; }
  function marketingEmailValue() { return getField(MKT_EMAIL_KEY).trim(); }
  function marketingProblem() {
    if (!marketingChecked()) return "";
    var e = marketingEmailValue();
    if (!e) return "Has marcado recibir novedades: escribe tu email en el campo «Tu email» o desmarca la casilla.";
    if (!isEmailOk(e)) return "El email de «Tu email» no parece válido. Revísalo o desmarca la casilla de novedades.";
    return "";
  }

  // Con la cuenta iniciada: rellena los datos guardados (solo huecos vacíos) y el estado de las casillas.
  function applyProfileDefaults() {
    if (!authUser || !userProfile) return;
    var s = userProfile.saved;
    if (s) {
      [[NAME_KEY, s.name, "customerName"], [STREET_KEY, s.street, "streetAddress"], [FLOOR_KEY, s.floor, "floorDoor"],
       [ACCESS_NOTES_KEY, s.accessNotes, "accessNotes"], [POSTAL_KEY, s.postalCode, "postalCode"]].forEach(function (r) {
        if (r[1] && !getField(r[0])) {
          saveField(r[0], r[1]);
          var el = document.getElementById(r[2]);
          if (el) el.value = r[1];
        }
      });
      saveField(SAVE_KEY, "1");
    }
    var m = userProfile.marketing;
    if (m && m.optIn === true) {
      saveField(MKT_KEY, "1");
      if (m.email && !getField(MKT_EMAIL_KEY)) saveField(MKT_EMAIL_KEY, m.email);
    }
    if (!getField(MKT_EMAIL_KEY) && authUser.email) saveField(MKT_EMAIL_KEY, authUser.email);
  }

  // Al hacer el pedido con cuenta: guarda (o borra) los datos y el consentimiento de novedades en su perfil.
  function persistAccountPrefs() {
    if (!authUser || !ensureFirebaseInitialized()) return;
    try {
      var ts = firebase.database.ServerValue.TIMESTAMP;
      var up = {};
      var prev = userProfile && userProfile.marketing && userProfile.marketing.optIn === true;
      if (marketingChecked()) {
        up.marketing = { optIn: true, email: marketingEmailValue() || authUser.email || "", ts: ts, source: "carrito" };
      } else if (prev) {
        up.marketing = { optIn: false, email: userProfile.marketing.email || authUser.email || "", ts: ts, source: "carrito" };
      }
      if (getField(SAVE_KEY) === "1") {
        up.saved = { name: getField(NAME_KEY), street: getField(STREET_KEY), floor: getField(FLOOR_KEY),
                     postalCode: getField(POSTAL_KEY), accessNotes: getField(ACCESS_NOTES_KEY), ts: ts };
      } else if (userProfile && userProfile.saved) {
        up.saved = null;
      }
      if (Object.keys(up).length) firebase.database().ref("users/" + authUser.uid).update(up).catch(function () {});
    } catch (e) { /* el pedido sigue igualmente */ }
  }

  // --- repetir último pedido ---
  function saveLastOrder(cart) {
    try { localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(cart)); } catch (e) { /* sin persistencia */ }
  }
  function getLastOrder() {
    try {
      var raw = localStorage.getItem(LAST_ORDER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function repeatLastOrder() {
    var last = getLastOrder();
    if (!last || !last.length) return false;
    saveCart(last.map(function (i) { return { name: i.name, price: i.price, qty: i.qty }; }));
    renderCartPage();
    return true;
  }
  window.__fryRepeatLastOrder = repeatLastOrder;
  window.__fryHasLastOrder = function () { var l = getLastOrder(); return !!(l && l.length); };

  // --- horario de apertura ---
  var cachedHours = (typeof FRY_HOURS_DEFAULT !== "undefined") ? FRY_HOURS_DEFAULT : null;

  function refreshHoursFromFirebase() {
    if (!ensureFirebaseInitialized()) return;
    try {
      firebase.database().ref("hours").on("value", function (snapshot) {
        var val = snapshot.val();
        if (val) cachedHours = val;
        renderCartPage();
      });
    } catch (e) { /* usamos el horario por defecto */ }
  }

  function getEffectiveOrderDate() {
    var scheduleType = getScheduleType();
    if (scheduleType === "later" && getScheduleTime()) {
      var now = new Date();
      var parts = getScheduleTime().split(":");
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parseInt(parts[0], 10), parseInt(parts[1], 10));
      return d;
    }
    return new Date();
  }

  // Próxima apertura (texto tipo "hoy a las 20:00" / "mañana a las 13:00").
  function nextOpeningInfo() {
    if (!cachedHours || typeof fryShiftsOf !== "function") return null;
    var now = new Date();
    for (var i = 0; i < 8; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      var shifts = fryShiftsOf(cachedHours[FRY_DAY_ORDER[d.getDay()]]);
      for (var j = 0; j < shifts.length; j++) {
        var m = fryMinutesOf(shifts[j].open);
        var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60);
        if (t > now) {
          var day = i === 0 ? "hoy" : i === 1 ? "mañana" : "el " + FRY_DAY_LABELS[FRY_DAY_ORDER[d.getDay()]].toLowerCase();
          return day + " a las " + shifts[j].open;
        }
      }
    }
    return null;
  }

  function closedNowInfo() {
    if (getScheduleType() === "later") return null;
    if (!cachedHours || typeof fryIsWithinHours !== "function") return null;
    if (fryIsWithinHours(new Date(), cachedHours)) return null;
    return nextOpeningInfo();
  }

  function isCurrentlyOpenForOrder() {
    if (getScheduleType() !== "later") return true; // "lo antes posible": se permite siempre
    if (!cachedHours || typeof fryIsWithinHours !== "function") return true; // sin datos de horario: no bloqueamos
    return fryIsWithinHours(getEffectiveOrderDate(), cachedHours);
  }

  function updateBadge() {
    var count = cartCount();
    var badges = document.querySelectorAll("[data-cart-badge]");
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = String(count);
      badges[i].style.display = count > 0 ? "flex" : "none";
    }
  }

  function bindAddButtons() {
    var buttons = document.querySelectorAll("[data-add-to-cart]");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        if (btn.dataset.bound) return;
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () {
          addToCart(btn.dataset.name, btn.dataset.price);
          flashAdded(btn);
        });
      })(buttons[i]);
    }

    var variantButtons = document.querySelectorAll("[data-add-to-cart-variant]");
    for (var j = 0; j < variantButtons.length; j++) {
      (function (btn) {
        if (btn.dataset.bound) return;
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () {
          var card = btn.closest(".menu-card-variant") || btn.parentElement;
          var select = card ? card.querySelector("[data-variant-select]") : null;
          var name = select ? select.value : btn.dataset.name;
          addToCart(name, btn.dataset.price);
          flashAdded(btn);
        });
      })(variantButtons[j]);
    }
  }

  function flashAdded(btn) {
    var original = btn.textContent;
    btn.textContent = "✓ Añadido";
    btn.classList.add("is-added");
    setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("is-added");
    }, 900);
  }

  // ---------------------------------------------------------------
  // Control de cantidad tipo píldora ("+ Añadir" -> "− N +")
  // Se usa en cada producto de la carta y en la ventana emergente.
  // ---------------------------------------------------------------
  function qtyStepperHTML(qty) {
    return (
      '<div class="qty-stepper">' +
        '<button type="button" class="qty-stepper-btn" data-qty-dec aria-label="Quitar uno">−</button>' +
        '<span class="qty-stepper-num">' + qty + '</span>' +
        '<button type="button" class="qty-stepper-btn" data-qty-inc aria-label="Añadir uno">+</button>' +
      '</div>'
    );
  }

  function renderQtyControl(container) {
    var name = container.dataset.name;
    var priceStr = container.dataset.price;
    var cart = getCart();
    var item = cart.filter(function (i) { return i.name === name; })[0];
    var qty = item ? item.qty : 0;

    if (qty <= 0) {
      container.innerHTML = '<button type="button" class="menu-card-add" data-qty-add>+ Añadir</button>';
    } else {
      container.innerHTML = qtyStepperHTML(qty);
    }

    if (!container.dataset.bound) {
      container.dataset.bound = "1";
      container.addEventListener("click", function (e) {
        if (e.target.closest("[data-qty-add]") || e.target.closest("[data-qty-inc]")) {
          addToCart(name, priceStr);
        } else if (e.target.closest("[data-qty-dec]")) {
          updateQty(name, -1);
        }
      });
    }
  }

  // Variante con selector de sabor (Refrescos): la cantidad depende de
  // cuál esté elegido en el desplegable en cada momento.
  function renderVariantQtyControl(wrapper) {
    var select = wrapper.querySelector("[data-variant-select]");
    var container = wrapper.querySelector("[data-qty-control-variant]");
    if (!select || !container) return;

    function currentPriceStr() {
      var opt = select.options[select.selectedIndex];
      return (opt && opt.dataset.price) ? opt.dataset.price : container.dataset.price;
    }

    var cart = getCart();
    var item = cart.filter(function (i) { return i.name === select.value; })[0];
    var qty = item ? item.qty : 0;

    if (qty <= 0) {
      container.innerHTML = '<button type="button" class="menu-card-add" data-qty-add>+ Añadir</button>';
    } else {
      container.innerHTML = qtyStepperHTML(qty);
    }

    if (!container.dataset.bound) {
      container.dataset.bound = "1";
      container.addEventListener("click", function (e) {
        if (e.target.closest("[data-qty-add]") || e.target.closest("[data-qty-inc]")) {
          addToCart(select.value, currentPriceStr());
        } else if (e.target.closest("[data-qty-dec]")) {
          updateQty(select.value, -1);
        }
      });
    }
    if (!select.dataset.qtyBound) {
      select.dataset.qtyBound = "1";
      select.addEventListener("change", function () { renderVariantQtyControl(wrapper); });
    }
  }

  // Control de cantidad con selector de bebida integrado (Fiesta Mixta).
  function renderSauceVariantQtyControl(wrapper) {
    var drinkSelect = wrapper.querySelector("[data-drink-flavor-select]");
    var container = wrapper.querySelector("[data-qty-control-sauce]");
    if (!container) return;

    var baseName = container.dataset.baseName;
    var basePrice = parseFloat(container.dataset.basePrice);
    if (/^Fiesta Mixta/.test(baseName) && window.FRY_BF) basePrice = window.FRY_BF.fiesta();

    function current() {
      var namePart = baseName;
      if (drinkSelect) {
        namePart += " (bebida: " + drinkSelect.value + ")";
      }
      return { name: namePart, price: basePrice };
    }

    function render() {
      var c = current();
      var cart = getCart();
      var item = cart.filter(function (i) { return i.name === c.name; })[0];
      var qty = item ? item.qty : 0;
      if (qty <= 0) {
        container.innerHTML = '<button type="button" class="menu-card-add" data-qty-add>+ Añadir</button>';
      } else {
        container.innerHTML = qtyStepperHTML(qty);
      }
    }

    render();

    if (!container.dataset.bound) {
      container.dataset.bound = "1";
      container.addEventListener("click", function (e) {
        var c = current();
        var priceStr = formatPrice(c.price);
        if (e.target.closest("[data-qty-add]") || e.target.closest("[data-qty-inc]")) {
          addToCart(c.name, priceStr);
        } else if (e.target.closest("[data-qty-dec]")) {
          updateQty(c.name, -1);
        }
      });
    }
    if (drinkSelect && !drinkSelect.dataset.bound) {
      drinkSelect.dataset.bound = "1";
      drinkSelect.addEventListener("change", render);
    }
  }

  function initQtyControls() {
    var containers = document.querySelectorAll("[data-qty-control]");
    for (var i = 0; i < containers.length; i++) renderQtyControl(containers[i]);

    var variantWrappers = document.querySelectorAll(".menu-card-variant");
    for (var j = 0; j < variantWrappers.length; j++) renderVariantQtyControl(variantWrappers[j]);

    var sauceWrappers = document.querySelectorAll(".menu-card-sauce-variant");
    for (var k = 0; k < sauceWrappers.length; k++) renderSauceVariantQtyControl(sauceWrappers[k]);
  }

  function refreshAllQtyControls() {
    var containers = document.querySelectorAll("[data-qty-control]");
    for (var i = 0; i < containers.length; i++) renderQtyControl(containers[i]);

    var variantWrappers = document.querySelectorAll(".menu-card-variant");
    for (var j = 0; j < variantWrappers.length; j++) renderVariantQtyControl(variantWrappers[j]);

    var sauceWrappers = document.querySelectorAll(".menu-card-sauce-variant");
    for (var k = 0; k < sauceWrappers.length; k++) renderSauceVariantQtyControl(sauceWrappers[k]);
  }

  function buildWhatsAppMessage(orderCode) {
    var cart = getCart();
    if (!cart.length) return "Hola! Quisiera hacer un pedido en FRY.";
    var shipping = parseShippingValue(getShippingValue());
    var subtotal = cartTotal();
    var appliedCode = getAppliedOfferCode();
    var discountAmount = currentDiscountAmount(cart, subtotal);
    var rewardDiscount = currentRewardDiscount(subtotal - discountAmount);
    var rewardNow = activeReward();
    var subtotalConDescuento = subtotal - discountAmount - rewardDiscount;

    var lines = ["Hola! Quisiera hacer este pedido:", ""];
    if (orderCode) {
      lines.push("Pedido #" + orderCode);
      lines.push("");
    }

    var name = getField(NAME_KEY);
    var street = getField(STREET_KEY);
    var floor = getField(FLOOR_KEY);
    var accessNotes = getField(ACCESS_NOTES_KEY);
    var orderNotes = document.getElementById("orderNotes") ? document.getElementById("orderNotes").value.trim() : "";
    var howFound = getField(HOW_FOUND_KEY);

    if (name) lines.push("Nombre: " + name);
    var pickup = getDeliveryMode() === "pickup";
    if (pickup) street = "";
    if (pickup) accessNotes = "";
    if (street) {
      var addressLine = "Dirección: " + street;
      if (floor) addressLine += ", " + floor;
      if (postalInfo()) addressLine += " (CP " + postalInfo().cp + ")";
      lines.push(addressLine);
    }
    if (accessNotes) lines.push("Notas de acceso: " + accessNotes);
    if (name || street || accessNotes) lines.push("");

    cart.forEach(function (i) {
      lines.push("- " + i.qty + "x " + i.name + " (" + formatPrice(i.price) + ") = " + formatPrice(i.price * i.qty));
    });
    var freeItem = currentFreeItem(subtotal);
    if (freeItem) lines.push("- 1x " + freeItem.name + " (0,00) = 0,00");
    var rewardFree = currentRewardFreeItem();
    if (rewardFree) lines.push("- 1x " + rewardFree.name + " (0,00) = 0,00");
    lines.push("");

    if (orderNotes) {
      lines.push("Notas del pedido: " + orderNotes);
      lines.push("");
    }

    var scheduleType = getScheduleType();
    if (scheduleType === "later" && getScheduleTime()) {
      lines.push("Hora del pedido: programado para las " + getScheduleTime());
    } else {
      var nextOpen = closedNowInfo();
      lines.push(nextOpen ? "Hora del pedido: lo antes posible (ahora cerrado; entrega " + nextOpen + " como pronto)" : "Hora del pedido: lo antes posible");
    }
    lines.push("Método de pago: " + getPaymentMethod());
    if (pickup) lines.push("Recogida: el cliente pasa a recogerlo al local");
    else lines.push("Zona de entrega: " + shipping.zone);
    if (shipping.zone !== "") {
      lines.push("Tiempo estimado: " + timeEstimateFor(shipping));
    }
    if (howFound) lines.push("Nos conoció por: " + howFound);
    lines.push("");

    lines.push("Subtotal: " + formatPrice(subtotal));
    if (discountAmount > 0) {
      lines.push("Descuento (" + appliedCode + "): -" + formatPrice(discountAmount));
    }
    if (rewardNow) {
      lines.push("Canje de puntos: " + rewardNow.def.label + " (" + FRY_formatPoints(rewardNow.def.points) + " pts)" + (rewardDiscount > 0 ? ": -" + formatPrice(rewardDiscount) : ""));
    }
    if (authUser && userProfile) {
      lines.push("Cliente con cuenta: " + (userProfile.name || "") + " (" + authUser.email + ")");
    }

    if (pickup) {
      lines.push("Envío: sin coste (recogida en local)");
      lines.push("");
      lines.push("Total: " + formatPrice(subtotalConDescuento));
    } else if (shipping.cost === null) {
      lines.push("Envío: a consultar con el local (fuera del radio habitual)" + (shipping.waived > 0 ? ". Con tu canje se cubren hasta " + formatPrice(shipping.waived) + " del envío" : ""));
      lines.push("");
      lines.push("Total (sin envío): " + formatPrice(subtotalConDescuento));
    } else {
      lines.push("Envío: " + (shipping.waived > 0 ? "GRATIS por canje de puntos (se cubren " + formatPrice(shipping.waived) + ")" + (shipping.cost > 0 ? ", pagas la diferencia: " + formatPrice(shipping.cost) : "") : formatPrice(shipping.cost)));
      lines.push("");
      lines.push("Total: " + formatPrice(subtotalConDescuento + shipping.cost));
    }
    return lines.join("\n");
  }

  // ---------------------------------------------------------------
  // Guardar el pedido en Firebase antes de abrir WhatsApp, para
  // poder comprobar después que el precio que llega por WhatsApp
  // no se ha tocado (el cliente puede editar el texto antes de
  // enviarlo — esto da un código de referencia con el precio real).
  // ---------------------------------------------------------------
  function buildOrderData() {
    var cart = getCart();
    var shipping = parseShippingValue(getShippingValue());
    var subtotal = cartTotal();
    var discountAmount = currentDiscountAmount(cart, subtotal);
    var rewardDiscount = currentRewardDiscount(subtotal - discountAmount);
    var rewardNow = activeReward();
    var payable = subtotal - discountAmount - rewardDiscount;
    var total = shipping.cost === null ? null : (payable + shipping.cost);

    var data = {
      customerName: getField(NAME_KEY),
      deliveryMode: getDeliveryMode(),
      street: getDeliveryMode() === "pickup" ? "" : getField(STREET_KEY),
      floor: getDeliveryMode() === "pickup" ? "" : getField(FLOOR_KEY),
      postalCode: getDeliveryMode() === "pickup" || !postalInfo() ? "" : postalInfo().cp,
      accessNotes: getDeliveryMode() === "pickup" ? "" : getField(ACCESS_NOTES_KEY),
      orderNotes: document.getElementById("orderNotes") ? document.getElementById("orderNotes").value.trim() : "",
      howFound: getField(HOW_FOUND_KEY),
      items: cart.map(function (i) { return { name: i.name, qty: i.qty, price: i.price }; }).concat(
        currentFreeItem(subtotal) ? [{ name: currentFreeItem(subtotal).name, qty: 1, price: 0 }] : []
      ).concat(
        currentRewardFreeItem() ? [{ name: currentRewardFreeItem().name, qty: 1, price: 0 }] : []
      ),
      subtotal: round2(subtotal),
      offerCode: getAppliedOfferCode(),
      discountAmount: round2(discountAmount),
      shippingZone: shipping.zone + (shipping.waived > 0 ? " (envío gratis)" : ""),
      shippingCost: shipping.cost === null ? null : round2(shipping.cost),
      shippingWaived: round2(shipping.waived || 0),
      total: total === null ? null : round2(total),
      paymentMethod: getPaymentMethod(),
      scheduleType: getScheduleType(),
      scheduleTime: getScheduleTime(),
      timestamp: (typeof firebase !== "undefined" && firebase.database && firebase.database.ServerValue)
        ? firebase.database.ServerValue.TIMESTAMP
        : Date.now()
    };
    if (marketingChecked() && isEmailOk(marketingEmailValue())) {
      data.marketingOptIn = true;
      data.marketingEmail = marketingEmailValue();
    }
    if (authUser) {
      data.uid = authUser.uid;
      data.customerEmail = authUser.email || "";
      data.pointsBase = Math.max(0, round2(payable));
      if (rewardNow) {
        data.rewardId = rewardNow.id;
        data.rewardLabel = rewardNow.def.label;
        data.rewardPoints = rewardNow.def.points;
        data.rewardDiscount = round2(rewardDiscount);
      }
    }
    return data;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function ensureFirebaseInitialized() {
    if (typeof firebase === "undefined" || typeof FRY_FIREBASE_CONFIG === "undefined") return false;
    if (!firebase.apps.length) {
      try {
        firebase.initializeApp(FRY_FIREBASE_CONFIG);
      } catch (e) {
        return false;
      }
    }
    return true;
  }

  function saveOrderAndProceed(callback) {
    persistAccountPrefs();
    var finished = false;
    function done(code) {
      if (finished) return;
      finished = true;
      callback(code);
    }

    // Si Firebase no está disponible (sin conexión, bloqueado, etc.)
    // no bloqueamos al cliente: seguimos sin código de verificación.
    if (!ensureFirebaseInitialized()) {
      done(null);
      return;
    }

    // Nunca esperamos más de 3s a Firebase — el pedido tiene que poder
    // enviarse igualmente aunque la base de datos vaya lenta.
    var timeout = setTimeout(function () { done(null); }, 3000);

    try {
      var ref = firebase.database().ref("orders").push();
      ref.set(buildOrderData()).then(function () {
        clearTimeout(timeout);
        var code = ref.key.slice(-6).toUpperCase();
        done(code);
      }).catch(function () {
        clearTimeout(timeout);
        done(null);
      });
    } catch (e) {
      clearTimeout(timeout);
      done(null);
    }
  }

  function renderCartPage() {
    var container = document.querySelector("[data-cart-items]");
    if (!container) return; // no estamos en carrito.html, nada que pintar

    var totalEl = document.querySelector("[data-cart-total]");
    var subtotalEl = document.querySelector("[data-cart-subtotal]");
    var discountRowEl = document.querySelector("[data-discount-row]");
    var discountAmountEl = document.querySelector("[data-cart-discount]");
    var discountLabelEl = document.querySelector("[data-discount-label]");
    var shippingCostEl = document.querySelector("[data-cart-shipping-cost]");
    var shippingHintEl = document.querySelector("[data-shipping-hint]");
    var postalInput = document.getElementById("postalCode");
    var postalStatusEl = document.querySelector("[data-postal-status]");
    var timeEstimateEl = document.querySelector("[data-time-estimate]");
    var paymentSelect = document.querySelector("[data-payment-select]");
    var discountInput = document.querySelector("[data-discount-input]");
    var discountBtn = document.querySelector("[data-discount-apply]");
    var discountMsgEl = document.querySelector("[data-discount-msg]");
    var scheduleRadios = document.querySelectorAll("[data-schedule-radio]");
    var scheduleTimeInput = document.querySelector("[data-schedule-time]");
    var emptyEl = document.querySelector("[data-cart-empty]");
    var summaryEl = document.querySelector("[data-cart-summary]");
    var orderBtn = document.querySelector("[data-cart-order-btn]");
    var cart = getCart();

    if (!cart.length) {
      container.innerHTML = "";
      if (emptyEl) emptyEl.style.display = "block";
      if (summaryEl) summaryEl.style.display = "none";
      return;
    }

    if (emptyEl) emptyEl.style.display = "none";
    if (summaryEl) summaryEl.style.display = "block";

    container.innerHTML = cart.map(function (i) {
      var safeName = escHTML(i.name);
      var attrName = safeName.replace(/"/g, "&quot;");
      return (
        '<div class="cart-row">' +
          '<div class="cart-row-main">' +
            '<span class="cart-row-name">' + safeName + "</span>" +
            '<span class="cart-row-unit">' + formatPrice(i.price) + " / ud</span>" +
          "</div>" +
          '<div class="cart-row-qty">' +
            '<button type="button" data-qty-minus="' + attrName + '" aria-label="Quitar uno">−</button>' +
            '<span class="cart-row-qty-num">' + i.qty + "</span>" +
            '<button type="button" data-qty-plus="' + attrName + '" aria-label="Añadir uno">+</button>' +
          "</div>" +
          '<div class="cart-row-subtotal">' + formatPrice(i.price * i.qty) + "</div>" +
          '<button type="button" class="cart-row-remove" data-remove="' + attrName + '" aria-label="Eliminar del carrito">×</button>' +
        "</div>"
      );
    }).join("");

    var rewardFreeNow = currentRewardFreeItem();
    if (rewardFreeNow) {
      container.insertAdjacentHTML("beforeend",
        '<div class="cart-row">' +
          '<div class="cart-row-main">' +
            '<span class="cart-row-name">' + escHTML(rewardFreeNow.name) + "</span>" +
            '<span class="cart-row-unit">Canje de puntos</span>' +
          "</div>" +
          '<div class="cart-row-qty"><span class="cart-row-qty-num">1</span></div>' +
          '<div class="cart-row-subtotal">' + formatPrice(0) + "</div>" +
        "</div>");
    }

    var freeNow = currentFreeItem(cartTotal());
    if (freeNow) {
      container.insertAdjacentHTML("beforeend",
        '<div class="cart-row">' +
          '<div class="cart-row-main">' +
            '<span class="cart-row-name">' + escHTML(freeNow.name) + "</span>" +
            '<span class="cart-row-unit">Regalo con tu código</span>' +
          "</div>" +
          '<div class="cart-row-qty"><span class="cart-row-qty-num">1</span></div>' +
          '<div class="cart-row-subtotal">' + formatPrice(0) + "</div>" +
        "</div>");
    }

    var minusBtns = container.querySelectorAll("[data-qty-minus]");
    for (var m = 0; m < minusBtns.length; m++) {
      minusBtns[m].addEventListener("click", function () { updateQty(this.dataset.qtyMinus, -1); });
    }
    var plusBtns = container.querySelectorAll("[data-qty-plus]");
    for (var p = 0; p < plusBtns.length; p++) {
      plusBtns[p].addEventListener("click", function () { updateQty(this.dataset.qtyPlus, 1); });
    }
    var removeBtns = container.querySelectorAll("[data-remove]");
    for (var r = 0; r < removeBtns.length; r++) {
      removeBtns[r].addEventListener("click", function () { removeFromCart(this.dataset.remove); });
    }

    // --- zona de entrega ---
    if (postalInput && !postalInput.dataset.sanitize) {
      postalInput.dataset.sanitize = "1";
      // solo cifras y máximo 5, antes de guardar y recalcular
      postalInput.addEventListener("input", function () {
        var clean = postalInput.value.replace(/\D/g, "").slice(0, 5);
        if (clean !== postalInput.value) postalInput.value = clean;
      });
    }
    bindPersistedField("postalCode", POSTAL_KEY);

    // --- nombre, dirección y notas del cliente (se guardan para la próxima visita) ---
    bindPersistedField("customerName", NAME_KEY);
    bindPersistedField("streetAddress", STREET_KEY);
    bindPersistedField("floorDoor", FLOOR_KEY);
    bindPersistedField("accessNotes", ACCESS_NOTES_KEY);

    // --- casillas: novedades por email y guardar mis datos ---
    var mktBox = document.getElementById("marketingOptIn");
    var mktEmail = document.getElementById("marketingEmail");
    var mktWrap = document.querySelector("[data-marketing-email]");
    if (mktBox) {
      if (!mktBox.dataset.bound) {
        mktBox.dataset.bound = "1";
        mktBox.addEventListener("change", function () {
          saveField(MKT_KEY, this.checked ? "1" : "0");
          renderCartPage();
          if (this.checked) { var me = document.getElementById("marketingEmail"); if (me && !me.value) me.focus(); }
        });
      }
      mktBox.checked = marketingChecked();
      if (mktWrap) mktWrap.hidden = !mktBox.checked;
    }
    if (mktEmail) {
      if (!mktEmail.dataset.bound) {
        mktEmail.dataset.bound = "1";
        mktEmail.addEventListener("input", function () {
          saveField(MKT_EMAIL_KEY, mktEmail.value);
          refreshOrderButtonState();
        });
      }
      if (document.activeElement !== mktEmail) mktEmail.value = getField(MKT_EMAIL_KEY);
    }
    var saveBox = document.getElementById("saveDataOptIn");
    var saveNote = document.querySelector("[data-save-note]");
    if (saveBox) {
      if (!saveBox.dataset.bound) {
        saveBox.dataset.bound = "1";
        saveBox.addEventListener("change", function () { saveField(SAVE_KEY, this.checked ? "1" : "0"); });
      }
      saveBox.disabled = !authUser;
      saveBox.checked = !!authUser && getField(SAVE_KEY) === "1";
      if (saveNote) saveNote.innerHTML = authUser
        ? "Se guardan en tu cuenta y se rellenarán solos cuando entres con ella."
        : '<a href="cuenta.html">Inicia sesión</a> para guardar tus datos y que se rellenen solos la próxima vez.';
    }

    var howFoundSelect = document.getElementById("howFound");
    if (howFoundSelect) {
      if (!howFoundSelect.dataset.optionsBuilt) {
        howFoundSelect.dataset.optionsBuilt = "1";
        HOW_FOUND_OPTIONS.forEach(function (opt) {
          var o = document.createElement("option");
          o.value = opt; o.textContent = opt;
          howFoundSelect.appendChild(o);
        });
      }
      howFoundSelect.value = getField(HOW_FOUND_KEY);
      if (!howFoundSelect.dataset.bound) {
        howFoundSelect.dataset.bound = "1";
        howFoundSelect.addEventListener("change", function () {
          saveField(HOW_FOUND_KEY, this.value);
        });
      }
    }

    // --- tiempo estimado (depende de la zona) ---
    var shipping = parseShippingValue(getShippingValue());
    if (timeEstimateEl) {
      if (shipping.zone === "") {
        timeEstimateEl.textContent = "Escribe tu código postal para verlo";
      } else {
        timeEstimateEl.textContent = timeEstimateFor(shipping);
      }
    }

    // --- horario del pedido ---
    var savedScheduleType = getScheduleType();
    for (var s = 0; s < scheduleRadios.length; s++) {
      scheduleRadios[s].checked = scheduleRadios[s].value === savedScheduleType;
      if (!scheduleRadios[s].dataset.bound) {
        scheduleRadios[s].dataset.bound = "1";
        scheduleRadios[s].addEventListener("change", function () {
          saveScheduleType(this.value);
          if (scheduleTimeInput) scheduleTimeInput.style.display = this.value === "later" ? "block" : "none";
        });
      }
    }
    if (scheduleTimeInput) {
      scheduleTimeInput.style.display = savedScheduleType === "later" ? "block" : "none";
      scheduleTimeInput.value = getScheduleTime();
      if (!scheduleTimeInput.dataset.bound) {
        scheduleTimeInput.dataset.bound = "1";
        scheduleTimeInput.addEventListener("change", function () {
          saveScheduleTime(this.value);
        });
      }
    }

    // --- método de pago ---
    if (paymentSelect) {
      paymentSelect.value = getPaymentMethod();
      if (!paymentSelect.dataset.bound) {
        paymentSelect.dataset.bound = "1";
        paymentSelect.addEventListener("change", function () {
          savePaymentMethod(this.value);
        });
      }
    }

    // --- código de descuento ---
    var appliedCode = getAppliedOfferCode();
    if (appliedCode && discountInput && !discountInput.value) {
      discountInput.value = appliedCode;
    }
    if (discountBtn && !discountBtn.dataset.bound) {
      discountBtn.dataset.bound = "1";
      discountBtn.addEventListener("click", function () {
        var entered = (discountInput.value || "").trim().toUpperCase();
        var offer = window.FRY_OFFERS ? window.FRY_OFFERS[entered] : null;

        if (!offer) {
          saveAppliedOfferCode("");
          if (discountMsgEl) {
            discountMsgEl.textContent = "Código no válido.";
            discountMsgEl.className = "cart-discount-msg is-error";
          }
        } else if (isOfferActive(entered) && !FRY_offerValidToday(entered)) {
          saveAppliedOfferCode("");
          if (discountMsgEl) {
            discountMsgEl.textContent = "Este código solo es válido miércoles y jueves.";
            discountMsgEl.className = "cart-discount-msg is-error";
          }
        } else if (!isOfferActive(entered)) {
          saveAppliedOfferCode("");
          if (discountMsgEl) {
            discountMsgEl.textContent = "Esta oferta ya ha caducado.";
            discountMsgEl.className = "cart-discount-msg is-error";
          }
        } else {
          saveAppliedOfferCode(entered);
          if (discountMsgEl) {
            discountMsgEl.textContent = "¡Código aplicado! " + offer.label + "." +
              (offer.scope === "freeitem" && !(cartTotal() > offer.minSubtotal) ? " Se añadirá cuando tu pedido supere los " + offer.minSubtotal + "." : "");
            discountMsgEl.className = "cart-discount-msg is-ok";
          }
        }
        renderCartPage();
      });
    }

    // --- subtotal, descuento, envío y total ---
    var subtotal = cartTotal();
    var discountAmount = currentDiscountAmount(getCart(), subtotal);
    var rewardDiscountNow = currentRewardDiscount(subtotal - discountAmount);
    var subtotalConDescuento = subtotal - discountAmount - rewardDiscountNow;
    var rewardRowEl = document.querySelector("[data-reward-row]");
    var rewardAmountEl = document.querySelector("[data-cart-reward]");
    if (rewardRowEl) rewardRowEl.style.display = rewardDiscountNow > 0 ? "flex" : "none";
    if (rewardAmountEl) rewardAmountEl.textContent = "-" + formatPrice(rewardDiscountNow);
    renderPointsBox();
    var earnRowEl = document.querySelector("[data-points-earn-row]");
    var earnEl = document.querySelector("[data-cart-points-earn]");
    if (earnRowEl && earnEl) {
      if (authReady && authUser) {
        earnRowEl.style.display = "flex";
        earnEl.textContent = "+" + FRY_formatPoints(pointsForCurrentOrder());
      } else {
        earnRowEl.style.display = "none";
      }
    }

    // Si el cliente ya tenía un código guardado y el admin lo ha
    // desactivado mientras tanto, avisamos en cuanto se vuelve a renderizar
    // (no hace falta que vuelva a pulsar "Aplicar").
    if (appliedCode && offersLoaded && discountMsgEl) {
      if (!isOfferActive(appliedCode)) {
        discountMsgEl.textContent = "Esta oferta ya ha caducado.";
        discountMsgEl.className = "cart-discount-msg is-error";
      } else if (discountMsgEl.textContent === "Esta oferta ya ha caducado.") {
        discountMsgEl.textContent = "";
      }
    }

    if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);
    if (discountRowEl) discountRowEl.style.display = discountAmount > 0 ? "flex" : "none";
    if (discountAmountEl) discountAmountEl.textContent = "-" + formatPrice(discountAmount);
    if (discountLabelEl) discountLabelEl.textContent = "Descuento" + (appliedCode ? " (" + appliedCode + ")" : "");

    var modeRadios = document.querySelectorAll("[data-mode-radio]");
    var mode = getDeliveryMode();
    for (var mr = 0; mr < modeRadios.length; mr++) {
      modeRadios[mr].checked = modeRadios[mr].value === mode;
      if (!modeRadios[mr].dataset.bound) {
        modeRadios[mr].dataset.bound = "1";
        modeRadios[mr].addEventListener("change", function () {
          if (this.checked) { saveDeliveryMode(this.value); renderCartPage(); }
        });
        modeRadios[mr].addEventListener("click", function () {
          if (getDeliveryMode() !== this.value) { saveDeliveryMode(this.value); renderCartPage(); }
        });
      }
    }
    var deliveryOnlyEls = document.querySelectorAll("[data-delivery-only]");
    for (var de = 0; de < deliveryOnlyEls.length; de++) {
      deliveryOnlyEls[de].style.display = mode === "pickup" ? "none" : "";
    }

    var blockReason = getOrderBlockReason(shipping);

    if (postalStatusEl) {
      var postalErr = postalProblem();
      var rawPostal = getField(POSTAL_KEY).replace(/\s/g, "");
      postalStatusEl.className = "cart-postal-status";
      if (rawPostal === "" || (postalErr && rawPostal.length < 5 && /^\d+$/.test(rawPostal))) {
        postalStatusEl.textContent = "";
      } else if (postalErr) {
        postalStatusEl.textContent = postalErr;
        postalStatusEl.classList.add("is-error");
      } else if (shipping.cost === null) {
        postalStatusEl.textContent = "Ese código postal está fuera de nuestro reparto habitual: te confirmamos el envío por WhatsApp.";
      } else {
        postalStatusEl.innerHTML = "Entrega en <strong>" + escHTML(shipping.zone) + "</strong> · Envío: <strong>" + formatPrice(shipping.cost) + "</strong>";
        postalStatusEl.classList.add("is-ok");
      }
    }

    if (mode === "pickup") {
      if (shippingCostEl) shippingCostEl.textContent = "Recogida (0,00)";
      if (shippingHintEl) shippingHintEl.style.display = "none";
    } else if (shipping.zone === "") {
      if (shippingCostEl) shippingCostEl.textContent = "—";
      if (shippingHintEl) shippingHintEl.style.display = "none";
    } else if (shipping.cost === null) {
      if (shippingCostEl) shippingCostEl.textContent = "A consultar";
      if (shippingHintEl) shippingHintEl.style.display = "block";
    } else {
      if (shippingCostEl) shippingCostEl.textContent = shipping.waived > 0 ? (shipping.cost > 0 ? formatPrice(shipping.cost) + " (canje: −" + formatPrice(shipping.waived) + ")" : "Gratis (canje de puntos)") : formatPrice(shipping.cost);
      if (shippingHintEl) shippingHintEl.style.display = "none";
    }

    if (blockReason === "zone") {
      if (totalEl) totalEl.textContent = "";
    } else if (shipping.cost === null) {
      if (totalEl) totalEl.textContent = formatPrice(subtotalConDescuento) + " + envío";
    } else {
      if (totalEl) totalEl.textContent = formatPrice(subtotalConDescuento + shipping.cost);
    }

    if (orderBtn) {
      if (blockReason) disableOrderBtn(orderBtn);
      else enableOrderBtn(orderBtn);
    }

    var blockMsgEl = document.querySelector("[data-order-block-msg]");
    if (blockMsgEl) {
      if (blockReason === "zone") {
        blockMsgEl.textContent = postalProblem();
        blockMsgEl.style.display = "block";
      } else if (blockReason === "contact") {
        var noName = !getField(NAME_KEY).trim();
        var noStreet = getDeliveryMode() !== "pickup" && !getField(STREET_KEY).trim();
        blockMsgEl.textContent = (noName && noStreet) ? "Faltan tu nombre y tu calle y número: rellénalos en «Tus datos» para poder enviarte el pedido."
          : noName ? "Falta tu nombre: escríbelo en «Tus datos»."
          : "Falta tu calle y número: escríbelos en «Tus datos» para poder enviarte el pedido.";
        blockMsgEl.style.display = "block";
      } else if (blockReason === "marketing") {
        blockMsgEl.textContent = marketingProblem();
        blockMsgEl.style.display = "block";
      } else if (blockReason === "paused") {
        blockMsgEl.textContent = "Pedidos cerrados por Navidad: volvemos el 26 a las 13:00. ¡Felices fiestas! Gracias por estar ahí.";
        blockMsgEl.style.display = "block";
      } else if (blockReason === "hours") {
        var hoursText = (typeof fryTodayHoursText === "function" && cachedHours) ? fryTodayHoursText(new Date(), cachedHours) : "";
        blockMsgEl.textContent = "Ahora mismo estamos cerrados. " + hoursText + " — puedes programar tu pedido para más tarde.";
        blockMsgEl.style.display = "block";
      } else if (closedNowInfo()) {
        blockMsgEl.textContent = "Ahora mismo estamos cerrados. Puedes hacer tu pedido igualmente, pero lo más pronto que se entregaría es " + closedNowInfo() + ", a la hora de apertura.";
        blockMsgEl.style.display = "block";
      } else {
        blockMsgEl.style.display = "none";
      }
    }

    if (orderBtn && shipping.zone !== "") {
      // Guardamos un href "de reserva" sin código, por si algo falla en
      // el proceso de guardado — el pedido nunca debe quedarse bloqueado.
      var fallbackMsg = buildWhatsAppMessage(null);
      if (!isPausedToday()) orderBtn.setAttribute("href", "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(fallbackMsg));

      if (!orderBtn.dataset.clickBound) {
        orderBtn.dataset.clickBound = "1";
        orderBtn.addEventListener("click", function (e) {
          if (orderBtn.classList.contains("is-disabled")) return; // el guardia de zona ya lo gestiona
          e.preventDefault();
          // segunda comprobación justo antes de enviar: el envío sale del CP, nunca de un dato guardado
          var recheck = getOrderBlockReason(parseShippingValue(getShippingValue()));
          if (recheck) { renderCartPage(); var bm = document.querySelector("[data-order-block-msg]"); if (bm) bm.scrollIntoView({ behavior: "smooth", block: "center" }); return; }

          // Abrimos la pestaña YA, de forma síncrona con el clic — así el
          // navegador nunca la bloquea. OJO: sin "noopener" aquí, porque
          // necesitamos quedarnos con la referencia para poder redirigirla
          // en cuanto tengamos la URL final (con "noopener" el navegador
          // no nos deja guardar esa referencia).
          var newTab = window.open("", "_blank");

          orderBtn.classList.add("is-sending");
          var originalText = orderBtn.textContent;
          orderBtn.textContent = "Preparando pedido…";

          saveOrderAndProceed(function (code) {
            var msg = buildWhatsAppMessage(code);
            var url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(msg);
            saveLastOrder(getCart());
            orderBtn.classList.remove("is-sending");
            orderBtn.textContent = originalText;
            if (newTab && !newTab.closed) {
              newTab.location.href = url;
            } else {
              // el navegador bloqueó incluso la pestaña en blanco: probamos
              // igualmente, por si el usuario tiene que darle a "permitir".
              window.open(url, "_blank", "noopener");
            }
          });
        });
      }
    }
  }

  function getOrderBlockReason(shipping) {
    if (isPausedToday()) return "paused";
    if (shipping.zone === "") return "zone";
    var name = getField(NAME_KEY);
    var street = getField(STREET_KEY);
    if (getDeliveryMode() === "delivery" && postalProblem()) return "zone";
    if (!name.trim()) return "contact";
    if (getDeliveryMode() === "delivery" && !street.trim()) return "contact";
    if (marketingProblem()) return "marketing";
    if (!isCurrentlyOpenForOrder()) return "hours";
    return null;
  }

  function disableOrderBtn(btn) {
    btn.classList.add("is-disabled");
    btn.setAttribute("aria-disabled", "true");
    btn.removeAttribute("href");
    if (!btn.dataset.guardBound) {
      btn.dataset.guardBound = "1";
      btn.addEventListener("click", function (e) {
        if (btn.classList.contains("is-disabled")) {
          e.preventDefault();
          var shipping = parseShippingValue(getShippingValue());
          var reason = getOrderBlockReason(shipping);
          var target = null;
          if (reason === "zone") {
            target = document.getElementById("postalCode");
            if (target) target.classList.add("is-required");
          } else if (reason === "contact") {
            var name = getField(NAME_KEY);
            target = document.getElementById(!name.trim() ? "customerName" : "streetAddress");
          } else if (reason === "marketing") {
            target = document.getElementById("marketingEmail");
          }
          if (target) {
            target.focus();
            target.scrollIntoView({ behavior: "smooth", block: "center" });
          } else {
            var msgEl = document.querySelector("[data-order-block-msg]");
            if (msgEl) msgEl.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }
      });
    }
  }

  function enableOrderBtn(btn) {
    btn.classList.remove("is-disabled");
    btn.removeAttribute("aria-disabled");
    var select = document.getElementById("postalCode");
    if (select) select.classList.remove("is-required");
  }

  // --- pausa de pedidos por falta de producto ---
  // Cierra los pedidos SOLO el día indicado (fecha local, AAAA-MM-DD);
  // al día siguiente se desactiva sola. Para quitarla antes, vaciar la constante.
  // Navidad 2026: sin pedidos desde el 24/12 a las 00:00 hasta el 26/12 a las 13:00 (hora local).
  // Pasada esa hora se desactiva sola.
  var FRY_PAUSE_FROM = new Date(2026, 11, 24, 0, 0, 0);
  var FRY_PAUSE_UNTIL = new Date(2026, 11, 26, 13, 0, 0);
  function isPausedToday() {
    var now = new Date();
    return now >= FRY_PAUSE_FROM && now < FRY_PAUSE_UNTIL;
  }
  function showPauseBanner() {
    if (!isPausedToday()) return;
    // barra visible arriba en todas las páginas (sustituye a la barra de promo mientras dura la pausa)
    var bar = document.createElement("div");
    bar.className = "promo-bar pause-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML = '<span class="promo-bar-tag">Navidad</span> Pedidos cerrados hasta el 26 a las 13:00. <strong>¡Felices fiestas!</strong>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add("has-promo-bar");
    var live = document.querySelector(".hero-meta .live-dot");
    if (live && live.parentNode) { live.parentNode.innerHTML = '<span class="live-dot" style="background:#888;box-shadow:none"></span> &nbsp;Cerrado por Navidad hasta el 26 a las 13:00'; }
    // los botones de añadir se (re)dibujan solos: los bloqueamos con un clic en fase de captura y con estilo
    var addSel = "[data-qty-add], [data-qty-inc], [data-qty-plus], [data-add-to-cart], [data-add-to-cart-variant]";
    var st = document.createElement("style");
    st.textContent = "[data-qty-add],[data-qty-inc],[data-qty-plus],[data-add-to-cart],[data-add-to-cart-variant]{opacity:.35!important;cursor:not-allowed!important}a.promo-bar:not(.pause-bar){display:none!important}.pause-bar{cursor:default}";
    document.head.appendChild(st);
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(addSel)) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }

  // --- Fin de semana 26-27/12/2026: FRY BITES -26 % y sin tiras ni Combo Loud ---
  // Se desactiva solo el 28/12 a las 00:00.
  var FRY_SEL_UNTIL = new Date(2026, 11, 28, 0, 0, 0);
  var FRY_SEL_PRICES = { "FRY BITES — 10 uds": [4.5, 3.3], "FRY BITES — 20 uds": [8.5, 6.3], "FRY BITES — 30 uds": [11.9, 8.8] };
  var FRY_SEL_OUT = ["Ración 4 Tiras", "Combo Loud"];
  function selActive() { return new Date() < FRY_SEL_UNTIL; }
  function selMoney(n) { return n.toFixed(2).replace(".", ","); }
  function applySel() {
    if (!selActive()) return;
    var shows = document.querySelectorAll("[data-sel-show]");
    for (var k = 0; k < shows.length; k++) shows[k].hidden = false;
    var bar = document.querySelector(".promo-bar");
    if (bar) {
      bar.setAttribute("href", "carta.html#adios2026");
      bar.innerHTML = '<span class="promo-bar-tag">Adiós 2026</span> FRY BITES <strong>-26 %</strong> <span class="promo-bar-go">Ver en la carta →</span>';
    }
    Object.keys(FRY_SEL_PRICES).forEach(function (n) { CURRENT_PRICES[n] = FRY_SEL_PRICES[n][1]; });
    UPSELL_BITES.forEach(function (o) {
      var p = FRY_SEL_PRICES[o.value];
      o.price = selMoney(p[1]);
      o.label = o.label.split(" — ")[0] + " — " + o.price + " (-26 %)";
    });
    var controls = document.querySelectorAll("[data-qty-control]");
    for (var i = 0; i < controls.length; i++) {
      var c = controls[i], name = c.getAttribute("data-name"), card = c.closest(".menu-card");
      var title = card && card.querySelector(".menu-card-name");
      var price = card && card.querySelector(".menu-card-price");
      if (FRY_SEL_PRICES[name]) {
        var p = FRY_SEL_PRICES[name];
        c.setAttribute("data-price", selMoney(p[1]));
        if (price) price.innerHTML = '<s class="bf-old">' + selMoney(p[0]) + "</s>" + selMoney(p[1]);
        if (title) title.insertAdjacentHTML("beforeend", '<span class="menu-card-new-badge">-26 %</span>');
      } else if (FRY_SEL_OUT.indexOf(name) !== -1) {
        c.removeAttribute("data-qty-control");
        c.innerHTML = '<span class="menu-card-soldout-badge">Agotado este fin de semana</span>';
      }
    }
  }

  function boot() {
    applySel();
    showPauseBanner();
    bindAddButtons();
    initQtyControls();
    updateBadge();
    renderCartPage();
    refreshHoursFromFirebase();
    refreshOffersFromFirebase();
    maybeShowUpsell();
    initAuth();
    initRepeatOrderButton();
  }

  function initRepeatOrderButton() {
    var btn = document.getElementById("repeatOrderBtn");
    if (!btn) return;
    if (window.__fryHasLastOrder()) {
      btn.style.display = "inline-flex";
      btn.addEventListener("click", function () {
        if (repeatLastOrder()) {
          window.location.href = "carrito.html";
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
