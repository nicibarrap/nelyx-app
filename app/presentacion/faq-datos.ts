// Datos puros, sin "use client": separado de faq-landing.tsx para que
// page.tsx (server component) pueda importar este array y armar el JSON-LD
// de FAQPage. Un dato exportado desde un archivo "use client" llega al
// servidor como una referencia de cliente, no como el array real, así que
// no sirve ahí (ver PREGUNTAS.map is not a function en el build).
export const PREGUNTAS = [
  {
    pregunta: "¿Cuánto cuesta usar Nelyx?",
    respuesta:
      "El primer mes es gratis, sin tarjeta. Después tiene un plan mensual simple, sin contrato de permanencia — escríbenos por WhatsApp y te contamos el valor exacto para tu negocio.",
  },
  {
    pregunta: "¿Necesito instalar algo?",
    respuesta:
      "No. Nelyx funciona 100% en la nube desde el navegador de tu celular, tablet o computador — sin descargar nada ni requerir equipos especiales.",
  },
  {
    pregunta: "¿Mis datos están seguros?",
    respuesta:
      "Sí. Cada negocio ve solo su propia información, separada de la de otros negocios. Tú decides qué puede ver y hacer cada empleado con su propio acceso.",
  },
  {
    pregunta: "¿Puedo dar acceso a mis empleados?",
    respuesta:
      "Sí, con su propio PIN y permisos por módulo — por ejemplo, que puedan registrar ventas pero no ver los reportes.",
  },
  {
    pregunta: "¿Qué pasa si no me convence?",
    respuesta:
      "No hay contrato de permanencia. El primer mes es gratis para probarlo tranquilo, y puedes dejar de usarlo cuando quieras.",
  },
  {
    pregunta: "¿Funciona para mi tipo de negocio?",
    respuesta:
      "Sí — lo usan almacenes, botillerías, ferreterías y otros tipos de pyme y emprendimiento en Chile.",
  },
]
