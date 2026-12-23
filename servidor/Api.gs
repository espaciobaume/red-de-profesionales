/* =========================================================
   Red de Profesionales · API (Fase 1)

   Se publica como "Aplicación web" desde Apps Script.
   - doPost: lo usa el sitio (buscar profesionales, crear pedidos, ver estados).
   - doGet:  lo usan los links de los mails a profesionales
             ("Lo tomo", "No puedo, pasalo a otro", "Lo paso a alguien que conozco").
   - alRecibirAlta: se dispara sola cuando un profesional completa el formulario.

   Reglas de privacidad que cumple este archivo:
   - Nunca devuelve al sitio DNI ni teléfonos.
   - El teléfono del paciente se muestra al profesional recién cuando toca "Lo tomo".
   - No escribe datos personales en los registros (Logger).
   ========================================================= */

const RED = () => SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("ID_PLANILLA_RED"));
const PED = () => SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("ID_PLANILLA_PEDIDOS"));

// Columnas que se agregaron después de crear las planillas
const COLUMNAS_EXTRA = {
  Pedidos: ["token_profesional", "profesional_anterior"],
  Profesionales: ["validacion_token", "link_edicion", "matricula_digital", "token_semanal"],
  Publicidad: ["contacto", "precio_ars", "estado_pago", "link_pago", "clics", "actualizado"]
};

// Superadministradores: ven y administran TODOS los hospitales y profesionales.
// Reciben copia de cada aviso al administrador y pueden usar todos sus botones.
// Para sumar a alguien más, agregá su correo de Google a esta lista.
const SUPERADMINS = ["juliocincarboneux@gmail.com"];

function esSuperadmin_(mail) {
  return SUPERADMINS.indexOf(String(mail || "").toLowerCase()) >= 0;
}

// A quién le llegan los avisos de un hospital: su administrador + los superadministradores
function destinatariosAdmin_(h) {
  return [h && h.mail_admin].concat(SUPERADMINS).filter((m, i, a) => m && a.indexOf(m) === i).join(",");
}

// Buscador público de profesionales del Ministerio de Salud (solapa REFEPS)
const URL_REFEPS = "https://sisa.msal.gov.ar/sisa/#sisa";

// ---------------------------------------------------------
// Ayudas para leer y escribir las pestañas como listas de objetos
// ---------------------------------------------------------
function hoja_(ss, nombre) {
  const h = ss.getSheetByName(nombre);
  if (!h) throw new Error("Falta la pestaña " + nombre);
  const extra = COLUMNAS_EXTRA[nombre];
  if (extra) {
    const enc = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0];
    extra.filter(c => enc.indexOf(c) < 0).forEach(c => {
      h.getRange(1, h.getLastColumn() + 1).setValue(c).setFontWeight("bold");
    });
  }
  return h;
}

function leer_(ss, nombre) {
  const h = hoja_(ss, nombre);
  const datos = h.getDataRange().getValues();
  const enc = datos.shift();
  return datos.map((fila, i) => {
    const o = { _fila: i + 2 };
    enc.forEach((c, j) => { o[c] = fila[j]; });
    return o;
  });
}

function agregar_(ss, nombre, obj) {
  const h = hoja_(ss, nombre);
  const enc = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0];
  h.appendRow(enc.map(c => (c in obj ? obj[c] : "")));
}

function actualizar_(ss, nombre, fila, cambios) {
  const h = hoja_(ss, nombre);
  const enc = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0];
  Object.keys(cambios).forEach(c => {
    const j = enc.indexOf(c);
    if (j >= 0) h.getRange(fila, j + 1).setValue(cambios[c]);
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function config_(clave, porDefecto) {
  const f = leer_(RED(), "Configuracion").find(x => x.clave === clave);
  return f && f.valor !== "" ? f.valor : porDefecto;
}

function tokenLargo_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 40);
}

function urlApp_() {
  return ScriptApp.getService().getUrl();
}

// ---------------------------------------------------------
// Datos de profesionales
// ---------------------------------------------------------
function nombreProfesional_(p) {
  return String(p.nombre + " " + (p.apellido || "")).trim() + " · " + (p.como_se_muestra || p.tipo);
}

function ultimaDisponibilidad_(mail) {
  const filas = leer_(RED(), "Disponibilidad").filter(d => d.mail_profesional === mail);
  return filas.length ? filas[filas.length - 1] : null;
}

// Profesionales que el paciente puede ver: activos en ese hospital,
// con matrícula validada, del tipo pedido y con lugar.
function profesionalesConLugar_(hospital, tipo) {
  const ss = RED();
  const activos = leer_(ss, "Profesional_Hospital")
    .filter(r => r.codigo_hospital === hospital && r.estado === "Activo")
    .map(r => r.mail_profesional);
  return leer_(ss, "Profesionales").filter(p =>
    activos.indexOf(p.mail_google) >= 0 &&
    p.validacion_estado === "Validado" &&
    p.tipo === tipo &&
    (ultimaDisponibilidad_(p.mail_google) || {}).tiene_lugar === "Sí");
}

function buscarProfesional_(id) {
  return leer_(RED(), "Profesionales").find(p => String(p.id) === String(id)) || null;
}

// =========================================================
// doPost: lo que pide el sitio
// =========================================================
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    switch (d.accion) {
      case "hospital": return json_(apiHospital_(d.codigo));
      case "tipos": return json_(apiTipos_());
      case "profesionales": return json_(apiProfesionales_(d.hospital, d.tipo));
      case "crearPedido": return json_(apiCrearPedido_(d));
      case "estadoPedido": return json_(apiEstadoPedido_(d));
      case "panel": return json_(panel_(d)); // ver Panel.gs
      case "banners": return json_(apiBanners_(d.pagina)); // ver Publicidad.gs
      case "clicBanner": return json_(apiClicBanner_(d.id));
      case "contactoPublicidad": return json_(apiContactoPublicidad_(d));
      default: return json_({ error: "accion-desconocida" });
    }
  } catch (err) {
    Logger.log("Error en doPost: " + err.message); // sin datos personales
    const conocidos = ["bloqueado", "sesion-vencida", "sin-permiso", "sin-validar", "datos-incompletos"];
    const m = String(err.message || "");
    return json_({ error: conocidos.indexOf(m) >= 0 || m.indexOf("faltan: ") === 0 ? m : "error" });
  }
}

function apiHospital_(codigo) {
  const h = leer_(RED(), "Hospitales").find(x => x.codigo === codigo);
  return h ? { codigo: h.codigo, nombre: h.nombre, estado: h.estado } : null;
}

function apiTipos_() {
  return leer_(RED(), "Tipos").filter(t => t.visible_para_paciente === "Sí")
    .map(t => ({ tipo: t.tipo, explicacion: t.explicacion_para_paciente }));
}

// Solo lo que el paciente puede ver: nunca teléfono, mail ni DNI
function apiProfesionales_(hospital, tipo) {
  return profesionalesConLugar_(hospital, tipo).map(p => ({
    id: String(p.id),
    nombre: String(p.nombre + " " + (p.apellido || "")).trim(),
    comoSeMuestra: p.como_se_muestra || p.tipo,
    modalidad: p.modalidad,
    zona: p.zona || p.direccion || "",
    edades: p.edades,
    foto: p.foto || ""
  }));
}

function apiCrearPedido_(d) {
  // Validaciones del lado del servidor (además de las del sitio)
  const dni = String(d.dni || "").replace(/\D/g, "");
  const tel = String(d.whatsapp || "").replace(/\D/g, "");
  if (!d.nombre || dni.length < 7 || dni.length > 8 || tel.length < 10 || !d.consentimiento) {
    throw new Error("datos-incompletos");
  }
  const hospital = apiHospital_(d.hospital);
  if (!hospital || hospital.estado !== "Activo") throw new Error("hospital-inactivo");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = PED();
    const pedidos = leer_(ss, "Pedidos");

    // Número de 4 cifras que no se repite entre los pedidos abiertos del hospital
    const usados = pedidos.filter(p => p.codigo_hospital === d.hospital && p.estado !== "Cerrado")
      .map(p => String(p.numero));
    let numero;
    do { numero = String(1000 + Math.floor(Math.random() * 9000)); } while (usados.indexOf(numero) >= 0);

    const ahora = new Date();
    const prof = d.profesionalId ? buscarProfesional_(d.profesionalId) : null;
    const horas = Number(config_("plazo_respuesta_horas", 24));
    const pedido = {
      id_interno: Utilities.getUuid(),
      numero: numero,
      link_secreto: tokenLargo_(),
      codigo_hospital: d.hospital,
      tipo_buscado: d.tipo,
      nombre: d.nombre,
      dni: dni,
      whatsapp: tel,
      mail: d.mail || "",
      consentimiento_fecha: ahora,
      estado: prof ? "Esperando" : "Sin asignar",
      profesional_actual: prof ? String(prof.id) : "",
      vence: prof ? new Date(ahora.getTime() + horas * 3600 * 1000) : "",
      intentos: prof ? 1 : 0,
      ultimo_cambio: ahora,
      token_profesional: prof ? tokenLargo_() : ""
    };
    agregar_(ss, "Pedidos", pedido);
    agregar_(ss, "Movimientos", {
      fecha: ahora, id_interno: pedido.id_interno, accion: "Enviado",
      de: "Paciente", a: prof ? String(prof.id) : "Sin asignar", hecho_por: "Paciente"
    });

    // Avisos
    if (prof) avisarPedidoNuevo_(prof, pedido, hospital);
    else avisarAdminSinAsignar_(pedido, hospital);
    avisarPaciente_(pedido, "enviado", prof);

    return { numero: numero, token: pedido.link_secreto };
  } finally {
    lock.releaseLock();
  }
}

// Seguimiento: por link secreto, o por DNI + número (con freno a los intentos)
function apiEstadoPedido_(d) {
  const ss = PED();
  let p = null;
  if (d.token) {
    p = leer_(ss, "Pedidos").find(x => x.link_secreto === d.token);
  } else {
    const clave = "dni:" + String(d.dni || "").replace(/\D/g, "");
    controlarIntentos_(clave);
    p = leer_(ss, "Pedidos").find(x =>
      String(x.dni) === String(d.dni).replace(/\D/g, "") && String(x.numero) === String(d.numero));
    if (!p) { sumarIntento_(clave); return null; }
  }
  if (!p) return null;

  // El link deja de andar un tiempo después del cierre
  if (p.estado === "Cerrado" && p.ultimo_cambio) {
    const dias = Number(config_("link_seguimiento_dias", 30));
    if (new Date() - new Date(p.ultimo_cambio) > dias * 86400000) return null;
  }

  const prof = p.profesional_actual ? buscarProfesional_(p.profesional_actual) : null;
  const ant = p.profesional_anterior ? buscarProfesional_(p.profesional_anterior) : null;
  return {
    estado: p.estado,
    profesional: prof ? nombreProfesional_(prof) : "",
    profesionalAnterior: ant ? String(ant.nombre + " " + (ant.apellido || "")).trim() : "",
    ultimoCambio: Utilities.formatDate(new Date(p.ultimo_cambio), "America/Argentina/Buenos_Aires", "yyyy-MM-dd")
  };
}

function controlarIntentos_(clave) {
  const f = leer_(PED(), "Intentos").find(x => x.clave === clave);
  if (f && f.bloqueado_hasta && new Date(f.bloqueado_hasta) > new Date()) throw new Error("bloqueado");
}

function sumarIntento_(clave) {
  const ss = PED();
  const f = leer_(ss, "Intentos").find(x => x.clave === clave);
  if (!f) { agregar_(ss, "Intentos", { clave: clave, intentos: 1, bloqueado_hasta: "" }); return; }
  const n = Number(f.intentos || 0) + 1;
  actualizar_(ss, "Intentos", f._fila, {
    intentos: n >= 5 ? 0 : n,
    bloqueado_hasta: n >= 5 ? new Date(Date.now() + 15 * 60000) : ""
  });
}

// =========================================================
// doGet: links de los mails a profesionales
// =========================================================
function doGet(e) {
  const q = e.parameter || {};
  if (!q.a) return json_({ ok: true, servicio: "Red de Profesionales" });

  // Links del mail al administrador: validar matrícula y aprobar
  if (["validado", "nocoincide", "aprobar"].indexOf(q.a) >= 0) return validacion_(q);

  // Respuesta a la pregunta semanal "¿Tenés lugar esta semana?" (ver Relojes.gs)
  if (q.a === "lugar") return respuestaSemanal_(q);

  const ss = PED();
  const p = leer_(ss, "Pedidos").find(x => x.token_profesional && x.token_profesional === q.t);
  if (!p) return pagina_("Este enlace ya no funciona", "<p>Puede que el pedido ya haya pasado a otra persona o esté cerrado. No tenés que hacer nada.</p>");
  const prof = buscarProfesional_(p.profesional_actual);
  if (!prof) return pagina_("Este enlace ya no funciona", "<p>No tenés que hacer nada.</p>");
  const hospital = apiHospital_(p.codigo_hospital);

  if (q.a === "tomo") {
    if (p.estado !== "Aceptado") {
      actualizar_(ss, "Pedidos", p._fila, { estado: "Aceptado", ultimo_cambio: new Date(), vence: "" });
      agregar_(ss, "Movimientos", { fecha: new Date(), id_interno: p.id_interno, accion: "Aceptado",
        de: String(prof.id), a: String(prof.id), hecho_por: String(prof.id) });
      avisarPaciente_(p, "aceptado", prof);
    }
    // Recién acá se muestra el teléfono del paciente
    return pagina_("Gracias. El paciente queda con vos.",
      "<p>Para contactar a <strong>" + esc_(p.nombre) + "</strong>:</p>" +
      "<p style='font-size:1.6rem'><strong>WhatsApp " + esc_(formatoTel_(p.whatsapp)) + "</strong></p>" +
      "<p>Te pedimos que le escribas dentro de las próximas 24 horas.</p>");
  }

  if (q.a === "no") {
    pasarAlSiguiente_(p, prof, hospital, "Rechazado", null);
    return pagina_("Listo, lo pasamos a otro profesional.", "<p>Gracias por avisar. No tenés que hacer nada más.</p>");
  }

  if (q.a === "colegas") {
    const colegas = profesionalesConLugar_(p.codigo_hospital, p.tipo_buscado)
      .filter(c => String(c.id) !== String(prof.id));
    if (!colegas.length) {
      return pagina_("Ahora no hay colegas con lugar",
        "<p>No hay otros profesionales de " + esc_(p.tipo_buscado) + " con lugar esta semana.</p>" +
        boton_("No puedo, pasalo a otro", urlApp_() + "?a=no&t=" + q.t));
    }
    return pagina_("¿A quién se lo pasás?",
      "<p>Estos profesionales de " + esc_(p.tipo_buscado) + " tienen lugar esta semana:</p>" +
      colegas.map(c => boton_(nombreProfesional_(c), urlApp_() + "?a=derivar&t=" + q.t + "&c=" + c.id)).join(""));
  }

  if (q.a === "derivar") {
    const colega = buscarProfesional_(q.c);
    if (!colega) return pagina_("No encontramos a esa persona", "<p>Volvé al correo y probá de nuevo.</p>");
    pasarAlSiguiente_(p, prof, hospital, "Derivado a colega", colega);
    return pagina_("Listo, se lo pasamos a " + esc_(nombreProfesional_(colega)) + ".",
      "<p>Le avisamos ahora. Tiene que aceptarlo. No tenés que hacer nada más.</p>");
  }

  return pagina_("Este enlace no es válido", "<p>No tenés que hacer nada.</p>");
}

// Pasa el pedido al siguiente con lugar (o a un colega elegido)
function pasarAlSiguiente_(p, profAnterior, hospital, accion, elegido) {
  const ss = PED();
  const yaProbados = leer_(ss, "Movimientos").filter(m => m.id_interno === p.id_interno).map(m => String(m.a));
  const siguiente = elegido || profesionalesConLugar_(p.codigo_hospital, p.tipo_buscado)
    .find(c => yaProbados.indexOf(String(c.id)) < 0);
  const ahora = new Date();
  const horas = Number(config_("plazo_respuesta_horas", 24));

  agregar_(ss, "Movimientos", { fecha: ahora, id_interno: p.id_interno, accion: accion,
    de: profAnterior ? String(profAnterior.id) : "", a: siguiente ? String(siguiente.id) : "Sin asignar",
    hecho_por: profAnterior ? String(profAnterior.id) : "Sistema" });

  if (siguiente) {
    const token = tokenLargo_();
    actualizar_(ss, "Pedidos", p._fila, {
      estado: "Reasignando", profesional_anterior: profAnterior ? String(profAnterior.id) : "",
      profesional_actual: String(siguiente.id), token_profesional: token,
      vence: new Date(ahora.getTime() + horas * 3600 * 1000),
      intentos: Number(p.intentos || 0) + 1, ultimo_cambio: ahora
    });
    p.token_profesional = token;
    avisarPedidoNuevo_(siguiente, p, hospital, elegido ? profAnterior : null);
  } else {
    actualizar_(ss, "Pedidos", p._fila, {
      estado: "Sin asignar", profesional_anterior: profAnterior ? String(profAnterior.id) : "",
      profesional_actual: "", token_profesional: "", vence: "", ultimo_cambio: ahora
    });
    avisarAdminSinAsignar_(p, hospital);
  }
}

// =========================================================
// Alta de profesionales (formulario)
// =========================================================
// Se corre UNA vez para que el formulario avise al servidor en cada alta.
function activarAltas() {
  const id = PropertiesService.getScriptProperties().getProperty("ID_FORMULARIO");
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "alRecibirAlta")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("alRecibirAlta").forForm(id).onFormSubmit().create();
  Logger.log("Altas activadas");
}

function alRecibirAlta(e) {
  const r = e.response;
  const resp = {};
  r.getItemResponses().forEach(ir => { resp[ir.getItem().getTitle()] = ir.getResponse(); });
  const mail = r.getRespondentEmail();
  const ss = RED();
  const ahora = new Date();
  const lista = v => Array.isArray(v) ? v.join(", ") : (v || "");

  // Captura opcional de la Matrícula Digital (pregunta "Subir archivos" agregada a mano en el formulario)
  const archivos = resp["Captura de tu Matrícula Digital (opcional)"];
  const matriculaDigital = Array.isArray(archivos) && archivos.length
    ? "https://drive.google.com/file/d/" + archivos[0] + "/view" : "";

  // Cada alta o edición vuelve a "Pendiente de validación" con un link nuevo
  const datos = {
    mail_google: mail,
    nombre: resp["Nombre y apellido"],
    dni: String(resp["DNI"] || "").replace(/\D/g, ""),
    tipo: resp["Profesión"],
    como_se_muestra: resp["¿Cómo querés que aparezca tu profesión?"],
    matricula_provincial: resp["Número de matrícula"],
    provincia_matricula: resp["Provincia de la matrícula"],
    edades: lista(resp["¿A quiénes atendés?"]),
    modalidad: resp["Modalidad"],
    direccion: resp["Lugar de atención"] || "",
    zona: resp["Lugar de atención"] || "",
    cobertura: lista(resp["¿Cómo atendés?"]),
    whatsapp: String(resp["Tu WhatsApp"] || "").replace(/\D/g, ""),
    mail_contacto: mail,
    consentimiento: ahora,
    validacion_estado: "Pendiente de validación",
    validacion_motivo: "",
    validacion_token: tokenLargo_(),
    link_edicion: r.getEditResponseUrl(),
    matricula_digital: matriculaDigital
  };

  const existente = leer_(ss, "Profesionales").find(p => p.mail_google === mail);
  if (existente) {
    actualizar_(ss, "Profesionales", existente._fila, datos);
  } else {
    agregar_(ss, "Profesionales", Object.assign({
      id: "P" + Utilities.getUuid().slice(0, 8), fecha_alta: ahora, plan: "Gratis", plan_estado: "Activo"
    }, datos));
    // Sin respuesta a la pregunta semanal = sin lugar
    agregar_(ss, "Disponibilidad", { mail_profesional: mail, tiene_lugar: "No", origen: "alta", actualizado: ahora });
  }

  // Una fila por hospital elegido (Pendiente) y un mail a cada administrador
  const hospitales = leer_(ss, "Hospitales");
  const yaPedidos = leer_(ss, "Profesional_Hospital").filter(x => x.mail_profesional === mail);
  [].concat(resp["¿En qué hospital o hospitales querés sumarte?"] || []).forEach(nombreH => {
    const h = hospitales.find(x => x.nombre === nombreH);
    if (!h) return;
    if (!yaPedidos.some(x => x.codigo_hospital === h.codigo)) {
      agregar_(ss, "Profesional_Hospital", { mail_profesional: mail, codigo_hospital: h.codigo,
        estado: "Pendiente", fecha_pedido: ahora });
    }
    avisarAdminValidar_(h, datos); // siempre llega al menos a los superadministradores
  });
}

// Mail al administrador: datos para copiar, botón al buscador y dos botones de respuesta
function avisarAdminValidar_(h, d) {
  const base = urlApp_() + "?v=" + d.validacion_token + "&h=" + h.codigo + "&a=";
  const fila = (k, v) => "<tr><td style='padding:6px 12px 6px 0;color:#454b54'>" + k +
    "</td><td style='padding:6px 0;font-size:20px'><strong>" + esc_(v) + "</strong></td></tr>";
  MailApp.sendEmail({
    to: destinatariosAdmin_(h),
    subject: d.nombre + " quiere sumarse a la red: verificá su matrícula",
    htmlBody: plantilla_(d.nombre + " quiere sumarse a la red",
      "<p><strong>" + esc_(d.nombre + " · " + d.como_se_muestra) + "</strong> pidió sumarse a la red del " +
      esc_(h.nombre) + ". Antes de aprobarlo, verificá su matrícula. Lleva unos 30 segundos.</p>" +
      "<table style='font-size:17px;margin:12px 0'>" +
      fila("DNI", d.dni) + fila("Matrícula", d.matricula_provincial) +
      fila("Provincia", d.provincia_matricula) + fila("Profesión", d.tipo) + "</table>" +
      (d.matricula_digital
        ? "<p>Subió una captura de su Matrícula Digital de Mi Argentina: <a href='" + d.matricula_digital + "'>ver la captura</a>. Igual verificala en el buscador.</p>"
        : "<p>No subió captura de la Matrícula Digital.</p>") +
      "<p><strong>Paso 1.</strong> Abrí el buscador, entrá en la solapa <strong>REFEPS</strong> y buscá por el DNI.</p>" +
      boton_("Abrir el buscador del Ministerio", URL_REFEPS) +
      "<p><strong>Paso 2.</strong> Si aparece con la matrícula habilitada y los datos coinciden, tocá:</p>" +
      boton_("Validado", base + "validado") +
      "<p>Si no aparece o algo no coincide:</p>" +
      boton_("No coincide", base + "nocoincide"))
  });
}

// Lo que pasa al tocar los botones del mail al administrador
function validacion_(q) {
  const ss = RED();
  const p = leer_(ss, "Profesionales").find(x => x.validacion_token && x.validacion_token === q.v);
  if (!p) return pagina_("Este enlace ya no funciona", "<p>Puede que ya lo hayas usado, o que el profesional haya corregido sus datos (en ese caso te llegó un correo nuevo).</p>");
  const h = leer_(ss, "Hospitales").find(x => x.codigo === q.h);
  if (!h) return pagina_("Este enlace no es válido", "<p>No tenés que hacer nada.</p>");
  const nombre = p.nombre + " · " + p.como_se_muestra;
  const ahora = new Date();

  const quien = h.mail_admin || SUPERADMINS[0]; // desde el correo no sabemos quién tocó el botón

  if (q.a === "validado") {
    marcarValidado_(p, quien);
    return pagina_("Listo, la matrícula quedó validada.",
      "<p>¿Aprobás a <strong>" + esc_(nombre) + "</strong> en la red del " + esc_(h.nombre) + "?</p>" +
      boton_("Sí, aprobar", urlApp_() + "?v=" + q.v + "&h=" + h.codigo + "&a=aprobar") +
      "<p>Si preferís esperar, podés cerrar esta página. El correo sigue sirviendo.</p>");
  }

  if (q.a === "aprobar") {
    if (p.validacion_estado !== "Validado") return pagina_("Primero hay que validar la matrícula", "<p>Volvé al correo y tocá Validado.</p>");
    aprobarEnHospital_(p, h, quien);
    return pagina_("Listo, " + String(p.nombre).split(" ")[0] + " ya es parte de la red.", "<p>Le avisamos por correo electrónico. No tenés que hacer nada más.</p>");
  }

  if (q.a === "nocoincide") {
    marcarNoCoincide_(p, quien);
    return pagina_("Listo, le avisamos que revise sus datos.", "<p>Si los corrige, te llega un correo nuevo para verificar.</p>");
  }
}

// ---------- Acciones de validación (las usan el correo y el panel) ----------
function marcarValidado_(p, quien) {
  if (p.validacion_estado === "Validado") return;
  const ahora = new Date();
  const revalidar = new Date(ahora); revalidar.setMonth(revalidar.getMonth() + Number(config_("revalidar_matricula_meses", 12)));
  actualizar_(RED(), "Profesionales", p._fila, { validacion_estado: "Validado", validacion_motivo: "",
    validacion_fecha: ahora, validacion_metodo: "Manual (buscador REFEPS)", validado_por: quien, revalidar_el: revalidar });
  p.validacion_estado = "Validado";
}

function aprobarEnHospital_(p, h, quien) {
  const ss = RED();
  const ph = leer_(ss, "Profesional_Hospital").find(x => x.mail_profesional === p.mail_google && x.codigo_hospital === h.codigo);
  if (!ph || ph.estado === "Activo") return;
  actualizar_(ss, "Profesional_Hospital", ph._fila, { estado: "Activo", fecha_decision: new Date(), aprobado_por: quien });
  MailApp.sendEmail({
    to: p.mail_contacto || p.mail_google,
    subject: "Ya sos parte de la red",
    htmlBody: plantilla_("¡Te damos la bienvenida a la red del " + h.nombre + ", " + String(p.nombre).split(" ")[0] + "!",
      "<p>Verificamos tu matrícula y ya sos parte de la red.</p>" +
      "<p>Los lunes te vamos a preguntar si tenés lugar para pacientes nuevos. Mientras no respondas, no te mandamos pacientes.</p>")
  });
}

function marcarNoCoincide_(p, quien) {
  actualizar_(RED(), "Profesionales", p._fila, { validacion_estado: "No coincide",
    validacion_motivo: "No figura en REFEPS o los datos no coinciden", validacion_fecha: new Date(),
    validacion_metodo: "Manual (buscador REFEPS)", validado_por: quien, validacion_token: "" });
  MailApp.sendEmail({
    to: p.mail_contacto || p.mail_google,
    subject: "Revisá los datos de tu matrícula",
    htmlBody: plantilla_("Hola, " + String(p.nombre).split(" ")[0] + ".",
      "<p>No pudimos verificar tu matrícula en el registro del Ministerio de Salud (REFEPS).</p>" +
      "<p>Revisá que tu <strong>DNI</strong>, tu <strong>número de matrícula</strong> y la <strong>provincia</strong> estén bien escritos.</p>" +
      (p.link_edicion ? boton_("Corregir mis datos", p.link_edicion) : "") +
      "<p>Si están bien, puede que tu matrícula no esté cargada en REFEPS. En ese caso, consultá en tu colegio profesional.</p>")
  });
}

// Se corre UNA vez: deja las opciones del formulario solo en español
function actualizarFormulario() {
  const form = FormApp.openById(PropertiesService.getScriptProperties().getProperty("ID_FORMULARIO"));
  form.getItems(FormApp.ItemType.MULTIPLE_CHOICE).forEach(it => {
    if (it.getTitle() === "Modalidad") {
      it.asMultipleChoiceItem().setChoiceValues(["Presencial", "A distancia (videollamada)", "Presencial y a distancia"]);
    }
  });
  Logger.log("Formulario actualizado");
}

// =========================================================
// Mails (respaldo de WhatsApp, que se suma en el paso 5)
// =========================================================
function esc_(t) {
  return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatoTel_(t) {
  t = String(t);
  return t.length === 10 ? t.slice(0, 4) + " " + t.slice(4, 6) + "-" + t.slice(6) : t;
}

function boton_(texto, url) {
  return "<p style='margin:16px 0'><a href='" + url + "' style='display:inline-block;padding:14px 22px;" +
    "background:#1d4e89;color:#ffffff;border-radius:10px;font-size:18px;font-weight:bold;text-decoration:none'>" +
    esc_(texto) + "</a></p>";
}

function plantilla_(titulo, cuerpo) {
  return "<div style='font-family:Arial,sans-serif;font-size:18px;line-height:1.5;color:#1c1f24;max-width:560px'>" +
    "<h1 style='font-size:24px'>" + esc_(titulo) + "</h1>" + cuerpo +
    "<p style='color:#454b54;font-size:15px;margin-top:32px'>Red de Profesionales</p></div>";
}

function pagina_(titulo, cuerpo) {
  return HtmlService.createHtmlOutput(
    "<!DOCTYPE html><html lang='es-AR'><head><meta name='viewport' content='width=device-width, initial-scale=1'>" +
    "<title>" + esc_(titulo) + "</title></head><body style='margin:0;padding:24px'>" +
    plantilla_(titulo, cuerpo) + "</body></html>")
    .setTitle(titulo)
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function avisarPedidoNuevo_(prof, pedido, hospital, colegaQueDeriva) {
  const base = urlApp_() + "?t=" + pedido.token_profesional + "&a=";
  const asunto = colegaQueDeriva
    ? String(colegaQueDeriva.nombre) + " te pasó un pedido"
    : "Tenés un pedido nuevo";
  const intro = colegaQueDeriva
    ? "<p>" + esc_(colegaQueDeriva.nombre) + " te pasó un pedido de la red del " + esc_(hospital.nombre) + ".</p>"
    : "<p>Tenés un pedido nuevo de la red del " + esc_(hospital.nombre) + ".</p>";
  MailApp.sendEmail({
    to: prof.mail_contacto || prof.mail_google,
    subject: asunto,
    htmlBody: plantilla_("Hola, " + String(prof.nombre).split(" ")[0] + ".",
      intro + "<p>Paciente: <strong>" + esc_(pedido.nombre) + "</strong>. Pedido " + esc_(pedido.numero) + ".</p>" +
      "<p>¿Lo podés tomar? Si no respondés en 24 horas, se lo pasamos a otro profesional.</p>" +
      boton_("Lo tomo", base + "tomo") +
      boton_("No puedo, pasalo a otro", base + "no") +
      (colegaQueDeriva ? "" : boton_("Lo paso a alguien que conozco", base + "colegas")))
  });
}

function avisarPaciente_(pedido, momento, prof) {
  if (!pedido.mail) return; // el aviso principal va por WhatsApp (paso 5)
  const sitio = String(config_("url_sitio", ""));
  const link = sitio ? boton_("Ver cómo va mi pedido", sitio + "/pedido.html?t=" + pedido.link_secreto) : "";
  const nombre = String(pedido.nombre).split(" ")[0];
  const quien = prof ? nombreProfesional_(prof) : "";
  const textos = {
    enviado: ["Recibimos tu pedido", prof
      ? "<p>Recibimos tu pedido para " + esc_(quien) + ". Te va a contactar en las próximas 24 horas.</p>"
      : "<p>Recibimos tu pedido. Apenas un profesional tenga lugar, te avisamos.</p>"],
    aceptado: ["Ya tenés profesional", "<p>" + esc_(quien) + " aceptó tu pedido y te va a contactar pronto.</p>"],
    buscando: ["Seguimos buscando", "<p>Seguimos buscando un profesional para vos. Te avisamos apenas lo tengamos.</p>"]
  };
  const t = textos[momento];
  MailApp.sendEmail({
    to: pedido.mail,
    subject: t[0],
    htmlBody: plantilla_("Hola, " + nombre + ".", t[1] +
      "<p>Tu número de pedido es: <strong style='font-size:28px;letter-spacing:8px'>" +
      esc_(String(pedido.numero).split("").join(" ")) + "</strong></p>" +
      "<p><strong>No tenés que hacer nada más.</strong></p>" + link)
  });
}

function avisarAdminSinAsignar_(pedido, hospital) {
  const h = leer_(RED(), "Hospitales").find(x => x.codigo === hospital.codigo);
  MailApp.sendEmail({
    to: destinatariosAdmin_(h),
    subject: "Un pedido quedó sin asignar",
    htmlBody: plantilla_("Un pedido quedó sin asignar",
      "<p>El pedido " + esc_(pedido.numero) + " (" + esc_(pedido.tipo_buscado) +
      ") no tiene profesionales con lugar. Queda pendiente hasta que alguien tenga lugar.</p>")
  });
}
