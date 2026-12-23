/* =========================================================
   Red de Profesionales · PANEL (ingreso con Google)

   Roles:
   - Superadministrador (lista SUPERADMINS en Api.gs): todos los hospitales.
   - Administrador de hospital (mail_admin en la pestaña Hospitales): solo su hospital.
   - Profesional (Activo en al menos un hospital): su disponibilidad y sus pacientes.

   Cada pedido del panel trae el comprobante de Google (id_token).
   El servidor lo verifica con Google en cada llamada: nunca confía en lo que diga el navegador.
   ========================================================= */

// ID de cliente de Google (es público, no es una clave)
const GOOGLE_CLIENT_ID = "386347368477-mp1hjqgki07h2nl6rj4buh95hb7a6v05.apps.googleusercontent.com";

// Se corre UNA vez para que Google pida el permiso de "conectarse a servicios externos"
function autorizarPanel() {
  UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=prueba", { muteHttpExceptions: true });
  Logger.log("Permiso para verificar ingresos con Google: listo");
}

// Verifica el comprobante con Google y devuelve el correo de la persona
function correoVerificado_(idToken) {
  if (!idToken) throw new Error("sesion-vencida");
  const cache = CacheService.getScriptCache();
  const clave = "tk_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken));
  const guardado = cache.get(clave);
  if (guardado) return guardado;

  const r = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
    { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("sesion-vencida");
  const d = JSON.parse(r.getContentText());
  const verificado = d.email_verified === true || d.email_verified === "true";
  if (d.aud !== GOOGLE_CLIENT_ID || !verificado || Number(d.exp) * 1000 < Date.now()) throw new Error("sesion-vencida");
  const correo = String(d.email).toLowerCase();
  cache.put(clave, correo, 600); // 10 minutos
  return correo;
}

// Qué puede hacer esta persona
function rolDe_(correo) {
  const ss = RED();
  const hospitales = leer_(ss, "Hospitales");
  const superadmin = esSuperadmin_(correo);
  const administra = hospitales.filter(h => String(h.mail_admin).toLowerCase() === correo).map(h => h.codigo);
  const prof = leer_(ss, "Profesionales").find(p => String(p.mail_google).toLowerCase() === correo) || null;
  const relaciones = prof ? leer_(ss, "Profesional_Hospital").filter(x => String(x.mail_profesional).toLowerCase() === correo) : [];
  return {
    correo: correo,
    superadmin: superadmin,
    hospitales: superadmin ? hospitales.map(h => h.codigo) : administra,
    profesional: prof,
    activoEn: relaciones.filter(x => x.estado === "Activo").map(x => x.codigo_hospital),
    estadosProfesional: relaciones.map(x => x.estado)
  };
}

function exigirHospital_(rol, codigo) {
  if (rol.hospitales.indexOf(codigo) < 0) throw new Error("sin-permiso");
}

function textoFecha_(f) {
  return f ? Utilities.formatDate(new Date(f), "America/Argentina/Buenos_Aires", "yyyy-MM-dd") : "";
}

// =========================================================
// Entrada única: doPost con accion "panel"
// =========================================================
function panel_(d) {
  const correo = correoVerificado_(d.token);
  const rol = rolDe_(correo);
  const quien = correo;

  switch (d.op) {
    case "sesion": return sesion_(rol);

    // ----- Administración (administrador o superadministrador) -----
    case "hospital": exigirHospital_(rol, d.hospital); return datosHospital_(d.hospital, rol);
    case "validar": {
      exigirHospital_(rol, d.hospital);
      const p = profPorId_(d.id);
      if (d.resultado === "Validado") marcarValidado_(p, quien); else marcarNoCoincide_(p, quien);
      return { ok: true };
    }
    case "aprobar": {
      exigirHospital_(rol, d.hospital);
      const p = profPorId_(d.id);
      if (p.validacion_estado !== "Validado") throw new Error("sin-validar");
      aprobarEnHospital_(p, hospitalPorCodigo_(d.hospital), quien);
      return { ok: true };
    }
    case "estadoEnHospital": { // Activo / Inactivo / Rechazado, solo en ese hospital
      exigirHospital_(rol, d.hospital);
      if (["Activo", "Inactivo", "Rechazado"].indexOf(d.estado) < 0) throw new Error("error");
      const p = profPorId_(d.id);
      if (d.estado === "Activo" && p.validacion_estado !== "Validado") throw new Error("sin-validar");
      const ss = RED();
      const ph = leer_(ss, "Profesional_Hospital").find(x => x.mail_profesional === p.mail_google && x.codigo_hospital === d.hospital);
      if (ph) actualizar_(ss, "Profesional_Hospital", ph._fila, { estado: d.estado, fecha_decision: new Date(), aprobado_por: quien });
      return { ok: true };
    }
    case "lugarDe": { // el administrador puede corregir la disponibilidad de alguien de su hospital
      exigirHospital_(rol, d.hospital);
      const p = profPorId_(d.id);
      guardarDisponibilidad_(p.mail_google, { tiene_lugar: d.tieneLugar ? "Sí" : "No" }, "panel: " + quien);
      return { ok: true };
    }
    case "cerrarPedido": {
      const ss = PED();
      const ped = leer_(ss, "Pedidos").find(x => x.id_interno === d.pedido);
      if (!ped) throw new Error("error");
      exigirHospital_(rol, ped.codigo_hospital);
      cerrarPedido_(ped, quien);
      return { ok: true };
    }

    // ----- Publicidad (solo superadministrador, ver Publicidad.gs) -----
    case "banners": exigirSuperadmin_(rol); return bannersAdmin_();
    case "guardarBanner": exigirSuperadmin_(rol); return guardarBanner_(d, quien);
    case "activarBanner": exigirSuperadmin_(rol); return activarBanner_(d.id, d.activa);

    // ----- Profesional -----
    case "miDisponibilidad": {
      if (!rol.profesional) throw new Error("sin-permiso");
      guardarDisponibilidad_(rol.profesional.mail_google, {
        tiene_lugar: d.tieneLugar ? "Sí" : "No",
        dias_por_semana: d.tieneLugar ? d.dias || "" : "",
        turnos_por_semana: d.tieneLugar ? d.turnos || "" : "",
        duracion_turno: d.tieneLugar ? d.duracion || "" : ""
      }, "web");
      return sesion_(rolDe_(correo));
    }
    case "cerrarMiPedido": {
      if (!rol.profesional) throw new Error("sin-permiso");
      const ss = PED();
      const ped = leer_(ss, "Pedidos").find(x => x.id_interno === d.pedido && String(x.profesional_actual) === String(rol.profesional.id));
      if (!ped) throw new Error("sin-permiso");
      cerrarPedido_(ped, quien);
      return sesion_(rolDe_(correo));
    }
  }
  throw new Error("error");
}

// Lo que ve cada persona al entrar
function sesion_(rol) {
  const hospitales = leer_(RED(), "Hospitales");
  const r = {
    correo: rol.correo,
    superadmin: rol.superadmin,
    hospitales: hospitales.filter(h => rol.hospitales.indexOf(h.codigo) >= 0)
      .map(h => ({ codigo: h.codigo, nombre: h.nombre, estado: h.estado, admin: h.mail_admin })),
    profesional: null
  };
  const props = PropertiesService.getScriptProperties();
  // Enlace del formulario de alta, para que los administradores inviten profesionales
  if (rol.hospitales.length) {
    try { r.formularioAlta = FormApp.openById(props.getProperty("ID_FORMULARIO")).getPublishedUrl(); } catch (e) { r.formularioAlta = ""; }
  }
  // Atajos solo para superadministradores
  if (rol.superadmin) {
    r.herramientas = [
      ["Planilla de la red (hospitales, profesionales, configuración)", "https://docs.google.com/spreadsheets/d/" + props.getProperty("ID_PLANILLA_RED") + "/edit"],
      ["Planilla de pedidos (datos de pacientes)", "https://docs.google.com/spreadsheets/d/" + props.getProperty("ID_PLANILLA_PEDIDOS") + "/edit"],
      ["Editar el formulario de alta", "https://docs.google.com/forms/d/" + props.getProperty("ID_FORMULARIO") + "/edit"],
      ["Carpeta del proyecto en Drive", "https://drive.google.com/drive/folders/" + props.getProperty("ID_CARPETA")],
      ["Servidor (Apps Script)", "https://script.google.com/d/" + ScriptApp.getScriptId() + "/edit"],
      ["Código del sitio (GitHub)", "https://github.com/espaciobaume/red-de-profesionales"]
    ].map(x => ({ texto: x[0], url: x[1] }));
  }
  if (rol.profesional && rol.activoEn.length) {
    const p = rol.profesional;
    const disp = ultimaDisponibilidad_(p.mail_google) || {};
    const pedidos = leer_(PED(), "Pedidos").filter(x => String(x.profesional_actual) === String(p.id));
    r.profesional = {
      nombre: p.nombre, comoSeMuestra: p.como_se_muestra,
      hospitales: hospitales.filter(h => rol.activoEn.indexOf(h.codigo) >= 0).map(h => h.nombre),
      disponibilidad: {
        tieneLugar: disp.tiene_lugar === "Sí", dias: disp.dias_por_semana || "", turnos: disp.turnos_por_semana || "",
        duracion: disp.duracion_turno || "", actualizado: textoFecha_(disp.actualizado),
        origen: disp.origen || ""
      },
      // El teléfono del paciente solo se ve si el pedido fue aceptado
      pacientes: pedidos.map(x => ({
        id: x.id_interno, numero: String(x.numero), nombre: x.nombre, estado: x.estado,
        whatsapp: x.estado === "Aceptado" ? formatoTel_(x.whatsapp) : "", fecha: textoFecha_(x.ultimo_cambio),
        enlace: x.estado !== "Aceptado" && x.estado !== "Cerrado" && x.token_profesional ? urlApp_() + "?t=" + x.token_profesional + "&a=" : ""
      })).reverse()
    };
  } else if (rol.profesional) {
    r.estadoProfesional = rol.estadosProfesional.indexOf("Pendiente") >= 0 ? "Pendiente" : "Inactivo";
  }
  return r;
}

// Todo lo de un hospital para su administrador
function datosHospital_(codigo) {
  const ss = RED();
  const relaciones = leer_(ss, "Profesional_Hospital").filter(x => x.codigo_hospital === codigo);
  const profs = leer_(ss, "Profesionales");
  const lista = relaciones.map(rel => {
    const p = profs.find(x => x.mail_google === rel.mail_profesional);
    if (!p) return null;
    const disp = ultimaDisponibilidad_(p.mail_google) || {};
    return {
      id: String(p.id), nombre: p.nombre, comoSeMuestra: p.como_se_muestra, tipo: p.tipo,
      dni: String(p.dni), matricula: String(p.matricula_provincial || p.matricula_nacional || ""),
      provincia: p.provincia_matricula, correo: p.mail_google,
      validacion: p.validacion_estado, validacionFecha: textoFecha_(p.validacion_fecha), validadoPor: p.validado_por,
      matriculaDigital: p.matricula_digital || "",
      estado: rel.estado, pedidoEl: textoFecha_(rel.fecha_pedido),
      tieneLugar: disp.tiene_lugar === "Sí", lugarActualizado: textoFecha_(disp.actualizado)
    };
  }).filter(Boolean);

  const todos = profs.reduce((m, p) => { m[String(p.id)] = p.nombre + " · " + (p.como_se_muestra || p.tipo); return m; }, {});
  const pedidos = leer_(PED(), "Pedidos").filter(x => x.codigo_hospital === codigo).map(x => ({
    id: x.id_interno, numero: String(x.numero), paciente: x.nombre, tipo: x.tipo_buscado, estado: x.estado,
    profesional: todos[String(x.profesional_actual)] || "", fecha: textoFecha_(x.ultimo_cambio)
  })).reverse();

  return {
    codigo: codigo,
    pendientes: lista.filter(x => x.estado === "Pendiente"),
    profesionales: lista.filter(x => x.estado !== "Pendiente"),
    pedidos: pedidos,
    urlBuscar: String(config_("url_sitio", "")) + "/buscar.html?h=" + codigo
  };
}

function profPorId_(id) {
  const p = buscarProfesional_(id);
  if (!p) throw new Error("error");
  return p;
}

function hospitalPorCodigo_(codigo) {
  return leer_(RED(), "Hospitales").find(h => h.codigo === codigo);
}

function guardarDisponibilidad_(correo, datos, origen) {
  agregar_(RED(), "Disponibilidad", Object.assign({ mail_profesional: correo, origen: origen, actualizado: new Date() }, datos));
}

function cerrarPedido_(ped, quien) {
  const ss = PED();
  actualizar_(ss, "Pedidos", ped._fila, { estado: "Cerrado", ultimo_cambio: new Date(), vence: "", token_profesional: "" });
  agregar_(ss, "Movimientos", { fecha: new Date(), id_interno: ped.id_interno, accion: "Cerrado",
    de: String(ped.profesional_actual || ""), a: "", hecho_por: quien });
}
