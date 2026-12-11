(function () {
  "use strict";

  window.__BRAND__ = {
    name: "FRY.",
    tagline: "HOT. CRISPY. LOUD.",
    manifesto: "FRY. es actitud. Es sabor sin filtros. Es crujiente, picante y real. No pedimos permiso. Solo freímos. Y lo hacemos bien.",
    est: "2026",
    zone: "Villaverde, Madrid",

    whatsapp: "34669765785",
    whatsappMessage: "Hola! Quiero hacer un pedido en FRY.",

    delivery: {
      mode: "Únicamente a domicilio",
      villaverde: "2",
      fuera: "Fuera de zona: consultar con el local",
    },

    social: {
      instagram: "https://www.instagram.com/fry_group?igsi=azF1aW1yaThhMm9q&utm_source=qr",
      tiktok: "https://www.tiktok.com/@fry_group",
    },

    categories: [
      {
        id: "combos-mixtos",
        label: "Combos Mixtos",
        items: [
          { name: "Combo Loud", desc: "Para 3 personas: 2 hamburguesas FRY. + 1 ración de tiras + FRY BITES 20 uds + patatas medianas + 1 vaso de Salsa FRY. (473 ml) incluido.", price: "40,00" },
        ],
      },
      {
        id: "tiras",
        label: "Tiras Grandes",
        note: "Delicioso pollo rebozado, doble capa, cortado en tiras grandes. Se vende por ración de 4.",
        items: [
          { name: "Ración 4 Tiras", desc: "4 tiras grandes de pollo (unos 150 g cada una, más o menos), rebozado crujiente y picante. Salsa aparte: pídela en vaso de 473 ml.", price: "9,50" },
        ],
      },
      {
        id: "bites",
        label: "FRY BITES",
        note: "Bocaditos de pollo rebozado, para picar o compartir.",
        items: [
          { name: "FRY BITES — 10 uds", desc: "10 bocaditos de pollo rebozado, crujientes y picantes. Para picar.", price: "4,50" },
          { name: "FRY BITES — 20 uds", desc: "20 bocaditos de pollo rebozado. Salsa aparte: pídela en vaso de 473 ml.", price: "8,50" },
          { name: "FRY BITES — 30 uds", desc: "30 bocaditos de pollo rebozado, para compartir. Salsa aparte: pídela en vaso de 473 ml.", price: "11,90" },
        ],
      },
      {
        id: "hamburguesas",
        label: "Hamburguesas",
        note: "150 g de pollo rebozado entero, sin picar. Brioche, loncha de queso, pepinillos, salsa FRY.",
        items: [
          { name: "Hamburguesa FRY.", desc: "150 g de pollo rebozado, loncha de queso, pepinillos agridulces, salsa FRY, pan brioche. Salsa aparte: pídela en vaso de 473 ml.", price: "9,50" },
        ],
      },
      {
        id: "guarniciones",
        label: "Guarniciones",
        note: "Patatas con nuestro sazón cajun de la casa — elige el tamaño según cuántos seáis.",
        items: [
          { name: "Patatas Especiales FRY. — Pequeña", desc: "150g de patatas cajún + Salsa Ranch FRY (≈60 ml) + miel (30g).", price: "5,20" },
          { name: "Patatas Especiales FRY. — Grande", desc: "800g de patatas cajún + 2 Salsa Ranch FRY (≈60 ml c/u) + 2 miel (30g c/u).", price: "10,50" },
          { name: "Patatas Fritas — Pequeña", desc: "Para 1-2 personas.", price: "3,40" },
          { name: "Patatas Fritas — Mediana", desc: "Para 2-3 personas.", price: "5,20" },
          { name: "Patatas Fritas — Grande", desc: "Para 4-5 personas.", price: "6,50" },
        ],
      },
      {
        id: "salsas",
        label: "Nuestras salsas",
        note: "La Salsa FRY. ahora va en vaso de 473 ml, lista para mojar o echar por encima.",
        items: [
          { name: "Salsa FRY. (vaso 473 ml)", desc: "Cremosa, con paprika, mostaza y un toque de miel. Vaso rojo de 473 ml (unos 430 g), con tapa, para mojar toda la comida.", price: "3,00" },
          { name: "Ranch FRY. (vaso 473 ml)", desc: "Mayonesa, yogur griego, zumo de limón, zumo de pepinillo y cilantro fresco. Vaso rojo de 473 ml (unos 430 g), con tapa, para mojar.", price: "3,00" },
          { name: "Miel", desc: "Vaso de 60 ml. Miel líquida para mojar o echar por encima.", price: "1,50" },
          { name: "Maple Syrup Bourbon", desc: "Glaseado dulce y ahumado con bourbon, sirope de arce puro y un fondo de mostaza y soja. Vaso de 60 ml.", price: "4,00" },
        ],
      },
      {
        id: "bebidas",
        label: "Bebidas",
        items: [
          { name: "Refrescos 2 Litros", desc: "Para compartir. Elige tu sabor (Nestea es de 1,5L y cuesta 3,50).", price: "3,90" },
        ],
      },
    ],

    combos: [
      { name: "Combo Loud", price: "40,00", tag: "2 hamburguesas + 1 ración de tiras + FRY BITES 20 uds + patatas medianas + 1 vaso de Salsa FRY. (473 ml)" },
      { name: "Hamburguesa FRY.", price: "9,50", tag: "Pan brioche, pepinillos agridulces, salsa FRY, queso y 150 g de pollo rebozado." },
      { name: "Ración 4 Tiras", price: "9,50", tag: "4 tiras grandes de pollo" },
    ],
  };
})();
