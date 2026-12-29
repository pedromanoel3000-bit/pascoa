// Ícones de traço simples (24×24), desenhados para o app.
const P = {
  home: <path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z" />,
  calendar: <path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4" />,
  projetos: <path d="M5 21V4h13l-2.5 4L18 12H5" />,
  ajustes: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" />,
  list: <path d="M3 4h2.5l2.5 11h10l2-8H6.5M9.5 19.5v.01M16.5 19.5v.01" />,
  tasks: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  chat: <path d="M4 5h16v11H11l-5 4v-4H4z" />,
  meals: <path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17.5 21V3c-2.5 1.3-3.5 4-3.5 7.5h3.5" />,
  photos: <path d="M4 7h4l1.5-2.5h5L16 7h4v12H4zM12 16a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />,
  contacts: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  budget: <path d="M4 7h15v12H4zM4 7l11-3v3M15 13h.01" />,
  locator: (
    <>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  notes: <path d="M6 3.5h12v17H6zM9 8.5h6M9 12.5h6" />,
  settings: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
    </>
  ),
  gift: <path d="M4 8h16v4H4zM5.5 12v8h13v-8M12 8v12M12 8c-2 0-5-.6-5-2.8C7 3 10.5 3 12 8c1.5-5 5-5 5-2.8C17 7.4 14 8 12 8z" />,
  wishes: <path d="M12 20S4 15.2 4 9.7A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 8 1.7C20 15.2 12 20 12 20z" />,
  bell: <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
  luz: <path d="M9 17.5h6M10 20.5h4M8.8 14.5a6 6 0 1 1 6.4 0c-.6.5-.7 1.2-.7 3h-5c0-1.8-.1-2.5-.7-3z" />,
  corrida: (
    <>
      <circle cx="15.5" cy="4.6" r="1.9" />
      <path d="M5 11.2l3-3.2h4.6l-2.6 6 4 2.6-1 4.9M10 14l-1.8 3H4.5M12.6 8l2 3.200h3.900" />
    </>
  ),
  dumbbell: (
    <>
      <path d="M8 12h8M2.5 9.5v5M21.5 9.5v5" />
      <rect x="4.5" y="6.5" width="3.5" height="11" rx="1" />
      <rect x="16" y="6.5" width="3.5" height="11" rx="1" />
    </>
  ),
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8zM5 3l.6 1.6L7.2 5.2 5.6 5.8 5 7.4 4.4 5.8 2.8 5.2l1.6-.6z" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  pin: <path d="M12 14v7M8 4h8l-1 6 3 4H6l3-4z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3" />,
  send: <path d="m4 12 16-8-6 16-2.5-6.5z" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  lupa: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L20.5 20.5" />,
  mais: <path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" />,
  cafe: <path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.5h1.5a2.3 2.3 0 0 1 0 4.6H16M8.5 3.5v2M12.5 3.5v2" />,
  festa: <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.7 6.7 19.6l1.1-6L3.4 9.4l6-.8z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  editar: <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5" />,
  relogio: <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2" />,
  repetir: <path d="M4 11a7 7 0 0 1 12-4l3 3M19 5v5h-5M20 13a7 7 0 0 1-12 4l-3-3M5 19v-5h5" />,
  telefone: <path d="M6 3.5h3.5l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5V18a2.5 2.5 0 0 1-2.5 2.5A15.5 15.5 0 0 1 3.5 6 2.5 2.5 0 0 1 6 3.5z" />,
  clipe: <path d="M19 11l-7.5 7.5a4.6 4.6 0 0 1-6.5-6.5l8-8a3 3 0 0 1 4.3 4.3l-7.8 7.8a1.4 1.4 0 0 1-2-2l7-7" />,
  alerta: <path d="M12 4l9 16H3zM12 10v4.5M12 17.5v.01" />,
  livro: <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13" />,
  grafico: <path d="M5 20v-7M12 20V5M19 20v-11" />,
  chuva: <path d="M7 14a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.3 2A3.2 3.2 0 0 1 17.5 14zM8 17.5l-1 2.5M12.5 17.5l-1 2.5M17 17.5l-1 2.5" />,
  cadeado: <path d="M5.5 11h13v9.5h-13zM8 11V8a4 4 0 0 1 8 0v3" />,
  raio: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />,
  cima: <path d="M5 15l7-7 7 7" />,
  baixo: <path d="M5 9l7 7 7-7" />,
  direita: <path d="M9 5l7 7-7 7" />,
  esquerda: <path d="M15 5l-7 7 7 7" />,
  copiar: <path d="M9 9h11v11H9zM5.5 15H4V4h11v1.5" />,
  enviar: <path d="M12 19V5M6 11l6-6 6 6" />,
  pausa: <path d="M8.5 5v14M15.5 5v14" />,
}

export function Icon({ name, size = 22, stroke = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name] || P.spark}
    </svg>
  )
}

// Os avisos do app guardam um símbolo; na tela ele vira um ícone de traço.
const SIMBOLOS = {
  '⚠️': 'alerta', '🌧️': 'chuva', '🎁': 'gift', '🎀': 'gift', '🎂': 'gift', '🕰️': 'relogio', '⏰': 'relogio', '⏳': 'relogio', '🧾': 'budget', '💰': 'budget', '💸': 'budget',
  '🛒': 'list', '🍽️': 'meals', '📊': 'grafico', '📉': 'grafico', '⚖️': 'grafico', '🏋️': 'dumbbell', '🎉': 'festa', '👥': 'settings', '🙋': 'contacts', '📅': 'calendar', '🗓️': 'calendar',
  '✅': 'tasks', '⬜': 'tasks', '📝': 'notes', '📇': 'contacts', '📖': 'livro', '💬': 'chat', '📌': 'pin', '🎯': 'projetos', '🧭': 'spark', '🔮': 'spark', '➡️': 'direita', '📷': 'photos', '🔔': 'bell', '📡': 'spark',
}
/** Ícone de um símbolo do app; um símbolo escolhido pela pessoa (projeto, lista) aparece como é. */
export const Simbolo = ({ e, size = 20 }) => (SIMBOLOS[e] ? <Icon name={SIMBOLOS[e]} size={size} /> : e)
