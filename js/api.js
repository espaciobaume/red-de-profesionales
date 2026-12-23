/* =========================================================
   Comunicación con el servidor (Apps Script).
   Si no hay API configurada, responde con los datos de prueba.
   Todas las funciones devuelven una promesa.
   ========================================================= */
(function () {
  const cfg = window.RDP_CONFIG;
  const demo = window.RDP_DEMO;
  const modoPrueba = !cfg.API_URL;

  // Apps Script recibe los pedidos como texto plano para evitar el
  // "preflight" de CORS, que Apps Script no responde.
  async function llamar(accion, datos) {
    const respuesta = await fetch(cfg.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ accion: accion }, datos || {}))
    });
    if (!respuesta.ok) throw new Error("sin-conexion");
    const json = await respuesta.json();
    if (json.error) throw new Error(json.error);
    return json;
  }

  // Número de 4 cifras para el modo de prueba
  function numeroAlAzar() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  window.RDP_API = {
    modoPrueba: modoPrueba,

    hospital(codigo) {
      if (modoPrueba) return Promise.resolve(demo.hospitales[codigo] || null);
      return llamar("hospital", { codigo: codigo });
    },

    tipos() {
      if (modoPrueba) return Promise.resolve(demo.tipos);
      return llamar("tipos");
    },

    // Solo devuelve profesionales con lugar, del hospital pedido.
    profesionales(hospital, tipo) {
      if (modoPrueba) {
        return Promise.resolve(demo.profesionales.filter(p =>
          p.hospital === hospital && p.tipo === tipo && p.tieneLugar));
      }
      return llamar("profesionales", { hospital: hospital, tipo: tipo });
    },

    crearPedido(datos) {
      if (modoPrueba) {
        return Promise.resolve({ numero: numeroAlAzar(), token: "demo-esperando" });
      }
      return llamar("crearPedido", datos);
    },

    // Banners propios de una página (inicio, profesional, panel). Nunca en páginas del paciente.
    banners(pagina) {
      if (modoPrueba) return Promise.resolve([]);
      return llamar("banners", { pagina: pagina });
    },

    // Cuenta un clic sin esperar respuesta (no guarda nada de la persona)
    clicBanner(id) {
      if (modoPrueba || !navigator.sendBeacon) return;
      navigator.sendBeacon(cfg.API_URL, new Blob([JSON.stringify({ accion: "clicBanner", id: id })], { type: "text/plain" }));
    },

    contactoPublicidad(datos) {
      if (modoPrueba) return Promise.resolve({ ok: true });
      return llamar("contactoPublicidad", datos);
    },

    // Panel: cada llamada lleva el comprobante de Google (id_token)
    panel(op, datos) {
      const token = sessionStorage.getItem("rdp_token") || "";
      return llamar("panel", Object.assign({ op: op, token: token }, datos || {}));
    },

    // Se puede buscar por link secreto (token) o por DNI + número.
    estadoPedido(consulta) {
      if (modoPrueba) {
        const p = demo.pedidos.find(x =>
          (consulta.token && x.token === consulta.token) ||
          (x.dni === consulta.dni && x.numero === consulta.numero));
        return Promise.resolve(p || null);
      }
      return llamar("estadoPedido", consulta);
    }
  };
})();
