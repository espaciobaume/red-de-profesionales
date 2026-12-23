/* =========================================================
   Seguimiento del pedido.
   Se entra con el link secreto (?t=...) o con DNI + número de 4 cifras.
   Nunca se muestra DNI ni teléfonos.
   ========================================================= */
(function () {
  const api = window.RDP_API;
  const R = window.RDP;

  // Frase, qué hacer e ícono de cada estado. El ícono siempre va con su nombre escrito.
  const ESTADOS = {
    "Esperando": {
      icono: "⏳", nombre: "Esperando respuesta",
      frase: p => "Tu pedido llegó a " + p.profesional + ". Estamos esperando su respuesta.",
      hacer: "No tenés que hacer nada, te avisamos."
    },
    "Aceptado": {
      icono: "✅", nombre: "Aceptado",
      frase: p => p.profesional + " aceptó tu pedido. Te va a contactar pronto.",
      hacer: "Esperá su mensaje o su llamado."
    },
    "Reasignando": {
      icono: "🔄", nombre: "Buscando a otra persona",
      frase: p => (p.profesionalAnterior || "El profesional") + " no tenía lugar. Estamos buscando a otro profesional para vos.",
      hacer: "No tenés que hacer nada, te avisamos."
    },
    "Sin asignar": {
      icono: "🔎", nombre: "Seguimos buscando",
      frase: () => "Seguimos buscando. Te avisamos apenas tengamos a alguien.",
      hacer: "No tenés que hacer nada, te avisamos."
    },
    "Cerrado": {
      icono: "📁", nombre: "Cerrado",
      frase: () => "Tu pedido está cerrado.",
      hacer: "Si necesitás ayuda de nuevo, podés hacer un pedido nuevo."
    }
  };

  function mostrarEstado(p) {
    const e = ESTADOS[p.estado] || ESTADOS["Sin asignar"];
    const clase = "e-" + String(p.estado || "Sin asignar").toLowerCase().replace(/\s+/g, "-");
    const icono = document.getElementById("icono-estado");
    icono.className = "icono-circulo " + clase;
    icono.innerHTML = window.RDP_ICONO ? RDP_ICONO(p.estado) : "";
    const nombre = document.getElementById("nombre-estado");
    nombre.className = "nombre-estado";
    nombre.innerHTML = '<span class="insignia ' + clase + '">' + R.texto(e.nombre) + "</span>";
    pintarRecorrido(p.estado);
    document.getElementById("frase-estado").textContent = e.frase(p);
    document.querySelector("#que-hacer strong").textContent = e.hacer;
    document.getElementById("fecha-estado").textContent =
      "Último cambio: " + R.fechaEnPalabras(p.ultimoCambio) + ".";
    R.mostrarPantalla("estado-pedido");
  }

  // Recorrido: qué pasó, dónde está ahora y qué falta (con texto, no solo puntos de color)
  function pintarRecorrido(estado) {
    const pasos = ["Enviaste tu pedido", "Un profesional lo está viendo", "El profesional aceptó tu pedido", "Pedido cerrado"];
    let actual = 1;
    if (estado === "Reasignando" || estado === "Sin asignar") { pasos[1] = "Estamos buscando un profesional con lugar"; actual = 1; }
    if (estado === "Aceptado") actual = 2;
    if (estado === "Cerrado") actual = 3;
    document.getElementById("linea-tiempo").innerHTML = pasos.map((t, i) => {
      const clase = i < actual ? "hecho" : (i === actual ? "actual" : "");
      const estadoTexto = i < actual ? "Listo: " : (i === actual ? "Ahora: " : "Falta: ");
      return '<li class="' + clase + '"' + (i === actual ? ' aria-current="step"' : "") + '><span class="visualmente-oculto">' +
        estadoTexto + "</span>" + R.texto(t) + "</li>";
    }).join("");
  }

  // Marca o desmarca un campo con error (para el lector de pantalla y el estilo)
  function marcar(input, conError) {
    if (conError) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  async function buscar(ev) {
    ev.preventDefault();
    const dniInput = document.getElementById("dni");
    const numInput = document.getElementById("numero");
    const dni = dniInput.value.replace(/\D/g, "");
    const numero = numInput.value.replace(/\D/g, "");
    const errDni = document.getElementById("error-dni");
    const errNum = document.getElementById("error-numero");
    const errBus = document.getElementById("error-busqueda");

    errDni.textContent = dni ? "" : "Falta tu DNI. Escribí solo los números.";
    errNum.textContent = numero.length === 4 ? "" : "El número de pedido tiene 4 números.";
    marcar(dniInput, !dni);
    marcar(numInput, numero.length !== 4);
    errBus.textContent = "";
    if (!dni) { dniInput.focus(); return; }
    if (numero.length !== 4) { numInput.focus(); return; }

    try {
      const p = await api.estadoPedido({ dni: dni, numero: numero });
      if (p) mostrarEstado(p);
      else errBus.textContent = "No encontramos un pedido con esos datos. Revisá los números y probá de nuevo.";
    } catch (e) {
      errBus.textContent = e.message === "bloqueado"
        ? "Hubo muchos intentos. Esperá 15 minutos y probá de nuevo."
        : "No pudimos buscar tu pedido. Revisá tu conexión y probá de nuevo.";
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("form-pedido").addEventListener("submit", buscar);
    const token = R.parametro("t");
    if (token) {
      const p = await api.estadoPedido({ token: token }).catch(() => null);
      if (p) { mostrarEstado(p); return; }
      document.getElementById("error-busqueda").textContent =
        "Este enlace ya no funciona. Podés buscar tu pedido con tu DNI y tu número.";
    }
  });
})();
