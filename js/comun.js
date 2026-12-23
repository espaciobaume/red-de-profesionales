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

  // Banner de publicidad fijo al pie (no flotante), rotulado "Publicidad".
  // Solo banners propios de comerciantes: imagen guardada en Drive, sin scripts de terceros.
  // Las páginas del paciente NO tienen este bloque.
  async function publicidad() {
    const lugar = document.querySelector("[data-publicidad]");
    if (!lugar) return;
    const pagina = lugar.getAttribute("data-publicidad") || "inicio";
    const propio = '<p class="aviso-propio">¿Tenés un curso, un consultorio para alquilar o un servicio para profesionales de la salud? ' +
      '<a href="anunciar.html">Anunciá en la red</a>.</p>';
    const armar = (contenido) =>
      '<aside class="publicidad" aria-labelledby="rotulo-publicidad">' +
      '<div class="contenedor"><p class="rotulo" id="rotulo-publicidad">Publicidad</p>' + contenido + "</div></aside>";

    lugar.innerHTML = armar('<div class="banner banner-vacio"></div>'); // reserva el lugar: la página no salta
    let banners = [];
    try { banners = await window.RDP_API.banners(pagina); } catch (e) { banners = []; }
    if (!banners || !banners.length) { lugar.innerHTML = armar(propio); return; }

    const b = banners[Math.floor(Math.random() * banners.length)];
    lugar.innerHTML = armar(
      '<a class="banner" href="' + texto(b.link) + '" target="_blank" rel="noopener sponsored" data-banner="' + texto(b.id) + '">' +
      '<img src="' + texto(b.imagen) + '" alt="' + texto(b.alt) + '" loading="lazy">' +
      (b.texto ? '<span class="banner-texto">' + texto(b.texto) + "</span>" : "") +
      '<span class="banner-anunciante">' + texto(b.anunciante) + ' <span class="visualmente-oculto">(se abre en otra pestaña)</span></span>' +
      "</a>" +
      '<p class="aviso-propio"><a href="anunciar.html">¿Querés anunciar acá?</a></p>');
    const enlace = lugar.querySelector("[data-banner]");
    enlace.addEventListener("click", () => window.RDP_API.clicBanner(b.id));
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

  // Página de privacidad: responsable y contacto, si están configurados
  function datosResponsable() {
    const r = document.querySelector("[data-responsable]");
    if (r && cfg.RESPONSABLE_DATOS) r.textContent = cfg.RESPONSABLE_DATOS;
    const c = document.querySelector("[data-contacto-privacidad]");
    if (c && cfg.CONTACTO_PRIVACIDAD) {
      c.innerHTML = 'Para cualquier consulta sobre tus datos, escribinos a <a href="mailto:' + texto(cfg.CONTACTO_PRIVACIDAD) + '">' +
        texto(cfg.CONTACTO_PRIVACIDAD) + "</a>.";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    iconos();
    datosResponsable();
    avisoModoPrueba();
    completarAyuda();
    publicidad();
  });
})();
