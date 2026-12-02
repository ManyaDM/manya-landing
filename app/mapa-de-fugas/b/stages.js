// Variant B's funnel copy: three routes (asesoria / chat / tienda) with six stages each.
// Stage keys are shared by the three routes and are what the lead sends as `etapa`.

const discoveryStages = [
  {
    key: 'medios', name: '¿Te ven?', icon: 'target',
    topic: 'a quién llegan tus campañas',
    question: '¿Te ven las personas que podrían comprarte?',
    start: 'Alguien necesita lo que ofreces',
    lost: ['Tu campaña llega a otro público', 'Cuando compara opciones, tu marca ni aparece'],
    kept: ['Te encuentra donde suele buscar', 'Te incluye entre sus opciones'],
    review: 'Revisamos dónde inviertes, a quién llegas y si tus campañas buscan visitas, consultas o compras.',
    cta: 'Veamos a quién llegas',
  },
  {
    key: 'mensaje', name: '¿Les interesa?', icon: 'message',
    topic: 'qué entiende la gente al ver o escuchar tu contenido',
    question: '¿Tu contenido le da una razón para elegirte?',
    start: 'Se cruza con tu contenido',
    lost: ['Le suena a lo mismo de siempre', 'Sigue de largo sin recordarte'],
    kept: ['Reconoce su problema en lo que muestras', '«Eso es justo lo que necesito»'],
    review: 'Miramos qué dices, cómo lo cuentas y qué recuerda de ti alguien que recién te conoce.',
    cta: 'Démosle fuerza a tu contenido',
  },
]

const assistedStages = [
  ...discoveryStages,
  {
    key: 'pagina', name: '¿Te contactan?', icon: 'chat',
    topic: 'qué encuentra una persona cuando intenta contactarte',
    question: '¿Le resulta fácil pasar del interés al contacto?',
    start: 'Le interesa lo que ofreces',
    lost: ['Le pides sus datos antes de aclarar su duda', 'Se va sin dejar sus datos'],
    kept: ['Entiende qué ganará al conversar contigo', 'Te deja sus datos o agenda una cita'],
    review: 'Recorremos el camino que sigue para contactarte y vemos dónde duda o abandona.',
    cta: 'Veamos qué frena el contacto',
  },
  {
    key: 'antes', name: '¿Llegan a la cita?', icon: 'clock',
    topic: 'qué pasa desde la primera consulta hasta la cita',
    question: '¿Llega a la cita con las mismas ganas que tenía al escribirte?',
    start: 'Te pide una cita para resolver una duda',
    lost: ['Pasa el día esperando tu respuesta', '«Ya elegí otro proveedor»'],
    kept: ['Le respondes a tiempo y acuerdan qué van a revisar', 'Llega con sus preguntas listas'],
    review: 'Revisamos cuánto tarda la respuesta y qué recibe antes de la cita, incluso si la agendó por su cuenta.',
    cta: 'Revisemos el camino a la cita',
  },
  {
    key: 'reunion', name: '¿La reunión avanza?', icon: 'talk',
    topic: 'qué necesita tu cliente para tomar una decisión',
    question: '¿Sale de la reunión sabiendo qué decidir?',
    start: 'Cuenta lo que necesita',
    lost: ['Solo escucha una lista de paquetes', '«Déjame pensarlo»'],
    kept: ['Ve cómo resolverías su problema', '«¿Cuándo podemos empezar?»'],
    review: 'Revisamos qué pregunta tu equipo, quién decide y con qué acuerdo termina la reunión.',
    cta: 'Veamos qué frena el cierre',
  },
  {
    key: 'seguimiento', name: '¿Vuelven a hablar?', icon: 'file',
    topic: 'cómo retomas una propuesta pendiente',
    question: '¿El seguimiento resuelve la duda que quedó pendiente?',
    start: 'Aún compara tu propuesta con otra',
    lost: ['Solo recibe «¿alguna novedad?»', 'Firma con el otro proveedor'],
    kept: ['Le aclaras lo que le preocupaba', 'Te pide el contrato'],
    review: 'Vemos cuándo retomas la conversación y si lo que envías le ayuda a decidir.',
    cta: 'Afinemos tu seguimiento',
  },
]

const shopStages = [
  ...discoveryStages,
  {
    key: 'pagina', name: '¿Eligen un producto?', icon: 'chat',
    topic: 'qué necesita saber tu cliente para elegir un producto',
    question: '¿Encuentra lo que necesita para elegir?',
    start: 'Dos productos le parecen parecidos',
    lost: ['No queda clara la diferencia', 'Busca orientación en otra tienda'],
    kept: ['Entiende cuál le sirve y por qué', 'Lo añade al carrito'],
    review: 'Revisamos qué información encuentra al comparar y qué preguntas siguen sin respuesta.',
    cta: 'Veamos qué le falta para elegir',
  },
  {
    key: 'antes', name: '¿Siguen al pago?', icon: 'clock',
    topic: 'qué hace dudar a tu cliente en el carrito',
    question: '¿El carrito le da confianza para continuar?',
    start: 'Ya eligió lo que quiere comprar',
    lost: ['No sabe cuánto pagará en total', 'Deja el carrito'],
    kept: ['Ve el total y cuándo llega el pedido', 'Continúa al pago'],
    review: 'Revisamos qué descubre recién en el carrito y qué le falta saber antes de pagar.',
    cta: 'Veamos por qué dejan el carrito',
  },
  {
    key: 'reunion', name: '¿Logran pagar?', icon: 'talk',
    topic: 'qué ocurre cuando alguien intenta pagar',
    question: '¿Puede terminar la compra con confianza?',
    start: 'Está a punto de pagar',
    lost: ['No sabe si el cobro pasó', 'No se arriesga a pagar dos veces'],
    kept: ['Entiende qué pasó y cómo continuar', 'Completa la compra'],
    review: 'Probamos el pago, la confirmación y qué salida tiene la persona si algo falla.',
    cta: 'Veamos dónde se traba el pago',
  },
  {
    key: 'seguimiento', name: '¿Regresan?', icon: 'file',
    topic: 'qué motivo tiene tu cliente para volver a la tienda',
    question: '¿Tiene una buena razón para volver?',
    start: 'Ya conoce tu tienda',
    lost: ['Recibe ofertas que no le interesan', 'Piensa en otra tienda la próxima vez'],
    kept: ['Recibe ayuda relacionada con lo que buscaba', 'Vuelve cuando necesita comprar'],
    review: 'Vemos qué recibe si deja un carrito y cómo lo atiendes después de su primera compra.',
    cta: 'Veamos qué le haría volver',
  },
]

const chatStages = [
  ...discoveryStages,
  {
    key: 'pagina', name: '¿Te escriben?', icon: 'chat',
    topic: 'qué pasa cuando alguien quiere iniciar un chat',
    question: '¿Le resulta fácil hacerte la primera pregunta?',
    start: 'Ve algo que le interesa',
    lost: ['Le cuesta encontrar dónde preguntar', 'Sigue buscando por su cuenta'],
    kept: ['Puede escribirte desde lo que está viendo', 'Te pregunta por esa opción'],
    review: 'Seguimos el recorrido hasta el primer mensaje y comprobamos qué información recibe tu equipo.',
    cta: 'Facilitemos la primera consulta',
  },
  {
    key: 'antes', name: '¿Le respondes?', icon: 'clock',
    topic: 'cuándo y cómo respondes la primera consulta',
    question: '¿Recibe una respuesta útil mientras sigue interesada?',
    start: 'Te pregunta si llegas a su zona',
    lost: ['Recibe un saludo y su duda sigue abierta', 'Escribe a otra tienda'],
    kept: ['Le confirmas cuándo llegaría su pedido', '«Perfecto, ¿cómo lo pido?»'],
    review: 'Medimos cuánto espera y si puede seguir la conversación sin repetir lo que ya explicó.',
    cta: 'Revisemos tu primera respuesta',
  },
  {
    key: 'reunion', name: '¿Hacen el pedido?', icon: 'talk',
    topic: 'cómo pasa tu cliente de la consulta al pedido',
    question: '¿Tiene lo que necesita para cerrar el pedido?',
    start: 'Ya te dijo «lo quiero»',
    lost: ['Tiene que volver a preguntar cuánto paga', 'El pedido queda en el aire'],
    kept: ['Ve el total y cómo confirmar', 'Hace el pedido'],
    review: 'Leemos la conversación desde que decide comprar hasta que puede confirmar su pedido.',
    cta: 'Veamos qué frena tus pedidos',
  },
  {
    key: 'seguimiento', name: '¿Retoman el chat?', icon: 'file',
    topic: 'cómo retomas un chat que quedó pendiente',
    question: '¿Qué le daría un motivo para volver al chat?',
    start: 'La conversación quedó en una duda',
    lost: ['Recibe una oferta que no viene al caso', 'Deja el mensaje en visto'],
    kept: ['Retomas justo lo que preguntó', 'Vuelve a hablarte del pedido'],
    review: 'Revisamos qué conversación vale la pena retomar, cuándo y con qué respuesta.',
    cta: 'Veamos cómo retomar tus chats',
  },
]

export const PLANS = { asesoria: assistedStages, chat: chatStages, tienda: shopStages }
export const DEFAULT_PLAN = 'asesoria'
// Same labels variant A sends as lead.recorrido, so Make receives one vocabulary for both variants.
export const PLAN_LABELS = { asesoria: 'En reunión', chat: 'Por chat', tienda: 'Tienda online' }

// Event icons (inner SVG markup, 24×24, stroked).
export const ICONS = {
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
  message: '<path d="M3 10v4h4l9 5V5l-9 5H3Zm5 5 2 5h3"/><path d="M19 9q3 3 0 6"/>',
  chat: '<path d="M4 5h16v12H9l-5 4V5Z"/><path d="M8 10h8m-8 3h5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6.5v6l4 2"/>',
  talk: '<path d="M3 4h13v10H8l-5 4V4Zm15 5h3v12l-5-3h-5"/>',
  file: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h5"/>',
}

export const ASSETS = '/mapa-de-fugas-b'
