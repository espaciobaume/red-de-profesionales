/* =========================================================
   Panel: ingreso con Google y vistas por rol.
   El navegador nunca decide permisos: el servidor verifica cada pedido.

   Pensado para que siempre quede claro qué hacer:
   - "Lo que tenés que hacer ahora" con botones directos.
   - Cifras que llevan a su sección.
   - Pestañas con contadores y estados vacíos con una acción.
   ========================================================= */
(function () {
  const api = window.RDP_API;
  const R = window.RDP;
  const cfg = window.RDP_CONFIG;
  const I = (n) => (window.RDP_ICONO ? RDP_ICONO(n) : "");
  let sesion = null;
  let datosHospital = null;

  // ---------- Avisos (se anuncian al lector de pantalla) ----------
  function avisar(texto, tipo) {
    const a = document.getElementById("aviso-panel");
    a.className = "aviso " + (tipo || "ok");
    a.textContent = texto;
    a.hidden = false;
    a.scrollIntoView({ block: "nearest" });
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
    document.getElementById("aviso-panel").hidden = true;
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

    const nombre = esProf ? String(sesion.profesional.nombre) : sesion.correo;
    document.getElementById("avatar").textContent = nombre.split(/[\s@.]+/).filter(Boolean).map(x => x[0]).slice(0, 2).join("").toUpperCase();
    document.getElementById("titulo-tablero").textContent = esProf ? "Hola, " + nombre.split(" ")[0] : "Hola";
    const rol = sesion.superadmin ? "Superadministrador" : (esAdmin ? "Administrador del hospital" : "Profesional de la red");
    document.getElementById("rol-tablero").textContent = rol;
    document.getElementById("correo-tablero").textContent = sesion.correo;

    document.getElementById("zona-admin").hidden = !esAdmin;
    document.getElementById("zona-profesional").hidden = !esProf;
    document.getElementById("sep-prof").hidden = !(esAdmin && esProf);

    if (esAdmin) prepararAdmin();
    if (esProf) mostrarProfesional();
    R.mostrarPantalla("tablero");
  }

  // =========================================================
  // Administración
  // =========================================================
  function prepararAdmin() {
    const sel = document.getElementById("hospital");
    sel.innerHTML = sesion.hospitales.map(h =>
      '<option value="' + R.texto(h.codigo) + '">' + R.texto(h.nombre) + (h.estado !== "Activo" ? " (inactivo)" : "") + "</option>").join("");
    document.getElementById("campo-hospital").hidden = sesion.hospitales.length < 2;
    sel.onchange = () => cargarHospital(sel.value);

    // Pestañas de publicidad y herramientas: solo superadministradores
    const tabH = document.getElementById("tab-herramientas");
    tabH.hidden = !sesion.superadmin;
    document.getElementById("tab-publicidad").hidden = !sesion.superadmin;
    if (sesion.superadmin) prepararPublicidad();
    if (sesion.superadmin) {
      document.getElementById("lista-herramientas").innerHTML = (sesion.herramientas || []).map(h =>
        '<li><a href="' + R.texto(h.url) + '" target="_blank" rel="noopener">' + R.texto(h.texto) +
        '<span class="visualmente-oculto"> (se abre en otra pestaña)</span></a></li>').join("");
    }
    prepararInvitar();
    prepararPestanas();
    cargarHospital(sel.value);
  }

  async function cargarHospital(codigo) {
    const h = sesion.hospitales.find(x => x.codigo === codigo) || {};
    document.getElementById("nombre-hospital-panel").textContent = h.nombre || "";
    ["lista-pendientes", "lista-red", "lista-pedidos"].forEach(id => {
      document.getElementById(id).innerHTML = '<p class="cargando-texto">Cargando…</p>';
    });
    document.getElementById("lista-ahora").innerHTML = '<li><span class="texto-ahora">Revisando qué hay pendiente…</span></li>';
    try {
      datosHospital = await api.panel("hospital", { hospital: codigo });
      const d = datosHospital;
      pintarAhora(d);
      cifras(d);
      pintarPendientes(d, codigo);
      pintarRed(d, codigo);
      pintarPedidos(d);
      contador("c-revisar", d.pendientes.length, d.pendientes.length > 0);
      contador("c-red", d.profesionales.length, false);
      const abiertos = d.pedidos.filter(p => p.estado !== "Cerrado").length;
      contador("c-pedidos", abiertos, d.pedidos.some(p => p.estado === "Sin asignar"));
      const buscar = document.getElementById("enlace-buscar");
      buscar.href = d.urlBuscar.indexOf("http") === 0 ? d.urlBuscar : "buscar.html?h=" + encodeURIComponent(codigo);
      // Los carteles armados hoy son del Hospital de General Belgrano
      document.getElementById("cartel-a4").hidden = codigo !== "belgrano";
      document.getElementById("cartel-chico").hidden = codigo !== "belgrano";
    } catch (e) { avisar(errorAmable(e), "atencion"); }
  }

  function contador(id, n, alerta) {
    const c = document.getElementById(id);
    c.textContent = n;
    c.className = "contador" + (alerta ? " alerta" : "");
  }

  // Lo que tenés que hacer ahora: la próxima acción, siempre visible
  function pintarAhora(d) {
    const activos = d.profesionales.filter(p => p.estado === "Activo");
    const sinAsignar = d.pedidos.filter(p => p.estado === "Sin asignar");
    const tareas = [];
    if (d.pendientes.length) {
      tareas.push(["Verificado", d.pendientes.length === 1 ? "1 profesional espera que verifiques su matrícula." :
        d.pendientes.length + " profesionales esperan que verifiques su matrícula.", "Revisar ahora", "tab-revisar"]);
    }
    if (sinAsignar.length) {
      tareas.push(["Atencion", sinAsignar.length === 1 ? "1 pedido de un paciente quedó sin profesional." :
        sinAsignar.length + " pedidos de pacientes quedaron sin profesional.", "Ver pedidos", "tab-pedidos"]);
    }
    if (!activos.length) {
      tareas.push(["Acompañamiento terapéutico", "Todavía no hay profesionales activos. Invitalos a sumarse con el formulario.", "Invitar profesionales", "tab-invitar"]);
    } else if (!activos.some(p => p.tieneLugar)) {
      tareas.push(["Esperando", "Nadie tiene lugar esta semana. Los pacientes no van a encontrar a quién elegir.", "Ver profesionales", "tab-red"]);
    }
    const lista = document.getElementById("lista-ahora");
    if (!tareas.length) {
      lista.innerHTML = '<li class="todo-bien"><span class="texto-ahora"><span class="icono-circulo">' + I("Aceptado") +
        "</span>Todo al día. No hay nada pendiente en este hospital.</span></li>";
      return;
    }
    lista.innerHTML = tareas.map(t =>
      '<li><span class="texto-ahora"><span class="icono-circulo">' + I(t[0]) + "</span>" + R.texto(t[1]) + "</span>" +
      '<button class="boton" type="button" data-ir-pestana="' + t[3] + '">' + R.texto(t[2]) + "</button></li>").join("");
    lista.querySelectorAll("[data-ir-pestana]").forEach(b => b.addEventListener("click", () => irAPestana(b.dataset.irPestana)));
  }

  // Cifras: un vistazo, y cada una lleva a su sección
  function cifras(d) {
    const activos = d.profesionales.filter(p => p.estado === "Activo");
    const abiertos = d.pedidos.filter(p => p.estado !== "Cerrado");
    const sinAsignar = d.pedidos.filter(p => p.estado === "Sin asignar");
    const conLugar = activos.filter(p => p.tieneLugar).length;
    const items = [
      [d.pendientes.length, "para revisar", "Ver profesionales para revisar", "tab-revisar", d.pendientes.length > 0],
      [activos.length, "profesionales activos", "Ver la red", "tab-red", false],
      [conLugar, "con lugar esta semana", "Ver disponibilidad", "tab-red", activos.length > 0 && conLugar === 0],
      [abiertos.length, "pedidos abiertos", "Ver pedidos", "tab-pedidos", false],
      [sinAsignar.length, "sin profesional", "Ver pedidos sin asignar", "tab-pedidos", sinAsignar.length > 0]
    ];
    const cont = document.getElementById("cifras");
    cont.innerHTML = items.map(i =>
      '<li class="' + (i[4] ? "alerta" : "") + '"><button type="button" data-ir-pestana="' + i[3] + '">' +
      '<span class="numero">' + i[0] + "</span>" + i[1] +
      '<span class="pista">' + i[2] + " ›</span>" +
      (i[4] ? '<span class="visualmente-oculto"> (requiere atención)</span>' : "") + "</button></li>").join("");
    cont.querySelectorAll("[data-ir-pestana]").forEach(b => b.addEventListener("click", () => irAPestana(b.dataset.irPestana)));
  }

  // ---------- Pestañas accesibles (flechas, Inicio y Fin) ----------
  function pestanas() {
    return Array.from(document.querySelectorAll('.pestanas [role="tab"]')).filter(t => !t.hidden);
  }

  function irAPestana(id, sinFoco) {
    pestanas().forEach(t => {
      const activa = t.id === id;
      t.setAttribute("aria-selected", activa ? "true" : "false");
      t.tabIndex = activa ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !activa;
    });
    const tab = document.getElementById(id);
    if (!sinFoco) { tab.focus(); tab.scrollIntoView({ block: "nearest" }); }
  }

  function prepararPestanas() {
    pestanas().forEach(t => {
      t.onclick = () => irAPestana(t.id);
      t.onkeydown = (e) => {
        const lista = pestanas();
        const i = lista.indexOf(t);
        let j = null;
        if (e.key === "ArrowRight") j = (i + 1) % lista.length;
        if (e.key === "ArrowLeft") j = (i - 1 + lista.length) % lista.length;
        if (e.key === "Home") j = 0;
        if (e.key === "End") j = lista.length - 1;
        if (j !== null) { e.preventDefault(); irAPestana(lista[j].id); }
      };
    });
    irAPestana("tab-revisar", true);
  }

  // ---------- Listas ----------
  function insignia(estado) {
    const clase = "e-" + String(estado || "").toLowerCase().replace(/\s+de\s+validaci[oó]n/, "").replace(/\s+/g, "-");
    return '<span class="insignia ' + clase + '">' + (I(estado) || "") + R.texto(estado) + "</span>";
  }

  function datos(pares) {
    return "<dl>" + pares.filter(p => p[1]).map(p => "<dt>" + p[0] + "</dt><dd>" + R.texto(p[1]) + "</dd>").join("") + "</dl>";
  }

  function boton(texto, accion, extra) {
    return '<button class="boton ' + (extra || "") + '" type="button" data-accion="' + accion + '">' + R.texto(texto) + "</button>";
  }

  function vacio(icono, titulo, texto, botonTexto, pestana) {
    return '<div class="vacio-grande"><div class="icono-circulo">' + I(icono) + "</div><h3>" + R.texto(titulo) + "</h3>" +
      "<p>" + R.texto(texto) + "</p>" +
      (botonTexto ? '<button class="boton" type="button" data-ir-pestana="' + pestana + '">' + R.texto(botonTexto) + "</button>" : "") +
      "</div>";
  }

  function enlazarVacios(cont) {
    cont.querySelectorAll("[data-ir-pestana]").forEach(b => b.addEventListener("click", () => irAPestana(b.dataset.irPestana)));
  }

  function articulo(p, contenido) {
    return '<article class="item" data-id="' + R.texto(p.id) + '" data-nombre="' + R.texto(p.nombre + " · " + p.comoSeMuestra) + '">' + contenido + "</article>";
  }

  function pintarPendientes(d, codigo) {
    const cont = document.getElementById("lista-pendientes");
    if (!d.pendientes.length) {
      cont.innerHTML = vacio("Aceptado", "No hay profesionales para revisar",
        "Cuando alguien complete el formulario de alta, lo vas a ver acá para verificar su matrícula.",
        "Invitar profesionales", "tab-invitar");
      enlazarVacios(cont);
      return;
    }
    cont.innerHTML = d.pendientes.map(p => articulo(p,
      "<h3>" + R.texto(p.nombre + " · " + p.comoSeMuestra) + " " + insignia(p.validacion) + "</h3>" +
      datos([["DNI", p.dni], ["Matrícula", p.matricula], ["Provincia", p.provincia], ["Correo", p.correo],
             ["Pidió sumarse", R.fechaEnPalabras(p.pedidoEl)]]) +
      (p.matriculaDigital ? '<p><a href="' + R.texto(p.matriculaDigital) + '" target="_blank" rel="noopener">Ver la captura de su Matrícula Digital<span class="visualmente-oculto"> (se abre en otra pestaña)</span></a></p>' : "") +
      (p.validacion !== "Validado"
        ? '<p class="bajada"><strong>Paso 1:</strong> buscalo por DNI en la solapa REFEPS. <strong>Paso 2:</strong> marcá el resultado.</p>' +
          '<div class="acciones-item"><a class="boton secundario" href="https://sisa.msal.gov.ar/sisa/#sisa" target="_blank" rel="noopener">Abrir el buscador del Ministerio<span class="visualmente-oculto"> (se abre en otra pestaña)</span></a>' +
          boton("Validado", "validado") + boton("No coincide", "nocoincide", "secundario") + "</div>"
        : '<p class="bajada">La matrícula está validada. Falta aprobarlo en este hospital.</p>' +
          '<div class="acciones-item">' + boton("Aprobar en este hospital", "aprobar") + boton("Rechazar", "rechazar", "secundario") + "</div>")
    )).join("");
    enlazar(cont, codigo);
  }

  function pintarRed(d, codigo) {
    const cont = document.getElementById("lista-red");
    if (!d.profesionales.length) {
      cont.innerHTML = vacio("Acompañamiento terapéutico", "Todavía no hay profesionales en esta red",
        "Compartí el formulario de alta con profesionales de la zona. Después de verificar su matrícula, aparecen acá.",
        "Invitar profesionales", "tab-invitar");
      enlazarVacios(cont);
      return;
    }
    cont.innerHTML = d.profesionales.map(p => articulo(p,
      "<h3>" + R.texto(p.nombre + " · " + p.comoSeMuestra) + " " + insignia(p.estado) + "</h3>" +
      datos([["Esta semana", p.tieneLugar ? "Tiene lugar" : "Sin lugar"],
             ["Actualizado", p.lugarActualizado ? R.fechaEnPalabras(p.lugarActualizado) : ""],
             ["Matrícula", p.validacion], ["Correo", p.correo]]) +
      '<div class="acciones-item">' +
      (p.tieneLugar ? boton("Marcar sin lugar", "sinlugar", "secundario") : boton("Marcar con lugar", "conlugar")) +
      (p.estado === "Activo" ? boton("Pausar en este hospital", "pausar", "secundario") : boton("Activar en este hospital", "activar")) +
      "</div>")).join("");
    enlazar(cont, codigo);
  }

  function pintarPedidos(d) {
    const cont = document.getElementById("lista-pedidos");
    if (!d.pedidos.length) {
      cont.innerHTML = vacio("Sin asignar", "Todavía no hay pedidos de pacientes",
        "Cuando un paciente pida un profesional desde el código QR, vas a ver acá en qué estado está.",
        "Ver el código QR", "tab-invitar");
      enlazarVacios(cont);
      return;
    }
    // Primero lo que necesita atención
    const orden = { "Sin asignar": 0, "Reasignando": 1, "Esperando": 2, "Aceptado": 3, "Cerrado": 4 };
    const lista = d.pedidos.slice().sort((a, b) => (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9));
    cont.innerHTML = lista.map(p =>
      '<article class="item' + (p.estado === "Sin asignar" ? " destacado" : "") + '" data-pedido="' + R.texto(p.id) + '">' +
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
        validado: ["validar", { resultado: "Validado" }, "Listo, la matrícula de " + nombre + " quedó validada. Ahora podés aprobarlo."],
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
      if (b.dataset.accion === "pausar" && !confirm("¿Pausar a " + nombre + "? Los pacientes de este hospital no lo van a ver.")) return;
      b.disabled = true;
      b.textContent = "Guardando…";
      try {
        await api.panel(op, Object.assign({ hospital: codigo, id: id }, extra));
        avisar(ok);
        await cargarHospital(codigo);
      } catch (e) { avisar(errorAmable(e), "atencion"); await cargarHospital(codigo); }
    }));
  }

  // ---------- Invitar ----------
  function prepararInvitar() {
    const enlace = sesion.formularioAlta || "";
    const input = document.getElementById("enlace-alta");
    input.value = enlace;
    const texto = "Hola. Te invito a sumarte a la Red de Profesionales de salud mental del hospital. " +
      "Recibís pacientes derivados y verificamos tu matrícula. Se completa en 5 minutos: " + enlace;
    document.getElementById("whatsapp-alta").href = "https://wa.me/?text=" + encodeURIComponent(texto);
    document.getElementById("correo-alta").href = "mailto:?subject=" + encodeURIComponent("Sumate a la Red de Profesionales") +
      "&body=" + encodeURIComponent(texto);
    document.getElementById("copiar-alta").onclick = async () => {
      const ok = document.getElementById("copiado");
      try { await navigator.clipboard.writeText(enlace); ok.textContent = "Listo, copiamos el enlace. Pegalo donde quieras."; }
      catch (e) { input.select(); ok.textContent = "Seleccionamos el enlace: copialo con Copiar de tu teclado o del menú."; }
    };
  }

  // =========================================================
  // Publicidad (solo superadministrador)
  // =========================================================
  let pub = null;          // { rubros, prohibidos, banners }
  let imagenNueva = null;  // { base64, tipo, url } de la imagen elegida en el editor

  async function prepararPublicidad() {
    document.getElementById("nuevo-banner").onclick = () => abrirEditor(null);
    document.getElementById("b-cancelar").onclick = cerrarEditor;
    document.getElementById("form-banner").onsubmit = guardarBanner;
    document.getElementById("b-imagen").onchange = leerImagen;
    ["b-anunciante", "b-alt", "b-texto"].forEach(id => document.getElementById(id).oninput = vistaPrevia);
    await cargarBanners();
  }

  async function cargarBanners() {
    const cont = document.getElementById("lista-banners");
    cont.innerHTML = '<p class="cargando-texto">Cargando banners…</p>';
    try {
      pub = await api.panel("banners");
      pintarBanners();
    } catch (e) { cont.innerHTML = ""; avisar(errorAmable(e), "atencion"); }
  }

  function pintarBanners() {
    const sel = document.getElementById("b-rubro");
    sel.innerHTML = pub.rubros.map(r => "<option>" + R.texto(r) + "</option>").join("");
    document.getElementById("h-b-rubro").textContent = "No se aceptan: " + pub.prohibidos.join(", ").toLowerCase() + ".";
    const activos = pub.banners.filter(b => b.estado === "Activo").length;
    contador("c-publicidad", activos, false);

    const cont = document.getElementById("lista-banners");
    if (!pub.banners.length) {
      cont.innerHTML = '<div class="vacio-grande"><div class="icono-circulo">' + I("Gratis") + "</div>" +
        "<h3>Todavía no hay banners</h3><p>Cuando un comercio quiera anunciar, cargá su banner acá. Mientras tanto, al pie se muestra una invitación a anunciar.</p>" +
        '<button class="boton" type="button" id="primer-banner">Cargar el primer banner</button></div>';
      document.getElementById("primer-banner").onclick = () => abrirEditor(null);
      return;
    }
    const nombres = { inicio: "Inicio", profesional: "Soy profesional", panel: "Panel" };
    cont.innerHTML = pub.banners.map(b =>
      '<article class="item" data-banner="' + R.texto(b.id) + '"><div class="banner-admin">' +
      '<img src="' + R.texto(b.imagen) + '" alt="' + R.texto(b.alt) + '">' +
      "<div><h3>" + R.texto(b.anunciante) + " " + insignia(b.estado) + "</h3>" +
      datos([["Rubro", b.rubro], ["Se muestra en", b.paginas.map(x => nombres[x] || x).join(", ")],
             ["Fechas", (b.desde ? R.fechaEnPalabras(b.desde) : "sin inicio") + " al " + (b.hasta ? R.fechaEnPalabras(b.hasta) : "sin fin")],
             ["Clics", String(b.clics)], ["Precio", b.precio ? "$" + b.precio : ""], ["Pago", b.estadoPago], ["Contacto", b.contacto]]) +
      '<div class="acciones-item">' + boton("Editar", "editar") +
      (b.activa ? boton("Pausar", "pausar-banner", "secundario") : boton("Activar", "activar-banner", "secundario")) +
      (b.linkPago ? '<a class="boton secundario" href="' + R.texto(b.linkPago) + '" target="_blank" rel="noopener">Abrir link de pago</a>' : "") +
      "</div></div></div></article>").join("");
    cont.querySelectorAll("[data-accion]").forEach(btn => btn.addEventListener("click", async () => {
      const id = btn.closest("[data-banner]").dataset.banner;
      const b = pub.banners.find(x => x.id === id);
      if (btn.dataset.accion === "editar") { abrirEditor(b); return; }
      const activa = btn.dataset.accion === "activar-banner";
      btn.disabled = true;
      try {
        pub = await api.panel("activarBanner", { id: id, activa: activa });
        pintarBanners();
        avisar(activa ? "Listo, el banner de " + b.anunciante + " está activo." : "Listo, el banner de " + b.anunciante + " quedó en pausa.");
      } catch (e) { avisar(errorAmable(e), "atencion"); btn.disabled = false; }
    }));
  }

  function abrirEditor(b) {
    const f = document.getElementById("form-banner");
    f.hidden = false;
    imagenNueva = null;
    document.getElementById("t-editor").textContent = b ? "Editar el banner de " + b.anunciante : "Nuevo banner";
    document.getElementById("errores-banner").hidden = true;
    const v = (id, x) => { document.getElementById(id).value = x || ""; };
    v("b-id", b && b.id); v("b-anunciante", b && b.anunciante); v("b-contacto", b && b.contacto);
    v("b-alt", b && b.alt); v("b-texto", b && b.texto); v("b-link", b && b.link);
    v("b-desde", b && b.desde); v("b-hasta", b && b.hasta); v("b-precio", b && b.precio); v("b-linkpago", b && b.linkPago);
    document.getElementById("b-imagen").value = "";
    if (b) { document.getElementById("b-rubro").value = b.rubro; document.getElementById("b-pago").value = b.estadoPago; }
    document.querySelectorAll("input[name=b-pag]").forEach(c => { c.checked = b ? b.paginas.indexOf(c.value) >= 0 : true; });
    f.dataset.imagenActual = b ? b.imagen : "";
    vistaPrevia();
    document.getElementById("b-anunciante").focus();
  }

  function cerrarEditor() {
    document.getElementById("form-banner").hidden = true;
    document.getElementById("nuevo-banner").focus();
  }

  function leerImagen() {
    const archivo = this.files && this.files[0];
    if (!archivo) { imagenNueva = null; vistaPrevia(); return; }
    if (archivo.size > 1.5 * 1024 * 1024) {
      avisar("La imagen pesa más de 1,5 MB. Achicala y probá de nuevo.", "atencion");
      this.value = ""; return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      const url = String(lector.result);
      imagenNueva = { url: url, base64: url.split(",")[1], tipo: archivo.type };
      vistaPrevia();
    };
    lector.readAsDataURL(archivo);
  }

  function vistaPrevia() {
    const img = imagenNueva ? imagenNueva.url : document.getElementById("form-banner").dataset.imagenActual;
    const texto = document.getElementById("b-texto").value;
    const anunciante = document.getElementById("b-anunciante").value || "Anunciante";
    document.getElementById("b-vista").innerHTML =
      '<p class="rotulo">Publicidad</p><div class="banner">' +
      (img ? '<img src="' + R.texto(img) + '" alt="' + R.texto(document.getElementById("b-alt").value) + '">' : '<p class="vacio">Todavía no elegiste una imagen.</p>') +
      (texto ? '<span class="banner-texto">' + R.texto(texto) + "</span>" : "") +
      '<span class="banner-anunciante">' + R.texto(anunciante) + "</span></div>";
  }

  async function guardarBanner(ev) {
    ev.preventDefault();
    const val = id => document.getElementById(id).value.trim();
    const banner = {
      id: val("b-id"), anunciante: val("b-anunciante"), contacto: val("b-contacto"), rubro: val("b-rubro"),
      alt: val("b-alt"), texto: val("b-texto"), link: val("b-link"),
      paginas: Array.from(document.querySelectorAll("input[name=b-pag]:checked")).map(c => c.value),
      desde: val("b-desde"), hasta: val("b-hasta"), precio: val("b-precio"), estadoPago: val("b-pago"), linkPago: val("b-linkpago"),
      imagen: document.getElementById("form-banner").dataset.imagenActual || ""
    };
    if (imagenNueva) { banner.imagenBase64 = imagenNueva.base64; banner.imagenTipo = imagenNueva.tipo; }

    // Revisión antes de enviar (con enlaces a cada campo)
    const faltan = [];
    if (!banner.anunciante) faltan.push(["b-anunciante", "Falta el nombre del anunciante."]);
    if (!banner.imagen && !banner.imagenBase64) faltan.push(["b-imagen", "Falta elegir la imagen."]);
    if (!banner.alt) faltan.push(["b-alt", "Falta el texto alternativo: contá qué dice la imagen."]);
    if (!/^https:\/\//.test(banner.link)) faltan.push(["b-link", "El enlace tiene que empezar con https://."]);
    if (!banner.paginas.length) faltan.push(["b-desde", "Elegí al menos una página donde mostrarlo."]);
    if (banner.desde && banner.hasta && banner.hasta < banner.desde) faltan.push(["b-hasta", "La fecha de fin es anterior a la de inicio."]);
    const resumen = document.getElementById("errores-banner");
    if (faltan.length) {
      document.getElementById("lista-errores-banner").innerHTML = faltan.map(f =>
        '<li><a href="#' + f[0] + '">' + R.texto(f[1]) + "</a></li>").join("");
      resumen.hidden = false; resumen.focus();
      return;
    }
    resumen.hidden = true;
    const boton = document.getElementById("b-guardar");
    boton.disabled = true; boton.textContent = "Guardando…";
    try {
      pub = await api.panel("guardarBanner", { banner: banner });
      pintarBanners();
      document.getElementById("form-banner").hidden = true;
      avisar("Listo, el banner de " + banner.anunciante + " quedó guardado. Ya se muestra en las páginas elegidas, dentro de las fechas.");
    } catch (e) {
      if (String(e.message).indexOf("faltan: ") === 0) avisar("Falta completar: " + e.message.slice(8) + ".", "atencion");
      else avisar(errorAmable(e), "atencion");
    } finally { boton.disabled = false; boton.textContent = "Guardar y publicar"; }
  }

  // =========================================================
  // Profesional
  // =========================================================
  function mostrarProfesional() {
    const p = sesion.profesional;
    const disp = p.disponibilidad;

    // Estado de esta semana, en palabras
    const respondioSemanal = disp.origen && disp.origen.indexOf("sin respuesta") < 0;
    document.getElementById("estado-lugar").innerHTML = disp.tieneLugar
      ? "<strong>Hoy figurás con lugar.</strong> Los pacientes te pueden elegir."
      : (respondioSemanal ? "<strong>Hoy figurás sin lugar.</strong> No te vamos a mandar pacientes."
                          : "<strong>Todavía no nos contaste.</strong> Mientras tanto, los pacientes no te ven.");
    document.getElementById("lugar-si").onclick = () => guardarLugar(true);
    document.getElementById("lugar-no").onclick = () => guardarLugar(false);

    // Opciones con botones grandes (no texto libre)
    document.querySelectorAll(".fila-opciones").forEach(fila => {
      const nombre = fila.dataset.nombre;
      fila.innerHTML = fila.dataset.valores.split(",").map(v =>
        '<label><input type="radio" name="' + nombre + '" value="' + R.texto(v) + '"' +
        (String(disp[nombre]) === v ? " checked" : "") + "> " + R.texto(v) + "</label>").join("");
    });

    const nuevos = p.pacientes.filter(x => x.enlace);
    const otros = p.pacientes.filter(x => !x.enlace);
    document.getElementById("bloque-nuevos").hidden = !nuevos.length;
    document.getElementById("lista-nuevos").innerHTML = nuevos.map(x =>
      '<article class="item destacado"><h3>' + R.texto(x.nombre) + " " + insignia(x.estado) + "</h3>" +
      datos([["Pedido", x.numero], ["Desde", R.fechaEnPalabras(x.fecha)]]) +
      '<p class="bajada">Si no respondés en 24 horas, se lo pasamos a otro profesional.</p>' +
      '<div class="acciones-item"><a class="boton" href="' + R.texto(x.enlace) + 'tomo">Lo tomo</a>' +
      '<a class="boton secundario" href="' + R.texto(x.enlace) + 'no">No puedo, pasalo a otro</a>' +
      '<a class="boton secundario" href="' + R.texto(x.enlace) + 'colegas">Lo paso a alguien que conozco</a></div></article>').join("");

    const cont = document.getElementById("lista-pacientes");
    cont.innerHTML = otros.length ? otros.map(x =>
      '<article class="item" data-pedido="' + R.texto(x.id) + '">' +
      "<h3>" + R.texto(x.nombre) + " " + insignia(x.estado) + "</h3>" +
      datos([["Pedido", x.numero], ["WhatsApp", x.whatsapp], ["Último cambio", R.fechaEnPalabras(x.fecha)]]) +
      (x.estado === "Aceptado" ? '<div class="acciones-item">' + boton("Cerrar pedido", "cerrar-mio", "secundario") + "</div>" : "") +
      "</article>").join("")
      : (nuevos.length ? '<p class="vacio">Acá vas a ver a los pacientes que tomaste.</p>'
        : '<div class="vacio-grande"><div class="icono-circulo">' + I("Psicología") + "</div><h3>Todavía no recibiste pedidos</h3>" +
          "<p>Cuando un paciente te elija, te avisamos por correo y lo vas a ver acá. Asegurate de contarnos si tenés lugar esta semana.</p></div>");
    cont.querySelectorAll("[data-accion=cerrar-mio]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm("¿Cerrar este pedido? Hacelo cuando ya no necesites los datos del paciente.")) return;
      try { sesion = await api.panel("cerrarMiPedido", { pedido: b.closest("[data-pedido]").dataset.pedido }); mostrarTablero(); avisar("Listo, el pedido quedó cerrado."); }
      catch (e) { avisar(errorAmable(e), "atencion"); }
    }));
  }

  async function guardarLugar(si) {
    const val = n => (document.querySelector("input[name=" + n + "]:checked") || {}).value || "";
    try {
      sesion = await api.panel("miDisponibilidad",
        { tieneLugar: si, dias: val("dias"), turnos: val("turnos"), duracion: val("duracion") });
      mostrarTablero();
      avisar(si ? "Listo, figurás con lugar. Los pacientes te pueden elegir." : "Listo, figurás sin lugar. No te vamos a mandar pacientes.");
    } catch (e) { avisar(errorAmable(e), "atencion"); }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-salir]").forEach(b => b.addEventListener("click", salir));
    document.getElementById("form-disp").addEventListener("submit", (e) => { e.preventDefault(); guardarLugar(true); });
    if (api.modoPrueba) {
      document.getElementById("error-ingreso").textContent = "El ingreso no funciona en modo de prueba.";
      return;
    }
    iniciarGoogle();
    if (sessionStorage.getItem("rdp_token")) cargarSesion();
  });
})();
