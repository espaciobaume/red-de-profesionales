/* =========================================================
   Búsqueda del paciente: bienvenida + 3 pasos + confirmación.
   Una sola pantalla visible a la vez. Volver nunca borra lo escrito.
   ========================================================= */
(function () {
  const api = window.RDP_API;
  const R = window.RDP;
  const cfg = window.RDP_CONFIG;

  // Lo que la persona va eligiendo
  const elegido = {
    hospital: R.parametro("h") || cfg.HOSPITAL_POR_DEFECTO,
    tipo: null,
    profesional: null // null = "dejar mis datos" sin profesional
  };

  async function iniciar() {
    // Botones "Volver" y similares
    document.querySelectorAll("[data-ir]").forEach(b =>
      b.addEventListener("click", () => R.mostrarPantalla(b.dataset.ir)));

    let hospital = null;
    try { hospital = await api.hospital(elegido.hospital); } catch (e) { hospital = null; }

    if (!hospital || hospital.estado !== "Activo") {
      R.mostrarPantalla("no-disponible");
      return;
    }
    document.getElementById("nombre-hospital").textContent = "Red del " + hospital.nombre + ".";
    document.getElementById("empezar").addEventListener("click", mostrarTipos);
    document.getElementById("no-se").addEventListener("click", () => elegirTipo("Psicología"));
    document.getElementById("dejar-datos").addEventListener("click", () => {
      elegido.profesional = null;
      prepararPaso3();
    });
    document.getElementById("form-datos").addEventListener("submit", enviar);
    // Cuando la persona corrige un campo marcado con error, el aviso se va al momento.
    // (Los errores nuevos aparecen al tocar Enviar, así la página no se mueve mientras completa.)
    ["nombre", "dni", "whatsapp", "mail", "acepto"].forEach(c => document.getElementById(c).addEventListener(c === "acepto" ? "change" : "input", () => {
      const el = document.getElementById(c);
      if (!el.hasAttribute("aria-invalid")) return;
      const { errores } = validar();
      if (!errores[c]) {
        document.getElementById("error-" + c).textContent = "";
        el.removeAttribute("aria-invalid");
      }
    }));
    document.getElementById("volver-paso-1").addEventListener("click", mostrarTipos);
    document.getElementById("otro-tipo").addEventListener("click", mostrarTipos);

    // Si viene desde el inicio con un tipo elegido, va directo al paso 2
    const tipoInicial = R.parametro("tipo");
    if (tipoInicial) {
      const tipos = await api.tipos();
      if (tipos.some(t => t.tipo === tipoInicial)) { elegirTipo(tipoInicial); return; }
    }
    R.mostrarPantalla("bienvenida");
  }

  // ---------- Paso 1 ----------
  async function mostrarTipos() {
    const lista = document.getElementById("lista-tipos");
    if (!lista.childElementCount) {
      const tipos = await api.tipos();
      tipos.forEach(t => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "opcion con-icono";
        b.innerHTML = '<span class="icono-circulo">' + (window.RDP_ICONO ? RDP_ICONO(t.tipo) : "") + "</span>" +
                      '<span><span class="titulo">' + R.texto(t.tipo) + "</span>" +
                      '<span class="detalle">' + R.texto(t.explicacion) + "</span></span>";
        b.addEventListener("click", () => elegirTipo(t.tipo));
        lista.appendChild(b);
      });
    }
    R.mostrarPantalla("paso-1");
  }

  // ---------- Paso 2 ----------
  async function elegirTipo(tipo) {
    elegido.tipo = tipo;
    const lista = document.getElementById("lista-profesionales");
    const vacio = document.getElementById("sin-profesionales");
    const cargando = document.getElementById("cargando-profesionales");
    lista.innerHTML = "";
    vacio.hidden = true;
    document.getElementById("bajada-paso-2").hidden = true;
    R.mostrarPantalla("paso-2");
    cargando.hidden = false; // el sistema muestra que está trabajando

    let profesionales = [];
    try { profesionales = await api.profesionales(elegido.hospital, tipo); }
    finally { cargando.hidden = true; }
    vacio.hidden = profesionales.length > 0;
    document.getElementById("bajada-paso-2").hidden = profesionales.length === 0;

    profesionales.forEach(p => {
      const nombreCompleto = p.nombre + " · " + p.comoSeMuestra;
      const li = document.createElement("li");
      li.className = "tarjeta";
      // La foto es decorativa al lado del nombre escrito: alt vacío para no repetirlo.
      const foto = p.foto
        ? '<img class="foto" src="' + R.texto(p.foto) + '" alt="">'
        : '<span class="foto iniciales" aria-hidden="true">' +
          R.texto(p.nombre.split(" ").map(x => x[0]).slice(0, 2).join("")) + "</span>";
      li.innerHTML =
        '<div class="fila">' + foto + "<div>" +
        "<h3>" + R.texto(nombreCompleto) + "</h3>" +
        "<p>" + R.texto(enEspanol(p.modalidad)) + " · " + R.texto(p.zona) + "</p>" +
        "<p>Atiende " + R.texto(String(p.edades).toLowerCase()) + "</p>" +
        "</div></div>";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "boton";
      b.textContent = "Quiero que me contacte";
      // Para el lector de pantalla, el botón dice a quién elige.
      b.setAttribute("aria-label", "Quiero que me contacte " + nombreCompleto);
      b.addEventListener("click", () => {
        elegido.profesional = { id: p.id, nombre: nombreCompleto };
        prepararPaso3();
      });
      li.appendChild(b);
      lista.appendChild(li);
    });
  }

  // "Online" viene de respuestas viejas del formulario: se muestra en español
  function enEspanol(modalidad) {
    return String(modalidad || "").replace(/online/gi, "a distancia")
      .replace(/^a distancia/, "A distancia");
  }

  // ---------- Paso 3 ----------
  function prepararPaso3() {
    const quien = elegido.profesional ? elegido.profesional.nombre : "un profesional de la red";
    document.getElementById("resumen-eleccion").innerHTML = elegido.profesional
      ? "Elegiste a <strong>" + R.texto(elegido.profesional.nombre) + "</strong>."
      : "Vamos a pasar tu pedido al primer profesional de <strong>" + R.texto(elegido.tipo) + "</strong> que tenga lugar.";
    document.getElementById("texto-acepto").textContent =
      "Acepto que la red guarde estos datos para que " + quien + " me contacte. " +
      "Solo los ven " + (elegido.profesional ? "esa persona" : "los profesionales de la red") +
      " y el hospital. Puedo pedir que los borren cuando quiera.";
    R.mostrarPantalla("paso-3");
  }

  // Validaciones con mensajes en palabras simples
  function soloNumeros(t) { return String(t).replace(/\D/g, ""); }

  function validar() {
    const errores = {};
    const nombre = document.getElementById("nombre").value.trim();
    const dni = soloNumeros(document.getElementById("dni").value);
    let tel = soloNumeros(document.getElementById("whatsapp").value);
    const mail = document.getElementById("mail").value.trim();
    const acepto = document.getElementById("acepto").checked;

    if (!nombre) errores.nombre = "Falta tu nombre.";

    if (!dni) errores.dni = "Falta tu DNI. Escribí solo los números.";
    else if (dni.length < 7 || dni.length > 8) errores.dni = "El DNI tiene que tener 7 u 8 números.";

    // Se aceptan formas comunes: con 0 adelante, con 54 o 549, con 15.
    tel = tel.replace(/^549?/, "").replace(/^0/, "");
    if (!tel) errores.whatsapp = "Falta tu número de WhatsApp.";
    else if (tel.length < 10 || tel.length > 12)
      errores.whatsapp = "Revisá el número: tiene que tener 10 números, contando la característica.";

    if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail))
      errores.mail = "Revisá el correo: tiene que tener una @ y un punto. Si no tenés correo, dejalo vacío.";

    if (!acepto) errores.acepto = "Para enviar el pedido, marcá la casilla de arriba.";

    return { errores, datos: { nombre, dni, whatsapp: tel, mail, acepto } };
  }

  function mostrarErrores(errores) {
    ["nombre", "dni", "whatsapp", "mail", "acepto"].forEach(campo => {
      const input = document.getElementById(campo === "acepto" ? "acepto" : campo);
      const msj = document.getElementById("error-" + campo);
      msj.textContent = errores[campo] || "";
      if (errores[campo]) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    });
    // Resumen arriba, con enlaces a cada campo. Nunca se borra lo escrito.
    const campos = ["nombre", "dni", "whatsapp", "mail", "acepto"].filter(c => errores[c]);
    const resumen = document.getElementById("errores-resumen");
    resumen.hidden = !campos.length;
    if (campos.length) {
      document.getElementById("titulo-errores").innerHTML = (window.RDP_ICONO ? RDP_ICONO("Atencion") : "") +
        (campos.length === 1 ? "Falta corregir 1 dato" : "Falta corregir " + campos.length + " datos");
      document.getElementById("lista-errores").innerHTML = campos.map(c =>
        '<li><a href="#' + c + '">' + R.texto(errores[c]) + "</a></li>").join("");
      resumen.focus();
    }
  }

  async function enviar(ev) {
    ev.preventDefault();
    const { errores, datos } = validar();
    mostrarErrores(errores);
    if (Object.keys(errores).length) return;

    const boton = document.getElementById("enviar");
    const errorEnvio = document.getElementById("error-envio");
    errorEnvio.textContent = "";
    boton.disabled = true;
    boton.textContent = "Enviando…";

    try {
      const r = await api.crearPedido({
        hospital: elegido.hospital,
        tipo: elegido.tipo,
        profesionalId: elegido.profesional ? elegido.profesional.id : "",
        nombre: datos.nombre,
        dni: datos.dni,
        whatsapp: datos.whatsapp,
        mail: datos.mail,
        consentimiento: true
      });
      mostrarListo(r);
    } catch (e) {
      // Nada se pierde: los datos siguen en el formulario.
      errorEnvio.textContent = "No pudimos enviar tu pedido. Revisá tu conexión y tocá Enviar de nuevo. Tus datos siguen cargados.";
    } finally {
      boton.disabled = false;
      boton.textContent = "Enviar mi pedido";
    }
  }

  function mostrarListo(r) {
    if (elegido.profesional) {
      document.getElementById("texto-listo").textContent =
        "Lo enviamos a " + elegido.profesional.nombre + ". Te va a contactar en las próximas 24 horas. " +
        "Te mandamos los detalles por WhatsApp y por correo electrónico.";
    } else {
      document.getElementById("texto-listo").textContent =
        "Apenas un profesional tenga lugar, le pasamos tu pedido. Te avisamos por WhatsApp.";
    }
    const n = String(r.numero);
    const numero = document.getElementById("numero-pedido");
    numero.textContent = n.split("").join(" ");
    numero.setAttribute("aria-label", n.split("").join(", ")); // el lector lo dice de a un número
    document.getElementById("ver-pedido").href = "pedido.html?t=" + encodeURIComponent(r.token);
    R.mostrarPantalla("listo");
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
