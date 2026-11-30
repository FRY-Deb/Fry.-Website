(function () {
  var form = document.getElementById("bajaForm");
  if (!form) return;
  var input = document.getElementById("bajaEmail");
  var btn = document.getElementById("bajaBtn");
  var msg = document.getElementById("bajaMsg");

  // El enlace de los emails trae el correo (?e=...). NO damos de baja al abrir el enlace
  // (los antivirus y filtros de correo abren los enlaces solos): hace falta pulsar el botón.
  try {
    var q = new URLSearchParams(location.search).get("e");
    if (q) input.value = q;
  } catch (e) { /* sin parámetro */ }

  function isEmailOk(e) {
    return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
  }
  // Claves de Firebase: sin . # $ [ ] /
  function keyFor(email) {
    return email.toLowerCase().replace(/\./g, ",").replace(/[#$\[\]\/]/g, "_");
  }
  function show(text, cls) {
    msg.textContent = text;
    msg.className = "baja-msg " + (cls || "");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = input.value.trim();
    if (!isEmailOk(email)) { show("Escribe un email válido, por ejemplo nombre@email.com.", "is-error"); input.focus(); return; }
    if (typeof firebase === "undefined" || typeof FRY_FIREBASE_CONFIG === "undefined") {
      show("No hemos podido conectar. Inténtalo de nuevo o escríbenos a info.frygroup@gmail.com.", "is-error"); return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FRY_FIREBASE_CONFIG);
    } catch (err) {
      show("No hemos podido conectar. Inténtalo de nuevo o escríbenos a info.frygroup@gmail.com.", "is-error"); return;
    }
    btn.disabled = true;
    show("Guardando…", "");
    firebase.database().ref("unsubscribed/" + keyFor(email)).set({
      email: email,
      ts: firebase.database.ServerValue.TIMESTAMP
    }).then(function () {
      btn.disabled = false;
      show("Listo: " + email + " ya no recibirá novedades ni ofertas de FRY.", "is-ok");
    }).catch(function () {
      btn.disabled = false;
      show("No hemos podido darte de baja. Inténtalo de nuevo o escríbenos a info.frygroup@gmail.com y lo hacemos nosotros.", "is-error");
    });
  });
})();
