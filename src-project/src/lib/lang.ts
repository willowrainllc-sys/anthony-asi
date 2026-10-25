import { useEffect, useReducer } from 'react';

/**
 * Language — English / Spanish (house bilingual law, Oct 25 2026).
 *
 * The app historically shipped English only and had NO language toggle
 * anywhere — a known open defect on the public pages. This module is
 * the small language layer for the surfaces the white-system build
 * touches: the welcome door, the chat top bar, the composer, the
 * bottom name plate, the drawer's relocated controls (Model / Pro /
 * Language), the chat home face, and the Settings appearance copy.
 * Every string those surfaces render resolves through this dictionary,
 * EN + ES side by side, and the drawer carries the EN | ES switch.
 *
 * The choice is per-device (localStorage) and applies instantly: a
 * module-level store + listener set re-renders every subscriber.
 */
export type Lang = 'en' | 'es';

export const LANG_STORAGE_KEY = 'aa_lang_v1';

function readStoredLang(): Lang {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

let current: Lang = readStoredLang();
const listeners = new Set<() => void>();

function reflect() {
  try {
    document.documentElement.lang = current === 'es' ? 'es' : 'en';
  } catch {
    /* non-DOM context */
  }
}
reflect();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* private mode — the choice still applies for this session */
  }
  reflect();
  listeners.forEach((fn) => fn());
}

/** Subscribe a component to language changes (re-render on switch). */
export function useLang(): { lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string } {
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
    };
  }, []);
  return { lang: current, setLang, t };
}

const DICT = {
  /* ---- Welcome door ---- */
  'welcome.tagline': {
    en: 'Your crew of always-on Ants that finish the work.',
    es: 'Tu equipo de Hormigas siempre activas que terminan el trabajo.',
  },
  'welcome.login': { en: 'Log In or Sign Up', es: 'Iniciar sesión o registrarse' },
  'welcome.guest': { en: 'Continue as guest', es: 'Continuar como invitado' },
  'welcome.termsPre': { en: 'By continuing you agree to the', es: 'Al continuar aceptas los' },
  'welcome.terms': { en: 'Terms of Service', es: 'Términos del servicio' },
  'welcome.and': { en: 'and', es: 'y' },
  'welcome.privacy': { en: 'Privacy Policy', es: 'Política de privacidad' },
  'welcome.seeAlso': { en: 'See also our', es: 'Consulta también nuestra' },
  'welcome.cookie': { en: 'Cookie Policy', es: 'Política de cookies' },

  /* ---- Chat top bar (slim: hamburger + new chat + more) ---- */
  'topbar.menu': { en: 'Open menu', es: 'Abrir menú' },
  'topbar.newChat': { en: 'New chat', es: 'Chat nuevo' },
  'topbar.newChatTitle': { en: 'Start a new chat', es: 'Iniciar un chat nuevo' },
  'topbar.add': { en: 'Add', es: 'Añadir' },
  'topbar.addTitle': {
    en: 'Add — attach an image or read a link',
    es: 'Añadir: adjunta una imagen o lee un enlace',
  },
  'topbar.more': { en: 'More actions', es: 'Más acciones' },
  'topbar.moreTitle': {
    en: 'More — persona, voice mode, web search, system prompt',
    es: 'Más: persona, modo de voz, búsqueda web, prompt del sistema',
  },
  'topbar.mic': { en: 'Microphone', es: 'Micrófono' },
  'topbar.micDictate': { en: 'Dictate', es: 'Dictar' },
  'topbar.micStop': { en: 'Stop recording', es: 'Detener grabación' },
  'topbar.send': { en: 'Send message', es: 'Enviar mensaje' },
  'topbar.sendTitle': { en: 'Send', es: 'Enviar' },
  'topbar.stop': { en: 'Stop generating', es: 'Detener generación' },
  'topbar.stopTitle': { en: 'Stop generating', es: 'Detener generación' },

  /* ---- Composer ---- */
  'composer.placeholder': { en: 'Ask anything…', es: 'Pregunta lo que sea…' },
  'composer.askAnt': { en: 'Ask {name}…', es: 'Pregunta a {name}…' },
  'composer.listening': { en: 'Listening to your voice…', es: 'Escuchando tu voz…' },
  'composer.aria': { en: 'Message Anthony ASI', es: 'Escribir a Anthony ASI' },

  /* ---- Bottom name plate ---- */
  'plate.working': { en: 'Anthony ASI is working', es: 'Anthony ASI está trabajando' },
  'plate.alwaysOn': { en: 'Always-on crew', es: 'Equipo siempre activo' },

  /* ---- Drawer: relocated controls ---- */
  'menu.model': { en: 'Model', es: 'Modelo' },
  'menu.pro': { en: 'Anthony ASI Pro', es: 'Anthony ASI Pro' },
  'menu.proSub': { en: 'Plans & upgrade', es: 'Planes y mejora' },
  'menu.language': { en: 'Language', es: 'Idioma' },
  'menu.tabs': { en: 'Tabs', es: 'Pestañas' },
  'menu.channels': { en: 'Channels', es: 'Canales' },
  'menu.sideChats': { en: 'Side chats', es: 'Chats' },

  /* ---- Bottom tab bar + tab views (Muse-structure clone, AA voice) ---- */
  'tab.chat': { en: 'Chat', es: 'Chat' },
  'tab.feed': { en: 'Feed', es: 'Novedades' },
  'tab.ideas': { en: 'Ideas', es: 'Ideas' },
  'tab.goals': { en: 'Goals', es: 'Metas' },
  'tab.library': { en: 'Library', es: 'Biblioteca' },
  'feed.title': { en: 'Feed', es: 'Novedades' },
  'feed.sub': {
    en: 'Your crew’s latest — briefings, finished work, things waiting on you.',
    es: 'Lo último de tu equipo: informes, trabajo terminado y cosas que te esperan.',
  },
  'feed.emptyTitle': { en: 'Nothing here yet', es: 'Nada por aquí todavía' },
  'feed.emptyBody': {
    en: 'When your Ants finish work, need your call, or file a briefing, it lands here. Give the crew its first job.',
    es: 'Cuando tus Hormigas terminen trabajo, necesiten tu decisión o dejen un informe, aparecerá aquí. Dale al equipo su primer encargo.',
  },
  'feed.startChat': { en: 'Start a chat', es: 'Empezar un chat' },
  'feed.needsYou': { en: 'Needs your call', es: 'Necesita tu decisión' },
  'feed.taskDone': { en: 'Finished', es: 'Terminado' },
  'feed.taskRunning': { en: 'Working', es: 'Trabajando' },
  'feed.taskFailed': { en: 'Hit a snag', es: 'Tuvo un problema' },
  'feed.newFile': { en: 'New file', es: 'Archivo nuevo' },
  'idea.weatherSub': { en: 'Live conditions, real sources', es: 'Condiciones en vivo, fuentes reales' },
  'idea.draftSub': { en: 'In your voice, ready to send', es: 'Con tu voz, listo para enviar' },
  'idea.planSub': { en: 'From your Jobs board', es: 'Desde tu tablero de Trabajos' },
  'idea.imageSub': { en: 'Made by your crew', es: 'Hecho por tu equipo' },
  'idea.quickSub': { en: 'Quick action — one tap', es: 'Acción rápida: un toque' },
  'ideas.title': { en: 'Ideas', es: 'Ideas' },
  'ideas.sub': {
    en: 'One tap puts an Ant on it. Real work, not wallpaper.',
    es: 'Un toque pone una Hormiga a trabajar. Trabajo real, no decoración.',
  },
  'goals.title': { en: 'Goals', es: 'Metas' },
  'goals.sub': {
    en: 'Every job your crew is running or has finished, with its real state.',
    es: 'Cada encargo que tu equipo ejecuta o ya terminó, con su estado real.',
  },
  'goals.emptyTitle': { en: 'No goals yet', es: 'Sin metas todavía' },
  'goals.emptyBody': {
    en: 'Ask Anthony ASI for something in Chat and it shows up here as a tracked job.',
    es: 'Pide algo a Anthony ASI en el Chat y aparecerá aquí como un encargo con seguimiento.',
  },
  'goals.open': { en: 'Open the chat', es: 'Abrir el chat' },
  'goal.running': { en: 'Working', es: 'Trabajando' },
  'goal.completed': { en: 'Done', es: 'Listo' },
  'goal.failed': { en: 'Snagged', es: 'Con problema' },
  'goal.cancelled': { en: 'Stopped', es: 'Detenido' },
  'library.title': { en: 'Library', es: 'Biblioteca' },
  'library.sub': {
    en: 'Everything your crew has made for you — files first, media after.',
    es: 'Todo lo que tu equipo ha creado para ti: primero archivos, luego medios.',
  },
  'library.artifactsEmpty': {
    en: 'Nothing saved yet — documents and research your Ants produce land here.',
    es: 'Nada guardado aún: los documentos e investigaciones de tus Hormigas llegan aquí.',
  },
  'library.mediaEmpty': {
    en: 'No media yet — images and videos your crew makes land here.',
    es: 'Sin medios aún: las imágenes y videos de tu equipo llegan aquí.',
  },
  'library.artifacts': { en: 'Artifacts', es: 'Archivos' },
  'library.media': { en: 'Media', es: 'Medios' },
  'library.emptyTitle': { en: 'Nothing saved yet', es: 'Nada guardado todavía' },
  'library.emptyBody': {
    en: 'Documents, research and images your Ants produce are kept here.',
    es: 'Aquí se guardan los documentos, investigaciones e imágenes que producen tus Hormigas.',
  },

  /* ---- Chat home face ---- */
  'greet.late': { en: 'Up late', es: 'Despierto hasta tarde' },
  'greet.morning': { en: 'Good morning', es: 'Buenos días' },
  'greet.afternoon': { en: 'Good afternoon', es: 'Buenas tardes' },
  'greet.evening': { en: 'Good evening', es: 'Buenas noches' },
  'day.morning': { en: 'Morning', es: 'Mañana' },
  'day.afternoon': { en: 'Afternoon', es: 'Tarde' },
  'day.evening': { en: 'Evening', es: 'Noche' },
  'day.night': { en: 'Night', es: 'Noche' },
  'home.crewOn': { en: 'your crew is on', es: 'tu equipo está activo' },
  'home.subMorning': {
    en: 'What would you like to do this morning?',
    es: '¿Qué quieres hacer esta mañana?',
  },
  'home.subAfternoon': {
    en: 'What would you like to do this afternoon?',
    es: '¿Qué quieres hacer esta tarde?',
  },
  'home.subEvening': {
    en: 'What would you like to do tonight?',
    es: '¿Qué quieres hacer esta noche?',
  },
  'home.subAny': { en: 'What would you like to do?', es: '¿Qué quieres hacer?' },
  'home.chief': { en: 'Chief Ant', es: 'Hormiga Jefe' },
  'home.chiefDefault': {
    en: 'Your crew chief — message me, I turn it into tasks.',
    es: 'Tu jefe de equipo: escríbeme y lo convierto en tareas.',
  },
  'home.meetCrew': { en: 'Meet your crew', es: 'Conoce a tu equipo' },
  'home.needsYou': { en: '{count} NEEDS YOU', es: '{count} TE NECESITA' },
  'home.memoryLine': {
    en: 'Your memory is visible and yours — nothing is remembered in secret.',
    es: 'Tu memoria es visible y tuya: nada se guarda en secreto.',
  },
  'home.viewMemory': { en: 'View Memory', es: 'Ver memoria' },
  'sugg.weather': {
    en: 'Weather in Saint Charles, looked up live',
    es: 'El clima en Saint Charles, en vivo',
  },
  'sugg.draft': {
    en: 'Draft a follow-up note in my voice',
    es: 'Redacta una nota de seguimiento con mi voz',
  },
  'sugg.draftSeed': {
    en: 'Draft a polite follow-up note for a customer: ',
    es: 'Redacta una nota de seguimiento amable para un cliente: ',
  },
  'sugg.plan': { en: 'Plan tomorrow from my Jobs', es: 'Planifica mañana desde mis Trabajos' },
  'sugg.image': {
    en: 'Make an image of the Ash Vale',
    es: 'Crea una imagen del Valle de Ceniza',
  },

  /* ---- Settings → Appearance copy ---- */
  'theme.heading': { en: 'Appearance', es: 'Apariencia' },
  'theme.body': {
    en: 'Light is the default face now — the whole app in the white system, with the same royal-blue and black accents. Dark stays one tap away here and is remembered on this device.',
    es: 'El tema claro es ahora la cara predeterminada: toda la app en el sistema blanco, con los mismos acentos azul real y negro. El tema oscuro sigue a un toque aquí y se recuerda en este dispositivo.',
  },
  'plan.title': { en: 'Your plan', es: 'Tu plan' },
  'plan.pro': { en: 'Anthony ASI Pro', es: 'Anthony ASI Pro' },
  'plan.free': { en: 'Free', es: 'Gratis' },
  'plan.guest': { en: 'Guest', es: 'Invitado' },
  'plan.usage': {
    en: '{used} of {limit} deep answers used this week',
    es: '{used} de {limit} respuestas profundas usadas esta semana',
  },
  'plan.seePro': { en: 'See Pro', es: 'Ver Pro' },
  'paywall.deepLine': {
    en: "Asi Deep (Gemini 2.5 Pro) on every chat — turn it on from the drawer's Model row. Billed monthly, cancel anytime. The final price is confirmed at checkout.",
    es: 'Asi Deep (Gemini 2.5 Pro) en todos los chats: actívalo desde la fila Modelo del cajón. Facturación mensual, cancela cuando quieras. El precio final se confirma al pagar.',
  },
  'theme.dark': { en: 'Dark', es: 'Oscuro' },
  'theme.light': { en: 'Light', es: 'Claro' },
  'theme.default': { en: 'Default', es: 'Predeterminado' },
} as const;

export type DictKey = keyof typeof DICT;

/** Translate a key for the current language (non-hook accessor). */
export function t(key: DictKey): string {
  return DICT[key][current];
}
