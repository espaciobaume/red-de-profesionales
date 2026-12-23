/* =========================================================
   Panel: ingreso con Google y vistas por rol.
   El navegador nunca decide permisos: el servidor verifica cada pedido.
   ========================================================= */
(function () {
  const api = window.RDP_API;
  const R = window.RDP;
  const cfg = window.RDP_CONFIG;
  let sesion = null;

  // ---------- Avisos (se anuncian al lector de pantalla) ----------
  function avisar(texto, tipo) {
    const a = document.getElementById("aviso-panel");
    a.className = "aviso " + (tipo || "ok");
    a.textContent = texto;
    a.hidden = false;
  }

  function errorAmable(e) {
    if (e.message === "sesion-vencida") { salir(); return "Tu sesión venció. Volvé a ingresar con Google."; }
    if (e.message === "sin-permiso") return "No tenés permiso para hacer eso.";
    if (e.message === "sin-validar") return "Primero hay que validar la matrícula.";
    return "No pudimos hacerlo. Revisá tu conexión y probá de nuevo.";
  }

  // ---------- Ingreso con Google ----------
  function iniciarGoogle() {
    if (!window.google || !google.accounts) { setTimeout(iniciarGoogle, 300); return; }
    google.accounts.id.initialize({ client_id: cfg.GOOGLE_CLIENT_ID, callback: alIngresar, auto_select: false });
    google.accounts.id.renderButton(document.getElementById("boton-google"),
      { theme: "filled_blue", size: "large", text: "signin_with", shape: "rectangular", locale: "es-419", width: 300 });
  }

  async function alIngresar(respuesta) {
    sessionStorage.setItem("rdp_token", respuesta.credential);
    await cargarSesion();
  }

  function salir() {
    sessionStorage.removeItem("rdp_token");
    sesion = null;
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    R.mostrarPantalla("ingresar");
  }

  async function cargarSesion() {
    R.mostrarPantalla("cargando");
    try {
      sesion = await api.panel("sesion");
      mostrarTablero();
    } catch (e) {
      R.mostrarPantalla("ingresar");
      document.getElementById("error-ingreso").textContent = errorAmable(e);
    }
  }

  // ---------- Tablero según el rol ----------
  function mostrarTablero() {
    const esAdmin = sesion.hospitales.length > 0;
    const esProf = !!sesion.profesional;

    if (!esAdmin && !esProf) {
      const t = document.getElementById("texto-sin-acceso");
      if (sesion.estadoProfesional === "Pendiente") {
        document.getElementById("titulo-sin-acceso").textContent = "Tu pedido para sumarte está en revisión";
        t.textContent = "Estamos verificando tu matrícula. Te avisamos por correo electrónico cuando esté listo. No tenés que hacer nada.";
      } else if (sesion.estadoProfesional === "Inactivo") {
        document.getElementById("titulo-sin-acceso").textContent = "Tu cuenta está pausada";
        t.textContent = "Si creés que es un error, escribile a quien administra la red de tu hospital.";
      } else {
        t.textContent = "Probá con otra cuenta de Google o completá el formulario para sumarte.";
      }
      R.mostrarPantalla("sin-acceso");
      return;
    }

    document.getElementById("titulo-tablero").textContent =
      sesion.superadmin ? "Hola. Sos superadministrador" : (esProf ? "Hola, " + String(sesion.profesional.nombre).split(" ")[0] : "Hola");
    document.getElementById("correo-tablero").textContent = "Ingresaste como " + sesion.correo + ".";

    document.getElementById("zona-admin").hidden = !esAdmin;
    document.getElementById("zona-profesional").hidden = !esProf;

    if (esAdmin) prepararAdmin();
    if (esProf) mostrarProfesional();
    R.mostrarPantalla("tablero");
  }

  // ---------- Administración ----------
  function prepararAdmin() {
    const sel = document.getElementById("hospital");
    sel.innerHTML = sesion.hospitales.map(h =>
      '<option value="' + R.texto(h.codigo) + '">' + R.texto(h.nombre) + (h.estado !== "Activo" ? " (inactivo)" : "") + "</option>").join("");
    document.getElementById("campo-hospital").hidden = sesion.hospitales.length < 2;
    sel.onchange = () => cargarHospital(sel.value);
    cargarHospital(sel.value);
  }

  async function cargarHospital(codigo) {
    ["lista-pendientes", "lista-red", "lista-pedidos"].forEach(id => {
      document.getElementById(id).innerHTML = '<p class="vacio">Cargando…</p>';
    });
    try {
      const d = await api.panel("hospital", { hospital: codigo });
      pintarPendientes(d, codigo);
      pintarRed(d, codigo);
      pintarPedidos(d);
      cifras(d);
      document.getElementById("t-pendientes").textContent = "Pedidos para sumarse (" + d.pendientes.length + ")";
      const buscar = document.getElementById("enlace-buscar");
      buscar.href = d.urlBuscar.indexOf("http") === 0 ? d.urlBuscar : "buscar.html?h=" + encodeURIComponent(codigo);
      // Los carteles armados hoy son del Hospital de General Belgrano
      document.getElementById("cartel-a4").hidden = codigo !== "belgrano";
      document.getElementById("cartel-chico").hidden = codigo !== "belgrano";
    } catch (e) { avisar(errorAmable(e), "atencion"); }
  }

  // Estado con ícono + palabra + color
  function insignia(estado) {
    const clase = "e-" + String(estado || "").toLowerCase().replace(/\s+de\s+validaci[oó]n/, "").replace(/\s+/g, "-");
    const icono = window.RDP_ICONO ? (RDP_ICONO(estado) || "") : "";
    return '<span class="insignia ' + clase + '">' + icono + R.texto(estado) + "</span>";
  }

  function cifras(d) {
    const activos = d.profesionales.filter(p => p.estado === "Activo");
    const abiertos = d.pedidos.filter(p => p.estado !== "Cerrado");
    const sinAsignar = d.pedidos.filter(p => p.estado === "Sin asignar");
    const items = [
      [d.pendientes.length, "pedidos para sumarse", d.pendientes.length > 0],
      [activos.length, "profesionales activos", false],
      [activos.filter(p => p.tieneLugar).length, "con lugar esta semana", activos.length > 0 && !activos.some(p => p.tieneLugar)],
      [abiertos.length, "pedidos abiertos", false],
      [sinAsignar.length, "pedidos sin asignar", sinAsignar.length > 0]
    ];
    document.getElementById("cifras").innerHTML = items.map(i =>
      '<li class="' + (i[2] ? "alerta" : "") + '"><span class="numero">' + i[0] + "</span>" + i[1] +
      (i[2] ? '<span class="visualmente-oculto"> (requiere atención)</span>' : "") + "</li>").join("");
  }

  function datos(pares) {
    return "<dl>" + pares.filter(p => p[1]).map(p => "<dt>" + p[0] + "</dt><dd>" + R.texto(p[1]) + "</dd>").join("") + "</dl>";
  }

  function boton(texto, accion, extra) {
    return '<button class="boton ' + (extra || "") + '" type="button" data-accion="' + accion + '">' + R.texto(texto) + "</button>";
  }

  function pintarPendientes(d, codigo) {
    const cont = document.getElementById("lista-pendientes");
    if (!d.pendientes.length) { cont.innerHTML = '<p class="vacio">No hay pedidos para sumarse.</p>'; return; }
    cont.innerHTML = d.pendientes.map(p =>
      '<article class="item" data-id="' + R.texto(p.id) + '" data-nombre="' + R.texto(p.nombre + " · " + p.comoSeMuestra) + '">' +
      "<h3>" + R.texto(p.nombre + " · " + p.comoSeMuestra) + " " + insignia(p.validacion) + "</h3>" +
      datos([["DNI", p.dni], ["Matrícula", p.matricula], ["Provincia", p.provincia], ["Correo", p.correo],
             ["Verificación", p.validacion + (p.validacionFecha ? " (" + R.fechaEnPalabras(p.validacionFecha) + ")" : "")],
             ["Pidió sumarse", R.fechaEnPalabras(p.pedidoEl)]]) +
      (p.matriculaDigital ? '<p><a href="' + R.texto(p.matriculaDigital) + '" target="_blank" rel="noopener">Ver la captura de su Matrícula Digital</a></p>' : "") +
      '<div class="acciones-item">' +
      '<a class="boton secundario" href="https://sisa.msal.gov.ar/sisa/#sisa" target="_blank" rel="noopener">Verificar en REFEPS</a>' +
      (p.validacion !== "Validado" ? boton("Validado", "validado") + boton("No coincide", "nocoincide", "secundario") : boton("Aprobar en este hospital", "aprobar")) +
      boton("Rechazar", "rechazar", "secundario") +
      "</div></article>").join("");
    enlazar(cont, codigo);
  }

  function pintarRed(d, codigo) {
    const cont = document.getElementById("lista-red");
    if (!d.profesionales.length) { cont.innerHTML = '<p class="vacio">Todavía no hay profesionales en esta red.</p>'; return; }
    cont.innerHTML = d.profesionales.map(p =>
      '<article class="item" data-id="' + R.texto(p.id) + '" data-nombre="' + R.texto(p.nombre + " · " + p.comoSeMuestra) + '">' +
      "<h3>" + R.texto(p.nombre + " · " + p.comoSeMuestra) + " " + insignia(p.estado) + "</h3>" +
      datos([ ["Lugar esta semana", p.tieneLugar ? "Tiene lugar" : "Sin lugar"],
             ["Actualizado", p.lugarActualizado ? R.fechaEnPalabras(p.lugarActualizado) : ""],
             ["Verificación", p.validacion], ["Correo", p.correo]]) +
      '<div class="acciones-item">' +
      (p.estado === "Activo" ? boton("Pausar en este hospital", "pausar", "secundario") : boton("Activar en este hospital", "activar")) +
      (p.tieneLugar ? boton("Marcar sin lugar", "sinlugar", "secundario") : boton("Marcar con lugar", "conlugar", "secundario")) +
      "</div></article>").join("");
    enlazar(cont, codigo);
  }

  function pintarPedidos(d) {
    const cont = document.getElementById("lista-pedidos");
    if (!d.pedidos.length) { cont.innerHTML = '<p class="vacio">Todavía no hay pedidos de pacientes.</p>'; return; }
    cont.innerHTML = d.pedidos.map(p =>
      '<article class="item" data-pedido="' + R.texto(p.id) + '">' +
      "<h3>Pedido " + R.texto(p.numero) + " " + insignia(p.estado) + "</h3>" +
      datos([["Paciente", p.paciente], ["Busca", p.tipo], ["Profesional", p.profesional || "Sin asignar"],
             ["Último cambio", R.fechaEnPalabras(p.fecha)]]) +
      (p.estado !== "Cerrado" ? '<div class="acciones-item">' + boton("Cerrar pedido", "cerrar", "secundario") + "</div>" : "") +
      "</article>").join("");
    cont.querySelectorAll("[data-accion=cerrar]").forEach(b => b.addEventListener("click", async () => {
      const id = b.closest("[data-pedido]").dataset.pedido;
      if (!confirm("¿Cerrar este pedido? El paciente va a ver que su pedido está cerrado.")) return;
      try { await api.panel("cerrarPedido", { pedido: id }); avisar("Listo, el pedido quedó cerrado."); cargarHospital(document.getElementById("hospital").value); }
      catch (e) { avisar(errorAmable(e), "atencion"); }
    }));
  }

  // Botones de cada profesional
  function enlazar(cont, codigo) {
    cont.querySelectorAll("[data-accion]").forEach(b => b.addEventListener("click", async () => {
      const id = b.closest("[data-id]").dataset.id;
      const nombre = b.closest(".item").dataset.nombre;
      const acciones = {
        validado: ["validar", { resultado: "Validado" }, "Listo, la matrícula de " + nombre + " quedó validada."],
        nocoincide: ["validar", { resultado: "No coincide" }, "Listo, le avisamos a " + nombre + " que revise sus datos."],
        aprobar: ["aprobar", {}, "Listo, " + nombre + " ya es parte de la red. Le avisamos por correo."],
        rechazar: ["estadoEnHospital", { estado: "Rechazado" }, "Listo, rechazaste el pedido de " + nombre + "."],
        activar: ["estadoEnHospital", { estado: "Activo" }, "Listo, " + nombre + " está activo en este hospital."],
        pausar: ["estadoEnHospital", { estado: "Inactivo" }, "Listo, " + nombre + " quedó en pausa en este hospital."],
        conlugar: ["lugarDe", { tieneLugar: true }, "Listo, " + nombre + " figura con lugar."],
        sinlugar: ["lugarDe", { tieneLugar: false }, "Listo, " + nombre + " figura sin lugar."]
      };
      const [op, extra, ok] = acciones[b.dataset.accion];
      if (b.dataset.accion === "rechazar" && !confirm("¿Rechazar el pedido de " + nombre + " en este hospital?")) return;
      b.disabled = true;
      try {
        await api.panel(op, Object.assign({ hospital: codigo, id: id }, extra));
        avisar(ok);
        await cargarHospital(codigo);
      } catch (e) { avisar(errorAmable(e), "atencion"); b.disabled = false; }
    }));
  }

  // ---------- Profesional ----------
  function mostrarProfesional() {
    const p = sesion.profesional;
    const disp = p.disponibilidad;
    // Opciones con botones grandes (no texto libre)
    document.querySelectorAll(".fila-opciones").forEach(fila => {
      const nombre = fila.dataset.nombre;
      fila.innerHTML = fila.dataset.valores.split(",").map(v =>
        '<label><input type="radio" name="' + nombre + '" value="' + R.texto(v) + '"' +
        (String(disp[nombre]) === v ? " checked" : "") + "> " + R.texto(v) + "</label>").join("");
    });
    const radios = document.querySelectorAll("input[name=lugar]");
    radios.forEach(r => {
      r.checked = (r.value === "si") === disp.tieneLugar;
      r.onchange = () => { document.getElementById("detalle-lugar").hidden = !document.querySelector("input[name=lugar][value=si]").checked; };
    });
    document.getElementById("detalle-lugar").hidden = !disp.tieneLugar;
    document.getElementById("disp-actualizada").textContent = disp.actualizado ? "Última actualización: " + R.fechaEnPalabras(disp.actualizado) + "." : "";

    const cont = document.getElementById("lista-pacientes");
    cont.innerHTML = p.pacientes.length ? p.pacientes.map(x =>
      '<article class="item" data-pedido="' + R.texto(x.id) + '">' +
      "<h3>" + R.texto(x.nombre) + " " + insignia(x.estado) + "</h3>" +
      datos([["Pedido", x.numero], ["WhatsApp", x.whatsapp], ["Último cambio", R.fechaEnPalabras(x.fecha)]]) +
      '<div class="acciones-item">' +
      (x.enlace ? '<a class="boton" href="' + R.texto(x.enlace) + 'tomo">Lo tomo</a><a class="boton secundario" href="' + R.texto(x.enlace) + 'no">No puedo, pasalo a otro</a>' : "") +
      (x.estado === "Aceptado" ? boton("Cerrar pedido", "cerrar-mio", "secundario") : "") +
      "</div></article>").join("") : '<p class="vacio">Todavía no recibiste pedidos.</p>';
    cont.querySelectorAll("[data-accion=cerrar-mio]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm("¿Cerrar este pedido? Hacelo cuando ya no necesites los datos del paciente.")) return;
      try { sesion = await api.panel("cerrarMiPedido", { pedido: b.closest("[data-pedido]").dataset.pedido }); mostrarTablero(); avisar("Listo, el pedido quedó cerrado."); }
      catch (e) { avisar(errorAmable(e), "atencion"); }
    }));
  }

  async function guardarDisponibilidad(ev) {
    ev.preventDefault();
    const val = n => (document.querySelector("input[name=" + n + "]:checked") || {}).value || "";
    const lugar = val("lugar");
    if (!lugar) { avisar("Elegí si tenés lugar o no.", "atencion"); return; }
    try {
      sesion = await api.panel("miDisponibilidad",
        { tieneLugar: lugar === "si", dias: val("dias"), turnos: val("turnos"), duracion: val("duracion") });
      mostrarTablero();
      avisar(lugar === "si" ? "Listo, guardamos tu disponibilidad. Te vamos a mostrar a pacientes." : "Listo, guardamos que no tenés lugar. No te vamos a mandar pacientes.");
    } catch (e) { avisar(errorAmable(e), "atencion"); }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-salir]").forEach(b => b.addEventListener("click", salir));
    document.getElementById("form-disp").addEventListener("submit", guardarDisponibilidad);
    if (api.modoPrueba) {
      document.getElementById("error-ingreso").textContent = "El ingreso no funciona en modo de prueba.";
      return;
    }
    iniciarGoogle();
    if (sessionStorage.getItem("rdp_token")) cargarSesion();
  });
})();
