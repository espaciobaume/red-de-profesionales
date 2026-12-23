/* =========================================================
   Inicio: completa los accesos por tipo de profesional.
   Si no se pueden cargar, queda el enlace "Ver todos los tipos".
   ========================================================= */
(function () {
  const R = window.RDP;
  document.addEventListener("DOMContentLoaded", async () => {
    const lista = document.getElementById("tipos-inicio");
    try {
      const tipos = await window.RDP_API.tipos();
      if (!tipos || !tipos.length) return;
      lista.innerHTML = tipos.map(t =>
        '<li><a class="con-icono" href="buscar.html?tipo=' + encodeURIComponent(t.tipo) + '">' +
        '<span class="icono-circulo">' + (window.RDP_ICONO ? RDP_ICONO(t.tipo) : "") + "</span>" +
        '<span><span class="titulo">' + R.texto(t.tipo) + "</span>" +
        '<span class="detalle">' + R.texto(t.explicacion) + "</span></span></a></li>").join("");
    } catch (e) { /* se queda el enlace general */ }
  });
})();
