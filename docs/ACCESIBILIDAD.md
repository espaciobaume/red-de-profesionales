# Accesibilidad: cómo se verifica

## Resultado de la última prueba (22/12/2026)

- **48 pantallas probadas y 0 errores** con axe-core 4.14 (WCAG 2.0, 2.1 y 2.2, niveles A y AA). Se probaron 12 pantallas en 4 tamaños: celular de 390 px, computadora de 1280 px, 320 px y zoom al 200 %.
- **Sin desplazamiento lateral** a 320 px ni con zoom al 200 %.
- **Teclado:** el pedido completo se hizo solo con Tab, Enter y Espacio. El foco siempre se ve (contorno naranja de 4 px). Al cambiar de paso, el foco va al título nuevo, así el lector de pantalla anuncia dónde está la persona.
- **Lo que lee un lector de pantalla en la confirmación:** el título "Listo, tu pedido fue enviado", el texto, el número de pedido dicho de a un número y el link "Ver cómo va mi pedido".

## Qué cumple cada pantalla

- Letra base de 18 px. Botones de 56 px de alto como mínimo. Casillas de 32 px.
- Contraste: el texto principal está en 16 a 1, el secundario en 9 a 1 y el botón principal en 8,6 a 1.
- Un paso por pantalla, con "Paso N de 3" y "Volver" visibles. Volver no borra lo escrito.
- Los errores aparecen al lado del campo, empiezan con la palabra "Atención" (no dependen solo del color) y el foco va al primer error.
- No hay límites de tiempo, animaciones, carruseles ni ventanas emergentes.
- Las páginas del paciente (buscar y seguimiento) no tienen publicidad ni scripts de terceros.

## Prueba con lector de pantalla real (10 minutos)

Desde el entorno de prueba no se puede usar VoiceOver ni TalkBack de verdad. Esta prueba la hacen personas.

**iPhone (VoiceOver):** Ajustes → Accesibilidad → VoiceOver → activar. Se desliza a la derecha para avanzar y se toca dos veces para elegir.

**Android (TalkBack):** Ajustes → Accesibilidad → TalkBack → activar. Se desliza a la derecha para avanzar y se toca dos veces para elegir.

Hay que poder hacer esto sin mirar la pantalla:

- [ ] Al abrir el inicio, se escucha "Red de Profesionales de salud mental".
- [ ] Cada opción se escucha con su explicación ("Busco un profesional. Si te mandaron del hospital").
- [ ] Al tocar Empezar, se escucha "¿Qué tipo de profesional buscás?".
- [ ] En el paso 2, cada botón dice a quién elige ("Quiero que me contacte Laura Gómez · Psicóloga").
- [ ] En el paso 3, cada campo dice su nombre y su ayuda.
- [ ] Si falta un dato, se escucha el error.
- [ ] El número de pedido se escucha de a un número.
- [ ] Con letra grande del sistema (Ajustes → Pantalla → Tamaño de letra al máximo), nada se corta.
