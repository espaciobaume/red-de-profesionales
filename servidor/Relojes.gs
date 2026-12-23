/* =========================================================
   Red de Profesionales · RELOJES (activadores por tiempo)

   - revisarVencidos (cada 15 minutos): si un profesional no respondió un pedido
     en 24 horas, el pedido pasa solo al siguiente con lugar. Se avisa al paciente
     ("Seguimos buscando") y a los administradores.
   - preguntaSemanal (lunes a las 9): a cada profesional activo le llega un correo
     "¿Tenés lugar para pacientes nuevos esta semana?" con dos botones.
     Hasta que responde, queda "sin lugar", así ningún paciente ve a alguien completo.

   - borrarDatosVencidos (todos los días a las 3): borra nombre, DNI, WhatsApp y correo
     de los pacientes cuyos pedidos están cerrados hace más de 180 días
     (se cambia en Configuracion → borrar_datos_pedido_dias). Queda solo la estadística.

   Se activan UNA vez con la función activarRelojes().
   ========================================================= */

function activarRelojes() {
  ScriptApp.getProjectTriggers()
    .filter(t => ["revisarVencidos", "preguntaSemanal", "borrarDatosVencidos"].indexOf(t.getHandlerFunction()) >= 0)
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("borrarDatosVencidos").timeBased().everyDays(1).atHour(3)
    .inTimezone("America/Argentina/Buenos_Aires").create();
  ScriptApp.newTrigger("revisarVencidos").timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger("preguntaSemanal").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(Number(config_("envio_semanal_hora", 9))).inTimezone("America/Argentina/Buenos_Aires").create();
  Logger.log("Relojes activados: pedidos vencidos cada 15 minutos, pregunta semanal los lunes y borrado de datos todos los días.");
}

// ---------------------------------------------------------
// Pedidos sin respuesta en 24 horas
// ---------------------------------------------------------
function revisarVencidos() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return; // otra ejecución está trabajando
  try {
    const ahora = new Date();
    const vencidos = leer_(PED(), "Pedidos").filter(p =>
      (p.estado === "Esperando" || p.estado === "Reasignando") && p.vence && new Date(p.vence) < ahora);
    vencidos.forEach(p => {
      const prof = buscarProfesional_(p.profesional_actual);
      const hospital = apiHospital_(p.codigo_hospital);
      pasarAlSiguiente_(p, prof, hospital, "Vencido (24 horas sin respuesta)", null);
      avisarPaciente_(p, "buscando", null);
      avisarAdminVencido_(p, prof, hospital);
    });
    if (vencidos.length) Logger.log("Pedidos vencidos reasignados: " + vencidos.length); // sin datos personales
  } finally {
    lock.releaseLock();
  }
}

function avisarAdminVencido_(p, prof, hospital) {
  const h = leer_(RED(), "Hospitales").find(x => x.codigo === hospital.codigo);
  const actual = leer_(PED(), "Pedidos").find(x => x.id_interno === p.id_interno) || {};
  const siguiente = actual.profesional_actual ? buscarProfesional_(actual.profesional_actual) : null;
  if (!siguiente) return; // si quedó sin asignar, ya salió el aviso "Un pedido quedó sin asignar"
  MailApp.sendEmail({
    to: destinatariosAdmin_(h),
    subject: "Un pedido pasó a otro profesional",
    htmlBody: plantilla_("Un pedido pasó a otro profesional",
      "<p>El pedido " + esc_(p.numero) + " no tuvo respuesta de " + esc_(prof ? nombreProfesional_(prof) : "el profesional") +
      " en 24 horas.</p>" +
      "<p>Se lo pasamos a <strong>" + esc_(nombreProfesional_(siguiente)) + "</strong>.</p>")
  });
}

// ---------------------------------------------------------
// Pregunta semanal de disponibilidad (por correo hasta que esté WhatsApp)
// ---------------------------------------------------------
function preguntaSemanal() {
  const ss = RED();
  const activos = leer_(ss, "Profesional_Hospital").filter(x => x.estado === "Activo").map(x => x.mail_profesional);
  const profs = leer_(ss, "Profesionales").filter(p => p.validacion_estado === "Validado" && activos.indexOf(p.mail_google) >= 0);
  profs.forEach(p => {
    const token = tokenLargo_();
    actualizar_(ss, "Profesionales", p._fila, { token_semanal: token });
    // Sin respuesta = sin lugar (así ningún paciente ve a alguien completo)
    guardarDisponibilidad_(p.mail_google, { tiene_lugar: "No" }, "pregunta semanal: sin respuesta todavía");
    const base = urlApp_() + "?a=lugar&k=" + token + "&d=";
    MailApp.sendEmail({
      to: p.mail_contacto || p.mail_google,
      subject: "¿Tenés lugar esta semana?",
      htmlBody: plantilla_("Hola, " + String(p.nombre).split(" ")[0] + ".",
        "<p>¿Tenés lugar para pacientes nuevos esta semana?</p>" +
        boton_("Sí, tengo lugar", base + "si") +
        boton_("No, no tengo lugar", base + "no") +
        "<p>Mientras no respondas, no te mostramos a los pacientes. Podés cambiar tu respuesta cuando quieras.</p>")
    });
  });
  Logger.log("Pregunta semanal enviada: " + profs.length);
}

function respuestaSemanal_(q) {
  const ss = RED();
  const p = leer_(ss, "Profesionales").find(x => x.token_semanal && x.token_semanal === q.k);
  if (!p) return pagina_("Este enlace ya no funciona", "<p>Puede que sea de una semana anterior. El lunes te llega uno nuevo.</p>");
  const si = q.d === "si";
  guardarDisponibilidad_(p.mail_google, { tiene_lugar: si ? "Sí" : "No" }, "correo semanal");
  const otra = urlApp_() + "?a=lugar&k=" + q.k + "&d=" + (si ? "no" : "si");
  return pagina_(si ? "Gracias. Esta semana te vamos a mostrar a los pacientes." : "Gracias. Esta semana no te vamos a mandar pacientes.",
    "<p>No tenés que hacer nada más.</p>" +
    "<p>¿Te equivocaste? <a href='" + otra + "'>" + (si ? "Cambiar a: no tengo lugar" : "Cambiar a: sí tengo lugar") + "</a></p>");
}

// ---------------------------------------------------------
// Borrado de datos de pacientes (política de privacidad)
// ---------------------------------------------------------
function borrarDatosVencidos() {
  const dias = Number(config_("borrar_datos_pedido_dias", 180));
  const limite = new Date(Date.now() - dias * 86400000);
  const ss = PED();
  let n = 0;
  leer_(ss, "Pedidos").forEach(p => {
    if (p.estado === "Cerrado" && p.ultimo_cambio && new Date(p.ultimo_cambio) < limite && p.dni !== "") {
      actualizar_(ss, "Pedidos", p._fila, { nombre: "Datos borrados", dni: "", whatsapp: "", mail: "",
        link_secreto: "", token_profesional: "", borrar_el: new Date() });
      n++;
    }
  });
  if (n) Logger.log("Pedidos con datos borrados: " + n);
}
