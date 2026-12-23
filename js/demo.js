/* =========================================================
   Datos inventados para el modo de prueba.
   Se usan solo mientras RDP_CONFIG.API_URL esté vacío.
   Ninguna de estas personas existe.
   ========================================================= */
window.RDP_DEMO = {
  hospitales: {
    belgrano: { codigo: "belgrano", nombre: "Hospital de General Belgrano", estado: "Activo" },
    pila: { codigo: "pila", nombre: "Hospital de Pila", estado: "Inactivo" }
  },

  // Misma lista cerrada que el formulario de alta y el perfil.
  tipos: [
    { tipo: "Psicología", explicacion: "Para hablar de lo que te pasa y sentirte mejor." },
    { tipo: "Psiquiatría", explicacion: "Médicos que pueden indicar medicación." },
    { tipo: "Psicopedagogía", explicacion: "Para dificultades con el aprendizaje y la escuela." },
    { tipo: "Terapia ocupacional", explicacion: "Para hacer las tareas de todos los días con más autonomía." },
    { tipo: "Fonoaudiología", explicacion: "Para el habla, el lenguaje, la voz y la audición." },
    { tipo: "Acompañamiento terapéutico", explicacion: "Una persona que te acompaña en tu día a día." }
  ],

  profesionales: [
    { id: "p1", hospital: "belgrano", tipo: "Psicología", nombre: "Laura Gómez", comoSeMuestra: "Psicóloga",
      modalidad: "Presencial", zona: "Centro", edades: "Adultos y adolescentes", tieneLugar: true },
    { id: "p2", hospital: "belgrano", tipo: "Psicología", nombre: "Martín Ruiz", comoSeMuestra: "Psicólogo",
      modalidad: "Presencial y a distancia", zona: "Barrio Parque", edades: "Adultos", tieneLugar: true },
    { id: "p3", hospital: "belgrano", tipo: "Psicología", nombre: "Sofía Herrera", comoSeMuestra: "Psicóloga",
      modalidad: "A distancia", zona: "Atiende por videollamada", edades: "Niñas, niños y adolescentes", tieneLugar: false },
    { id: "p4", hospital: "belgrano", tipo: "Psicopedagogía", nombre: "Carla Medina", comoSeMuestra: "Psicopedagoga",
      modalidad: "Presencial", zona: "Centro", edades: "Niñas y niños", tieneLugar: true },
    { id: "p5", hospital: "belgrano", tipo: "Psiquiatría", nombre: "Diego Paredes", comoSeMuestra: "Psiquiatra",
      modalidad: "Presencial y a distancia", zona: "Centro", edades: "Adultos", tieneLugar: true }
  ],

  // Pedido de ejemplo para probar el seguimiento: DNI 30123456 y número 4217.
  pedidos: [
    { token: "demo-esperando", dni: "30123456", numero: "4217", estado: "Esperando",
      profesional: "Laura Gómez · Psicóloga", ultimoCambio: "2026-12-22" }
  ]
};
