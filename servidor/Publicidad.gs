/* =========================================================
   Red de Profesionales · PUBLICIDAD (banners de comerciantes)

   - Los banners viven en la pestaña "Publicidad" de RDP · Red.
   - Solo el superadministrador los crea, edita, pausa y cobra (desde el panel).
   - Se muestran solo en: Inicio, "Soy profesional" y el panel.
     NUNCA en la búsqueda ni en el seguimiento del paciente.
   - No se carga nada de terceros: la imagen se guarda en tu Drive.
   - Se cuentan los clics (sin datos de quien hace clic) para mostrarle al anunciante.
   ========================================================= */

// Páginas donde puede ir un banner (las del paciente no están a propósito)
const PAGINAS_PUBLICIDAD = ["inicio", "profesional", "panel"];

// Rubros pensados para profesionales de la salud
const RUBROS_PERMITIDOS = ["Formación y cursos", "Insumos para consultorio", "Software de gestión",
  "Consultorios en alquiler", "Colegios y asociaciones profesionales", "Otro (revisado)"];

function hoyTexto_() {
  return Utilities.formatDate(new Date(), "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
}

function fechaTexto_(v) {
  if (!v) return "";
  if (v instanceof Date) return Utilities.formatDate(v, "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
  return String(v).slice(0, 10);
}

// ---------- Público: el sitio pide el banner de una página ----------
function apiBanners_(pagina) {
  if (PAGINAS_PUBLICIDAD.indexOf(pagina) < 0) return [];
  const hoy = hoyTexto_();
  return leer_(RED(), "Publicidad").filter(b =>
    b.activa === "Sí" &&
    String(b.paginas || "").split(",").map(x => x.trim()).indexOf(pagina) >= 0 &&
    (!b.desde || fechaTexto_(b.desde) <= hoy) &&
    (!b.hasta || fechaTexto_(b.hasta) >= hoy) &&
    b.imagen_url && b.texto_alternativo && b.link
  ).map(b => ({
    id: String(b.id), anunciante: b.anunciante, imagen: b.imagen_url,
    alt: b.texto_alternativo, texto: b.texto || "", link: b.link
  }));
}

// Un clic más (sin guardar nada de la persona)
function apiClicBanner_(id) {
  const ss = RED();
  const b = leer_(ss, "Publicidad").find(x => String(x.id) === String(id));
  if (b) actualizar_(ss, "Publicidad", b._fila, { clics: Number(b.clics || 0) + 1 });
  return { ok: true };
}

// Formulario "Quiero anunciar": le llega un correo a los superadministradores
function apiContactoPublicidad_(d) {
  if (d.sitioWeb) return { ok: true }; // campo trampa: lo completan los robots, no las personas
  const nombre = String(d.nombre || "").slice(0, 120).trim();
  const contacto = String(d.contacto || "").slice(0, 160).trim();
  const mensaje = String(d.mensaje || "").slice(0, 1500).trim();
  if (!nombre || !contacto) throw new Error("datos-incompletos");
  // Freno simple: hasta 20 consultas por hora en todo el sitio
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("contacto_pub") || 0);
  if (n >= 20) throw new Error("bloqueado");
  cache.put("contacto_pub", String(n + 1), 3600);
  MailApp.sendEmail({
    to: SUPERADMINS.join(","),
    subject: "Quieren anunciar en la red: " + nombre,
    htmlBody: plantilla_("Quieren anunciar en la red",
      "<p><strong>Nombre o comercio:</strong> " + esc_(nombre) + "</p>" +
      "<p><strong>Rubro:</strong> " + esc_(d.rubro || "") + "</p>" +
      "<p><strong>Cómo contactarlo:</strong> " + esc_(contacto) + "</p>" +
      (mensaje ? "<p><strong>Mensaje:</strong><br>" + esc_(mensaje).replace(/\n/g, "<br>") + "</p>" : "") +
      "<p>Para cargar el banner, entrá al panel → pestaña Publicidad.</p>")
  });
  return { ok: true };
}

// ---------- Superadministrador: administrar banners ----------
function exigirSuperadmin_(rol) {
  if (!rol.superadmin) throw new Error("sin-permiso");
}

function bannersAdmin_() {
  const hoy = hoyTexto_();
  return {
    rubros: RUBROS_PERMITIDOS,
    prohibidos: leer_(RED(), "Rubros_prohibidos").map(r => r.rubro).filter(Boolean),
    banners: leer_(RED(), "Publicidad").filter(b => b.id).map(b => {
      const desde = fechaTexto_(b.desde), hasta = fechaTexto_(b.hasta);
      let estado = "Activo";
      if (b.activa !== "Sí") estado = "Pausado";
      else if (hasta && hasta < hoy) estado = "Vencido";
      else if (desde && desde > hoy) estado = "Programado";
      return {
        id: String(b.id), anunciante: b.anunciante, contacto: b.contacto || "", rubro: b.rubro || "",
        imagen: b.imagen_url || "", alt: b.texto_alternativo || "", texto: b.texto || "", link: b.link || "",
        paginas: String(b.paginas || "").split(",").map(x => x.trim()).filter(Boolean),
        desde: desde, hasta: hasta, activa: b.activa === "Sí", estado: estado,
        precio: b.precio_ars || "", estadoPago: b.estado_pago || "Pendiente", linkPago: b.link_pago || "",
        clics: Number(b.clics || 0)
      };
    }).reverse()
  };
}

function guardarBanner_(d, quien) {
  const b = d.banner || {};
  // Validaciones: todo lo que hace falta para que el banner sea accesible y ético
  const faltan = [];
  if (!String(b.anunciante || "").trim()) faltan.push("anunciante");
  if (!String(b.alt || "").trim()) faltan.push("texto alternativo");
  if (!/^https:\/\//.test(String(b.link || ""))) faltan.push("enlace (tiene que empezar con https://)");
  if (RUBROS_PERMITIDOS.indexOf(b.rubro) < 0) faltan.push("rubro");
  if (!b.imagenBase64 && !String(b.imagen || "").trim()) faltan.push("imagen");
  const paginas = [].concat(b.paginas || []).filter(p => PAGINAS_PUBLICIDAD.indexOf(p) >= 0);
  if (!paginas.length) faltan.push("al menos una página");
  if (faltan.length) throw new Error("faltan: " + faltan.join(", "));

  // Imagen subida desde el panel: se guarda en Drive y se comparte solo para ver
  let imagen = String(b.imagen || "").trim();
  if (b.imagenBase64) {
    const tipo = String(b.imagenTipo || "image/png");
    if (["image/png", "image/jpeg", "image/webp", "image/gif"].indexOf(tipo) < 0) throw new Error("faltan: imagen en PNG, JPG o WEBP");
    const bytes = Utilities.base64Decode(b.imagenBase64);
    if (bytes.length > 1.5 * 1024 * 1024) throw new Error("faltan: una imagen de menos de 1,5 MB");
    const carpeta = carpetaPublicidad_();
    const archivo = carpeta.createFile(Utilities.newBlob(bytes, tipo, "banner-" + Date.now()));
    archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    imagen = "https://drive.google.com/thumbnail?id=" + archivo.getId() + "&sz=w1600";
  }

  const fila = {
    anunciante: String(b.anunciante).trim(), contacto: String(b.contacto || "").trim(), rubro: b.rubro,
    imagen_url: imagen, texto_alternativo: String(b.alt).trim(), texto: String(b.texto || "").slice(0, 140),
    link: String(b.link).trim(), paginas: paginas.join(", "),
    desde: b.desde || "", hasta: b.hasta || "", activa: b.activa === false ? "No" : "Sí",
    precio_ars: b.precio || "", estado_pago: b.estadoPago || "Pendiente", link_pago: String(b.linkPago || "").trim(),
    actualizado: new Date()
  };
  const ss = RED();
  const existente = b.id ? leer_(ss, "Publicidad").find(x => String(x.id) === String(b.id)) : null;
  if (existente) actualizar_(ss, "Publicidad", existente._fila, fila);
  else agregar_(ss, "Publicidad", Object.assign({ id: "B" + Utilities.getUuid().slice(0, 6), clics: 0 }, fila));
  return bannersAdmin_();
}

function activarBanner_(id, activa) {
  const ss = RED();
  const b = leer_(ss, "Publicidad").find(x => String(x.id) === String(id));
  if (!b) throw new Error("error");
  actualizar_(ss, "Publicidad", b._fila, { activa: activa ? "Sí" : "No", actualizado: new Date() });
  return bannersAdmin_();
}

// Carpeta "07 Publicidad" dentro del proyecto (se crea la primera vez)
function carpetaPublicidad_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("ID_CARPETA_PUBLICIDAD");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const raiz = DriveApp.getFolderById(props.getProperty("ID_CARPETA"));
  const c = raiz.createFolder("07 Publicidad");
  props.setProperty("ID_CARPETA_PUBLICIDAD", c.getId());
  return c;
}
