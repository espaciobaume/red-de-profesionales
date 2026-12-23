/* =========================================================
   Configuración del sitio.
   Acá NO van claves ni contraseñas: este archivo es público.
   ========================================================= */
window.RDP_CONFIG = {
  // Dirección de la API (Apps Script publicado como aplicación web).
  // Mientras esté vacía, el sitio funciona en "modo de prueba" con datos inventados.
  API_URL: "https://script.google.com/macros/s/AKfycbzSgOT8j7rTaRwlwTWfSWob66vG-0AyTPovQemU15bvfIzvMZEI7eDvFH0-F3SfrrvcnQ/exec",

  // Formulario de Google para que un profesional pida sumarse a la red.
  FORM_ALTA_URL: "https://docs.google.com/forms/d/e/1FAIpQLSflKg_FTUn1KZ_S8V8MtxHTQHVySCwP_KmI_N3YDi6-V4gORg/viewform",

  // ID de cliente de Google para el botón "Acceder con Google" (Fase 1, paso 3).
  GOOGLE_CLIENT_ID: "386347368477-mp1hjqgki07h2nl6rj4buh95hb7a6v05.apps.googleusercontent.com",

  // Mail de contacto de la red, que aparece en la ayuda.
  // Si queda vacío, la ayuda solo sugiere preguntar en el hospital.
  MAIL_AYUDA: "",

  // Responsable de la base de datos (aparece en la página de privacidad)
  RESPONSABLE_DATOS: "",
  CONTACTO_PRIVACIDAD: "",

  // Hospital que se usa si alguien entra sin el código del QR.
  HOSPITAL_POR_DEFECTO: "belgrano"
};
