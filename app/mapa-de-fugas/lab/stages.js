// Laboratorio: textos de las etapas. Editar aquí NO cambia la página real (../MapaDeFugas.jsx).
//
// Cómo está escrito cada etapa:
// - t: pregunta con sujeto claro, dirigida al dueño del negocio («¿Ven tu anuncio?», «¿Respondes a tiempo?»).
// - lose / win: tres frases que se leen como UNA historia, de corrido:
//     1. la situación del cliente (igual en las dos versiones)
//     2. el giro: «Pero…» cuando se pierde la venta, «Y…» cuando se gana
//     3. el desenlace: qué hace el cliente al final
// - r: lo que Manya revisa en el prediagnóstico (se muestra al marcar «Sí, me pasa»).
// - k: clave interna de la etapa (no se muestra; se usa para marcar fugas).

export const JOURNEY_LABELS = { reunion: 'En reunión', chat: 'Por chat', tienda: 'Tienda online' }

const VEN = {
  k: 'medios', t: '¿Ven tu anuncio?',
  lose: ['Alguien necesita tu producto', 'Pero tu campaña le llega a otro público', 'Para tu público objetivo, tu marca no existe'],
  win: ['Alguien necesita tu producto', 'Y tu anuncio aparece justo donde busca', 'Te tiene en cuenta cuando compara opciones'],
  r: 'Revisamos dónde inviertes, a quién le llegas y si tus campañas buscan visitas, consultas o compras.',
}

const INTERESA = {
  k: 'contenido', t: '¿Les interesa tu contenido?',
  lose: ['Tu cliente ve tu anuncio', 'Pero dice lo mismo que todos', 'Sigue de largo y no te recuerda'],
  win: ['Tu cliente ve tu anuncio', 'Y se reconoce en el problema que muestras', 'Piensa: «Esto es justo lo que necesito»'],
  r: 'Miramos qué dices, cómo lo cuentas y qué recuerda de ti alguien que recién te conoce.',
}

export const J = {
  reunion: [
    VEN,
    INTERESA,
    { k: 'contacto', t: '¿Te dejan sus datos?',
      lose: ['Le interesa lo que ofreces', 'Pero le pides sus datos antes de resolver su duda', 'Se va sin dejar su contacto'],
      win: ['Le interesa lo que ofreces', 'Y entiende qué gana al conversar contigo', 'Te deja sus datos o agenda una cita'],
      r: 'Recorremos el camino que sigue para contactarte y vemos dónde duda o abandona.' },
    { k: 'cita', t: '¿Llegan a la reunión?',
      lose: ['Pide una cita para resolver una duda', 'Pero pasa el día esperando tu respuesta', 'Cuando le escribes: «Ya elegí otro proveedor»'],
      win: ['Pide una cita para resolver una duda', 'Y le respondes a tiempo con lo que van a revisar', 'Llega a la reunión con sus preguntas listas'],
      r: 'Revisamos cuánto tarda la respuesta y qué recibe antes de la cita, incluso si la agendó por su cuenta.' },
    { k: 'reunion', t: '¿Tu reunión convence?',
      lose: ['Te cuenta lo que necesita', 'Pero solo escucha una lista de paquetes', 'Se despide con un «Déjame pensarlo»'],
      win: ['Te cuenta lo que necesita', 'Y ve cómo resolverías su problema', 'Te pregunta: «¿Cuándo empezamos?»'],
      r: 'Revisamos qué pregunta tu equipo, quién decide y con qué acuerdo termina la reunión.' },
    { k: 'seguimiento', t: '¿Haces buen seguimiento?',
      lose: ['Compara tu propuesta con otra', 'Pero solo recibe un «¿Alguna novedad?»', 'Firma con el otro proveedor'],
      win: ['Compara tu propuesta con otra', 'Y le aclaras justo lo que le preocupaba', 'Te pide el contrato'],
      r: 'Vemos cuándo retomas la conversación y si lo que envías le ayuda a decidir.' },
  ],
  chat: [
    VEN,
    INTERESA,
    { k: 'escriben', t: '¿Es fácil escribirte?',
      lose: ['Ve algo que le interesa', 'Pero no encuentra dónde preguntar', 'Sigue buscando en otro lado'],
      win: ['Ve algo que le interesa', 'Y te escribe desde lo que está viendo', 'Te pregunta por esa opción'],
      r: 'Revisamos desde dónde puede escribirte y cuántos pasos hay antes de su primera pregunta.' },
    { k: 'responden', t: '¿Respondes a tiempo?',
      lose: ['Te pregunta si llegas a su zona', 'Pero recibe un saludo y su duda sigue sin respuesta', 'Le escribe a otra tienda'],
      win: ['Te pregunta si llegas a su zona', 'Y le confirmas cuándo llegaría su pedido', 'Responde: «Perfecto, ¿cómo lo pido?»'],
      r: 'Medimos cuánto espera y si puede seguir la conversación sin repetir lo que ya explicó.' },
    { k: 'pedido', t: '¿Cierras el pedido?',
      lose: ['Te dice: «Lo quiero»', 'Pero tiene que volver a preguntar cuánto paga', 'El pedido queda en el aire'],
      win: ['Te dice: «Lo quiero»', 'Y ve el total y cómo confirmar', 'Hace el pedido'],
      r: 'Leemos la conversación desde que decide comprar hasta que puede confirmar su pedido.' },
    { k: 'retoman', t: '¿Retomas los chats?',
      lose: ['La conversación quedó en una duda', 'Pero le llega una oferta que no viene al caso', 'Deja tu mensaje en visto'],
      win: ['La conversación quedó en una duda', 'Y retomas justo lo que preguntó', 'Vuelve a hablarte de su pedido'],
      r: 'Revisamos qué conversación vale la pena retomar, cuándo y con qué respuesta.' },
  ],
  tienda: [
    VEN,
    INTERESA,
    { k: 'producto', t: '¿Saben qué elegir?',
      lose: ['Duda entre dos productos parecidos', 'Pero no ve en qué se diferencian', 'Busca orientación en otra tienda'],
      win: ['Duda entre dos productos parecidos', 'Y entiende cuál le sirve y por qué', 'Lo añade al carrito'],
      r: 'Revisamos qué información encuentra al comparar y qué preguntas siguen sin respuesta.' },
    { k: 'checkout', t: '¿Pasan al pago?',
      lose: ['Ya eligió lo que quiere comprar', 'Pero no sabe cuánto pagará en total', 'Abandona el carrito'],
      win: ['Ya eligió lo que quiere comprar', 'Y ve el total y cuándo llega su pedido', 'Continúa al pago'],
      r: 'Revisamos qué descubre recién en el carrito y qué le falta saber antes de pagar.' },
    { k: 'pago', t: '¿Logran pagar?',
      lose: ['Está a punto de pagar', 'Pero no sabe si el cobro pasó', 'Prefiere no arriesgarse a pagar dos veces'],
      win: ['Está a punto de pagar', 'Y entiende qué pasó y cómo seguir', 'Completa la compra'],
      r: 'Revisamos qué ocurre al momento de pagar y qué ve cuando algo falla.' },
    { k: 'recompra', t: '¿Vuelven a comprarte?',
      lose: ['Ya compró en tu tienda', 'Pero solo recibe ofertas que no le interesan', 'La próxima vez compra en otra tienda'],
      win: ['Ya compró en tu tienda', 'Y recibe ayuda sobre lo que compró', 'Vuelve cuando necesita algo más'],
      r: 'Vemos qué recibe si deja un carrito y cómo lo atiendes después de su primera compra.' },
  ],
}

// Íconos de cada etapa (nombres de ./icons.js), en el orden de la historia:
// [situación, «Pero…», resultado al perder, «Y…», resultado al ganar].
// La situación (1) es la misma en las dos versiones.
export const STAGE_ICONS = {
  medios: ['search', 'crosshair', 'eye-off', 'target', 'scale'],
  contenido: ['smartphone', 'copy', 'ghost', 'lightbulb', 'heart'],
  // En reunión
  contacto: ['pointer', 'clipboard-list', 'door-open', 'messages-square', 'contact'],
  cita: ['calendar', 'hourglass', 'calendar-x', 'calendar-check', 'list-checks'],
  reunion: ['message-circle', 'list', 'ellipsis', 'presentation', 'handshake'],
  seguimiento: ['files', 'bell', 'signature', 'message-circle-question', 'file-pen-line'],
  // Por chat
  escriben: ['eye', 'circle-help', 'search-x', 'message-circle-plus', 'message-circle-more'],
  responden: ['map-pin', 'hand', 'store', 'truck', 'thumbs-up'],
  pedido: ['shopping-bag', 'badge-dollar-sign', 'package-x', 'receipt', 'package-check'],
  retoman: ['message-square-dashed', 'badge-percent', 'check-check', 'reply', 'messages-square'],
  // Tienda online
  producto: ['columns-2', 'circle-help', 'store', 'lightbulb', 'shopping-cart'],
  checkout: ['shopping-cart', 'calculator', 'shopping-cart-x', 'receipt', 'credit-card'],
  pago: ['credit-card', 'loader-circle', 'shield-alert', 'circle-check', 'shopping-bag'],
  recompra: ['shopping-bag', 'badge-percent', 'store', 'gift', 'repeat'],
}
