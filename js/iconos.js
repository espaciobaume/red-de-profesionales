/* =========================================================
   Íconos propios (líneas simples). Siempre van al lado de un texto
   y se marcan como decorativos (aria-hidden), así el lector de pantalla
   lee solo la palabra.
   ========================================================= */
(function () {
  const t = (d) => '<svg class="icono" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false" ' +
    'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";

  window.RDP_ICONOS = {
    // Tipos de profesional
    "Psicología": t('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>'),
    "Psiquiatría": t('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 8v6M9 11h6"/>'),
    "Psicopedagogía": t('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 8h6"/>'),
    "Terapia ocupacional": t('<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 13.5a1.5 1.5 0 0 1 2.4-1.8L8 15"/>'),
    "Fonoaudiología": t('<path d="M3 10v4M7 7v10M11 4v16M15 8v8M19 11v2"/>'),
    "Acompañamiento terapéutico": t('<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M14 15.5a5 5 0 0 1 8 4V21"/>'),
    "No sé": t('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>'),

    // Estados del pedido
    "Esperando": t('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    "Aceptado": t('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>'),
    "Reasignando": t('<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>'),
    "Sin asignar": t('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    "Cerrado": t('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),

    // Generales
    "Verificado": t('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    "Mensaje": t('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    "Gratis": t('<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zM12 7h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z"/>'),
    "Atencion": t('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>')
  };

  window.RDP_ICONO = (nombre) => window.RDP_ICONOS[nombre] || "";
})();
