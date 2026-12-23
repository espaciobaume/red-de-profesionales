/* =========================================================
   Funciones que usan todas las páginas.
   ========================================================= */
(function () {
  const cfg = window.RDP_CONFIG;

  // Aviso visible de modo de prueba, para que nadie lo confunda con el real.
  function avisoModoPrueba() {
    if (!window.RDP_API || !window.RDP_API.modoPrueba) return;
    const aviso = document.createElement("div");
    aviso.className = "modo-prueba";
    aviso.setAttribute("role", "note");
    aviso.textContent = "Modo de prueba: las personas y los datos son inventados.";
    document.body.insertBefore(aviso, document.body.firstChild);
  }

  // Completa el texto de ayuda con el mail, si está configurado.
  function completarAyuda() {
    document.querySelectorAll("[data-mail-ayuda]").forEach(el => {
      if (cfg.MAIL_AYUDA) {
        el.innerHTML = 'También podés escribirnos a <a href="mailto:' + cfg.MAIL_AYUDA + '">' +
          cfg.MAIL_AYUDA + "</a>. Te respondemos en el día.";
      } else {
        el.remove();
      }
    });
  }

  // Banner de publicidad fijo al pie (no flotante).
  // Fase 1: solo un aviso propio, sin imágenes de terceros ni scripts que rastreen.
  // Las páginas del paciente NO llevan este bloque.
  function publicidad() {
    const lugar = document.querySelector("[data-publicidad]");
    if (!lugar) return;
    lugar.innerHTML =
      '<aside class="publicidad" aria-label="Publicidad">' +
      '<div class="contenedor">' +
      '<span class="rotulo">Publicidad</span>' +
      '<p>¿Querés anunciar tu curso, consultorio o servicio para profesionales de la salud? ' +
      'Pronto vas a poder hacerlo acá.</p>' +
      "</div></aside>";
  }

  // Lee un parámetro de la dirección (por ejemplo ?h=belgrano)
  function parametro(nombre) {
    return new URLSearchParams(location.search).get(nombre);
  }

  // Muestra una sola pantalla y lleva el foco a su título,
  // así el lector de pantalla anuncia dónde está la persona.
  function mostrarPantalla(id) {
    document.querySelectorAll("[data-pantalla]").forEach(p => { p.hidden = p.id !== id; });
    const pantalla = document.getElementById(id);
    const titulo = pantalla.querySelector("h1");
    if (titulo) {
      titulo.setAttribute("tabindex", "-1");
      titulo.focus();
    }
    window.scrollTo(0, 0);
  }

  // Escapa texto antes de ponerlo en la página
  function texto(t) {
    const d = document.createElement("div");
    d.textContent = t == null ? "" : String(t);
    return d.innerHTML;
  }

  // Fecha en palabras: "22 de diciembre"
  function fechaEnPalabras(iso) {
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
      "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    if (!a || !m || !d) return "";
    return d + " de " + meses[m - 1] + " de " + a;
  }

  window.RDP = { parametro, mostrarPantalla, texto, fechaEnPalabras };

  // Pone los íconos donde haya data-icono (siempre decorativos)
  function iconos(raiz) {
    if (!window.RDP_ICONO) return;
    (raiz || document).querySelectorAll("[data-icono]").forEach(el => {
      if (!el.innerHTML) el.innerHTML = window.RDP_ICONO(el.dataset.icono);
    });
  }
  window.RDP.iconos = iconos;

  document.addEventListener("DOMContentLoaded", () => {
    iconos();
    avisoModoPrueba();
    completarAyuda();
    publicidad();
  });
})();
