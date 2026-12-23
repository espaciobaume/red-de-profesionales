/* =========================================================
   Red de Profesionales · INSTALACIÓN (se corre UNA sola vez)

   Qué hace la función instalar():
   1. Usa la carpeta "Red de Profesionales" que ya está en tu Drive
      (o la crea, si IDS_EXISTENTES está vacío).
   2. Usa (o crea) dos planillas:
        - "RDP · Red"      → hospitales, profesionales, planes, conexiones, publicidad…
        - "RDP · Pedidos"  → datos de pacientes (sensibles). No se comparte con nadie.
   3. Crea el formulario "Sumarme a la Red de Profesionales" y lo conecta a "RDP · Red".
   4. Guarda los ID de todo en las propiedades del script (privadas).

   Si la corrés dos veces, NO duplica nada: avisa que ya está instalado.
   La carpeta y las planillas ya existen: esta función solo crea el formulario.
   ========================================================= */

// Nombres que se usan en todo el proyecto
const NOMBRES = {
  carpeta: "Red de Profesionales",
  subcarpetas: ["01 Base de datos", "02 Formularios", "03 Servidor", "04 QR", "05 Textos", "06 Documentos"],
  planillaRed: "RDP · Red",
  planillaPedidos: "RDP · Pedidos",
  formulario: "RDP · Sumarme a la red"
};

// ---------- Pestañas y columnas de "RDP · Red" ----------
const PESTANAS_RED = {
  Hospitales: ["codigo", "nombre", "localidad", "mail_admin", "estado", "link_qr", "fecha_alta"],

  Profesionales: [
    "id", "fecha_alta", "mail_google", "nombre", "apellido", "dni", "tipo", "como_se_muestra",
    "matricula_nacional", "matricula_provincial", "provincia_matricula",
    "edades", "trabaja_con", "modalidad", "direccion", "zona", "cobertura", "obras_sociales",
    "servicios", "idiomas", "titulo", "universidad", "posgrados", "bio", "foto", "redes",
    "whatsapp", "mail_contacto", "consentimiento",
    // Validación de matrícula (sección N)
    "validacion_estado", "validacion_motivo", "validacion_fecha", "validacion_metodo",
    "validado_por", "revalidar_el",
    // Plan (sección K). En Fase 1 todos quedan en "Gratis".
    "plan", "plan_estado", "plan_inicio", "plan_vence", "renovacion_automatica", "mp_suscripcion_id"
  ],

  Profesional_Hospital: ["mail_profesional", "codigo_hospital", "estado", "fecha_pedido", "fecha_decision", "aprobado_por"],

  Disponibilidad: ["mail_profesional", "tiene_lugar", "dias_por_semana", "turnos_por_semana",
                   "duracion_turno", "origen", "actualizado"],

  Tipos: ["tipo", "explicacion_para_paciente", "femenino", "masculino", "visible_para_paciente"],

  Configuracion: ["clave", "valor", "para_que_sirve"],

  Planes: ["plan", "meses", "descuento", "precio_ars", "activo"],

  Promos: ["nombre", "desde_mes_dia", "hasta_mes_dia", "descuento", "aplica_a", "activa"],

  Cobros: ["fecha", "mail_profesional", "plan", "monto_ars", "estado", "mp_pago_id"],

  Conexiones: ["servicio", "estado", "encendida", "fecha", "notas"],

  Publicidad: ["id", "anunciante", "imagen_url", "texto_alternativo", "texto", "link",
               "paginas", "desde", "hasta", "rubro", "activa"],

  Rubros_prohibidos: ["rubro", "motivo"],

  Ingresos_publicidad: ["mes", "fuente", "monto", "moneda", "fecha_cobro", "cuenta_destino", "notas"]
};

// ---------- Pestañas y columnas de "RDP · Pedidos" ----------
const PESTANAS_PEDIDOS = {
  Pedidos: ["id_interno", "numero", "link_secreto", "codigo_hospital", "tipo_buscado",
            "nombre", "dni", "whatsapp", "mail", "consentimiento_fecha", "estado",
            "profesional_actual", "vence", "intentos", "ultimo_cambio", "borrar_el"],
  Movimientos: ["fecha", "id_interno", "accion", "de", "a", "hecho_por"],
  // Para frenar a quien prueba números de pedido al azar
  Intentos: ["clave", "intentos", "bloqueado_hasta"]
};

// ---------- Datos iniciales ----------
const DATOS_INICIALES = {
  Hospitales: [
    ["belgrano", "Hospital de General Belgrano", "General Belgrano", "", "Activo", "", new Date()]
  ],

  // Misma lista cerrada en el formulario, el perfil y la búsqueda del paciente
  Tipos: [
    ["Psicología", "Para hablar de lo que te pasa y sentirte mejor.", "Psicóloga", "Psicólogo", "Sí"],
    ["Psiquiatría", "Médicos que pueden indicar medicación.", "Psiquiatra", "Psiquiatra", "Sí"],
    ["Psicopedagogía", "Para dificultades con el aprendizaje y la escuela.", "Psicopedagoga", "Psicopedagogo", "Sí"],
    ["Terapia ocupacional", "Para hacer las tareas de todos los días con más autonomía.", "Terapista ocupacional", "Terapista ocupacional", "Sí"],
    ["Fonoaudiología", "Para el habla, el lenguaje, la voz y la audición.", "Fonoaudióloga", "Fonoaudiólogo", "Sí"],
    ["Acompañamiento terapéutico", "Una persona que te acompaña en tu día a día.", "Acompañante terapéutica", "Acompañante terapéutico", "Sí"],
    ["Otra", "", "", "", "No"]
  ],

  Configuracion: [
    ["plazo_respuesta_horas", 24, "Horas que tiene un profesional para responder un pedido"],
    ["envio_semanal_dia", "lunes", "Día de la pregunta de disponibilidad"],
    ["envio_semanal_hora", 9, "Hora de la pregunta de disponibilidad"],
    ["borrar_datos_pedido_dias", 180, "Días después del cierre en que se borran DNI, teléfono y mail"],
    ["link_seguimiento_dias", 30, "Días después del cierre en que deja de andar el link de seguimiento"],
    ["revalidar_matricula_meses", 12, "Cada cuánto se vuelve a validar la matrícula"],
    ["cobro_activo", "No", "Fase 1: la red es gratis para todos"],
    ["precio_base_usd", 10, "Precio mensual de referencia en dólares"],
    ["dolar_referencia", 1655, "Dólar oficial Banco Nación usado para el precio en pesos"],
    ["precio_mes_ars", 16500, "Precio mensual en pesos (se recalcula cada 3 meses)"],
    ["actualizar_precio_cada_meses", 3, ""],
    ["aviso_cambio_precio_dias", 15, "Anticipación del aviso de cambio de precio"],
    ["prueba_gratis_dias", 30, "Prueba gratis para profesionales nuevos"],
    ["dias_para_regularizar_pago", 3, "Antes de pausar el perfil si falla un pago"]
  ],

  // Los descuentos se cambian acá, sin tocar código
  Planes: [
    ["3 meses", 3, 0, 49500, "Sí"],
    ["6 meses", 6, 0.05, 94000, "Sí"],
    ["12 meses", 12, 0.10, 178000, "Sí"]
  ],

  // Se activan y desactivan solas por fecha (mes-día, todos los años)
  Promos: [
    ["Día del Psicólogo", "09-22", "10-13", 0.15, "Todos los planes, altas y renovaciones", "Sí"],
    ["Día del Médico", "11-12", "12-03", 0.15, "Todos los planes, altas y renovaciones", "No"]
  ],

  Conexiones: [
    ["WhatsApp (API de Meta)", "Sin conectar", "No", new Date(), "Claves en Propiedades del script"],
    ["Cloudflare Worker (respuestas de WhatsApp)", "Sin conectar", "No", new Date(), ""],
    ["Mercado Pago (suscripciones)", "Sin conectar", "No", new Date(), "Primero en modo prueba (sandbox)"],
    ["Google AdSense", "Sin conectar", "No", new Date(), "Google paga por transferencia. Completar cuenta bancaria y conciliar en Ingresos_publicidad"],
    ["SISA / REFEPS", "Sin conectar", "No", new Date(), "Mientras tanto, validación manual en el buscador público"],
    ["Google Calendar", "Sin conectar", "No", new Date(), "Solo lectura de libre/ocupado"]
  ],

  Rubros_prohibidos: [
    ["Medicamentos", "No se promocionan medicamentos de ningún tipo"],
    ["Tratamientos milagrosos", "Promesas de cura o resultados garantizados"],
    ["Suplementos con promesas de salud", ""],
    ["Pseudoterapias sin aval científico", "Contradicen la ética profesional"],
    ["Apuestas y juegos de azar", ""],
    ["Alcohol y tabaco", ""],
    ["Préstamos y créditos rápidos", "Público en situación vulnerable"],
    ["Contenido para adultos", ""]
  ]
};

const PROVINCIAS = [
  "Buenos Aires", "Ciudad de Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes",
  "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén",
  "Río Negro", "Salta", "San Juan", "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero",
  "Tierra del Fuego", "Tucumán", "Matrícula nacional"
];

// Carpeta y planillas que Claude ya creó en tu Drive (22/12/2026).
// Si algún día replicás el proyecto en otra cuenta, dejá estos ID vacíos ("")
// y la función crea todo de cero.
const IDS_EXISTENTES = {
  carpeta: "1k9gXc0vvVnzxKnsozI7fdSTD8BeHTvOz",
  formularios: "1A40M5wbR7GPpSg3R6ESvCGocJdQuXXXi",
  servidor: "1k5mokolSO8vYHoNMrUw8zhEl-ZKJGuZc",
  qr: "1nY67Z6svZ09kDIEGXT0Kd28pr795-zvL",
  planillaRed: "1-rxKNhekP6Cdoo_HG38Han07_5mMRvQYEbKnfSTRoJE",
  planillaPedidos: "1eduEamfHRXgYPXF74tfFdpHVRV8vHDrhR8YIIpq9X5U"
};

// =========================================================
function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("ID_FORMULARIO")) {
    Logger.log("Ya estaba instalado. Formulario: " +
      FormApp.openById(props.getProperty("ID_FORMULARIO")).getPublishedUrl());
    return;
  }

  let carpeta, carpetaForm, carpetaServidor, carpetaQr, red, pedidos;

  if (IDS_EXISTENTES.planillaRed) {
    // Caso normal: usa lo que ya está en tu Drive
    carpeta = DriveApp.getFolderById(IDS_EXISTENTES.carpeta);
    carpetaForm = DriveApp.getFolderById(IDS_EXISTENTES.formularios);
    carpetaServidor = DriveApp.getFolderById(IDS_EXISTENTES.servidor);
    carpetaQr = DriveApp.getFolderById(IDS_EXISTENTES.qr);
    red = SpreadsheetApp.openById(IDS_EXISTENTES.planillaRed);
    pedidos = SpreadsheetApp.openById(IDS_EXISTENTES.planillaPedidos);
  } else {
    // Instalación desde cero (por ejemplo, en otra cuenta)
    carpeta = DriveApp.createFolder(NOMBRES.carpeta);
    const sub = {};
    NOMBRES.subcarpetas.forEach(n => { sub[n] = carpeta.createFolder(n); });
    carpetaForm = sub["02 Formularios"];
    carpetaServidor = sub["03 Servidor"];
    carpetaQr = sub["04 QR"];
    red = crearPlanilla_(NOMBRES.planillaRed, PESTANAS_RED, sub["01 Base de datos"]);
    pedidos = crearPlanilla_(NOMBRES.planillaPedidos, PESTANAS_PEDIDOS, sub["01 Base de datos"]);
    cargarDatosIniciales_(red);
  }

  // Formulario de alta
  const form = crearFormulario_(red, carpetaForm);

  // Mover este proyecto de Apps Script a "03 Servidor" (si se puede)
  try { DriveApp.getFileById(ScriptApp.getScriptId()).moveTo(carpetaServidor); } catch (e) {}

  // Guardar los ID (privados)
  props.setProperties({
    ID_CARPETA: carpeta.getId(),
    ID_CARPETA_QR: carpetaQr.getId(),
    ID_PLANILLA_RED: red.getId(),
    ID_PLANILLA_PEDIDOS: pedidos.getId(),
    ID_FORMULARIO: form.getId()
  });

  Logger.log("LISTO");
  Logger.log("Formulario para profesionales: " + form.getPublishedUrl());
  Logger.log("Formulario (editar): " + form.getEditUrl());
}

// Crea una planilla con sus pestañas y encabezados en negrita y fijos
function crearPlanilla_(nombre, pestanas, carpeta) {
  const ss = SpreadsheetApp.create(nombre);
  const nombres = Object.keys(pestanas);
  nombres.forEach((p, i) => {
    const hoja = i === 0 ? ss.getSheets()[0].setName(p) : ss.insertSheet(p);
    const cols = pestanas[p];
    hoja.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold").setBackground("#e8edf3");
    hoja.setFrozenRows(1);
  });
  DriveApp.getFileById(ss.getId()).moveTo(carpeta);
  return ss;
}

function cargarDatosIniciales_(ss) {
  Object.keys(DATOS_INICIALES).forEach(p => {
    const filas = DATOS_INICIALES[p];
    const hoja = ss.getSheetByName(p);
    // Se completan las filas al ancho de la pestaña
    const ancho = hoja.getLastColumn();
    const completas = filas.map(f => f.concat(new Array(Math.max(0, ancho - f.length)).fill("")));
    hoja.getRange(2, 1, completas.length, ancho).setValues(completas);
  });
}

// Formulario de alta: lo mínimo, en lenguaje simple (secciones B y N)
function crearFormulario_(red, carpeta) {
  const form = FormApp.create(NOMBRES.formulario);
  form.setTitle("Sumarme a la Red de Profesionales");
  form.setDescription(
    "Una red de profesionales de salud mental que recibe pacientes derivados por el hospital. " +
    "Completarlo lleva unos 5 minutos.\n\n" +
    "Antes de sumarte verificamos tu matrícula. Después, quien administra la red del hospital aprueba tu ingreso. " +
    "Te avisamos por WhatsApp.");
  form.setConfirmationMessage(
    "¡Gracias! Recibimos tus datos. Vamos a verificar tu matrícula y te avisamos por WhatsApp. No tenés que hacer nada más.");
  form.setAllowResponseEdits(true);
  form.setProgressBar(false);

  // El mail de Google se toma de la cuenta con la que completa el formulario:
  // es el mismo que después va a usar para ingresar. Así no hay errores de tipeo.
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); }
  catch (e) { form.setCollectEmail(true); }

  // Hospitales activos (hoy: Belgrano)
  const hospitales = red.getSheetByName("Hospitales").getDataRange().getValues().slice(1)
    .filter(f => f[4] === "Activo").map(f => f[1]);
  form.addCheckboxItem().setTitle("¿En qué hospital o hospitales querés sumarte?")
    .setHelpText("Podés elegir más de uno.").setChoiceValues(hospitales).setRequired(true);

  form.addTextItem().setTitle("Nombre y apellido").setRequired(true);

  form.addTextItem().setTitle("DNI").setHelpText("Solo los números, sin puntos. Lo usamos solo para verificar tu matrícula.")
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().setHelpText("Escribí 7 u 8 números, sin puntos.")
      .requireTextMatchesPattern("^[0-9]{7,8}$").build());

  const tipos = red.getSheetByName("Tipos").getDataRange().getValues().slice(1).map(f => f[0]);
  form.addListItem().setTitle("Profesión").setChoiceValues(tipos).setRequired(true);

  form.addTextItem().setTitle("¿Cómo querés que aparezca tu profesión?")
    .setHelpText("Por ejemplo: Psicóloga, Psicólogo o Psicología. Así se va a ver al lado de tu nombre.")
    .setRequired(true);

  form.addTextItem().setTitle("Número de matrícula").setHelpText("Por ejemplo: 12345").setRequired(true);

  form.addListItem().setTitle("Provincia de la matrícula").setChoiceValues(PROVINCIAS).setRequired(true);

  form.addCheckboxItem().setTitle("¿A quiénes atendés?").setHelpText("Marcá todas las que correspondan.")
    .setChoiceValues(["Niñas y niños", "Adolescentes", "Adultos", "Adultos mayores"]).setRequired(true);

  form.addMultipleChoiceItem().setTitle("Modalidad")
    .setChoiceValues(["Presencial", "A distancia (videollamada)", "Presencial y a distancia"]).setRequired(true);

  form.addTextItem().setTitle("Lugar de atención")
    .setHelpText("Dirección o barrio. Dejalo vacío si atendés solo online.");

  form.addCheckboxItem().setTitle("¿Cómo atendés?")
    .setChoiceValues(["Particular", "Obras sociales y prepagas", "Arancel social"]).setRequired(true);

  form.addTextItem().setTitle("Tu WhatsApp").setHelpText("Con la característica. Por ejemplo: 2243 46-2995. No se lo mostramos a los pacientes.")
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().setHelpText("Escribí tu número con la característica, por ejemplo 2243 46-2995.")
      .requireTextMatchesPattern("^[0-9 ()+-]{8,20}$").build());

  form.addCheckboxItem().setTitle("Consentimiento").setRequired(true)
    .setChoiceValues(["Acepto que la red guarde estos datos, verifique mi matrícula y muestre mi nombre, profesión, modalidad y zona a los pacientes."]);

  // Las respuestas van a "RDP · Red" (pestaña nueva que crea Google)
  form.setDestination(FormApp.DestinationType.SPREADSHEET, red.getId());
  try { form.setPublished(true); } catch (e) {} // en cuentas con el modelo nuevo de publicación
  DriveApp.getFileById(form.getId()).moveTo(carpeta);
  return form;
}
