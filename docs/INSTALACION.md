# Instalación paso a paso

Vamos de a poco. Cada paso dice qué hacés vos y qué queda listo.

## Paso 1 · Drive, planillas y formulario

Ya hecho por Claude (22/12/2026) en juliocincarboneux@gmail.com:

- La carpeta **Red de Profesionales**, con sus 6 subcarpetas.
- **RDP · Red**, con 13 pestañas y los datos iniciales.
- **RDP · Pedidos**, vacía, para los datos de pacientes. No la compartas con nadie.

Falta el formulario, que solo se puede crear desde Apps Script (unos 5 minutos):

1. Entrá a <https://script.google.com> con juliocincarboneux@gmail.com y tocá **Nuevo proyecto**.
2. Arriba a la izquierda, cambiá "Proyecto sin título" por **RDP · API**.
3. Borrá lo que hay en `Código.gs`, pegá todo el contenido de `servidor/Instalar.gs` y tocá **Guardar**.
4. En la lista de funciones elegí **instalar** y tocá **Ejecutar**.
5. Aceptá los permisos: **Revisar permisos**, elegí tu cuenta y, si aparece "Google no verificó esta app", tocá **Configuración avanzada** y después **Ir a RDP · API**. Por último, **Permitir**.
6. Abajo, en **Registro de ejecución**, aparecen los dos links del formulario.

## Paso 2 · Encender la API (10 minutos)

1. En el mismo proyecto **RDP · API**, tocá el **+** al lado de "Archivos", elegí **Secuencia de comandos** y llamalo **Api**.
2. Pegá todo el contenido de `servidor/Api.gs` y tocá **Guardar**.
3. Elegí la función **activarAltas** y tocá **Ejecutar**. Aceptá los permisos nuevos (mail y activadores). Así, cada alta del formulario llega sola a la planilla.
4. Arriba a la derecha tocá **Implementar → Nueva implementación**.
5. En el engranaje elegí **Aplicación web**, y completá:
   - Descripción: `API v1`
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
6. Tocá **Implementar**, aceptá los permisos y copiá la **URL de la aplicación web** (termina en `/exec`). Pasásela a Claude.

"Cualquier persona" no expone la planilla: la API solo devuelve lo que el código permite (nunca DNI ni teléfonos).

## Paso 3 · Repositorio en GitHub

1. Entrá a <https://github.com/new> con la cuenta **espaciobaume**.
2. Nombre: `red-de-profesionales`. Dejalo en **Public** y tocá **Create repository**.
3. Tocá **uploading an existing file**, arrastrá todo el contenido de esta carpeta y tocá **Commit changes**.
4. Andá a **Settings → Pages**, en **Branch** elegí `main` y `/ (root)`, y tocá **Save**.
5. En 1 o 2 minutos el sitio queda en `https://espaciobaume.github.io/red-de-profesionales/`.

## Actualizar la API cuando cambia `Api.gs`

1. En el proyecto **RDP · API**, abrí `Api.gs`, borrá todo, pegá la versión nueva y tocá **Guardar**.
2. Tocá **Implementar → Gestionar implementaciones**, después el **lápiz** (editar).
3. En **Versión**, elegí **Nueva versión** y tocá **Implementar**.

La dirección `/exec` no cambia, así que el sitio no hay que tocarlo.

## Validación de matrícula (MVP)

Cada alta le llega por mail al administrador del hospital (`mail_admin` en **Hospitales**) con el DNI, la matrícula y la provincia, un botón al buscador del Ministerio (solapa REFEPS) y dos botones:

- **Validado**: guarda la fecha, el método y quién validó. Después ofrece **Sí, aprobar**, que activa al profesional en ese hospital y le manda la bienvenida.
- **No coincide**: le avisa al profesional qué revisar, con un botón para corregir su formulario. Si lo corrige, llega un mail nuevo para verificar.

Nadie aparece para los pacientes hasta que su matrícula está validada y su alta, aprobada.

### Captura de la Matrícula Digital (pregunta agregada a mano)

Google no deja crear preguntas para subir archivos desde código, así que esta va a mano:

1. Abrí el formulario en modo edición y tocá **+** (Agregar pregunta).
2. Título exacto: `Captura de tu Matrícula Digital (opcional)`
3. Tipo: **Subir archivos**. Aceptá el aviso.
4. Activá **Permitir solo tipos de archivo específicos** y marcá **Imagen** y **PDF**. Cantidad máxima: **1**. Tamaño máximo: **10 MB**.
5. Descripción: `Si tenés la app Mi Argentina, entrá en Salud → Matrícula Digital y sacale una captura. Nos ayuda a verificar tu matrícula más rápido.`
6. Dejala **no obligatoria**.

## Para probar sin esperar

En **Disponibilidad**, cambiá `No` por `Sí` en `tiene_lugar` (hasta que esté la pregunta semanal por WhatsApp).

## Superadministrador

`juliocincarboneux@gmail.com` es superadministrador (lista `SUPERADMINS` al principio de `Api.gs`):

- Recibe copia de todos los avisos de todos los hospitales: altas para validar y pedidos sin asignar.
- Puede usar todos los botones de esos correos (Validado, No coincide, Sí, aprobar) en cualquier hospital, tenga o no administrador.
- Cuando esté el panel con ingreso con Google, entra a todos los hospitales y profesionales.

Para sumar otro superadministrador, agregá su correo de Google a la lista y publicá una nueva versión.

## Panel con ingreso con Google

- Página: `panel.html` (también desde "Soy profesional → Ya soy parte: ingresar con Google").
- Servidor: `servidor/Panel.gs` (archivo aparte en el mismo proyecto de Apps Script).
- Antes de publicar la versión con el panel, ejecutá una vez la función **autorizarPanel** y aceptá el permiso para conectarse a servicios externos: el servidor lo usa para verificar con Google quién ingresa.
- El secreto del cliente de Google **no se usa**: solo hace falta el ID de cliente, que es público.

## Relojes automáticos (`servidor/Relojes.gs`)

- **Pedidos sin respuesta:** cada 15 minutos, si un profesional no respondió en 24 horas, el pedido pasa solo al siguiente con lugar. Se avisa al paciente ("Seguimos buscando") y a los administradores.
- **Pregunta semanal:** los lunes a las 9, cada profesional activo recibe "¿Tenés lugar esta semana?" con dos botones. Hasta que responde, figura sin lugar.
- Se activan una sola vez con la función **activarRelojes**.

## Publicidad de comerciantes (`servidor/Publicidad.gs`)

- Solo el superadministrador administra banners, desde el panel → pestaña **Publicidad**: cargar la imagen (se guarda en Drive, en "07 Publicidad"), texto alternativo, enlace, rubro, páginas, fechas, precio, estado del pago y link de pago de Mercado Pago.
- Se muestran al pie de Inicio, "Soy profesional" y el panel. Nunca en la búsqueda ni en el seguimiento del paciente.
- Se cuentan los clics, sin datos de quien hace clic.
- Los comercios piden anunciar desde `anunciar.html`; el pedido llega por correo a los superadministradores.

## Términos y privacidad

- `terminos.html` y `privacidad.html`, enlazadas desde el pie de todas las páginas.
- Completar en `js/config.js`: `RESPONSABLE_DATOS` (nombre de la persona responsable de la base) y `CONTACTO_PRIVACIDAD` (correo para consultas de privacidad).
- El borrado automático de datos de pacientes (180 días después del cierre) lo hace `borrarDatosVencidos` en Relojes.gs.
- Conviene que un abogado revise ambas páginas antes de lanzar.
