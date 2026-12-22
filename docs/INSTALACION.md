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

## Mientras no haya panel del administrador

Para probar con un profesional real, en **RDP · Red**:

- En **Profesionales**, poné `Validado` en `validacion_estado` (después de chequear la matrícula en sisa.msal.gov.ar).
- En **Profesional_Hospital**, cambiá `Pendiente` por `Activo`.
- En **Disponibilidad**, cambiá `No` por `Sí` en `tiene_lugar`.
- En **Hospitales**, completá `mail_admin` con el mail de quien administra la red.
