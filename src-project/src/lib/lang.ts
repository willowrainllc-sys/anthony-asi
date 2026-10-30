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
  'topbar.talk': { en: 'Talk', es: 'Hablar' },
  'topbar.talkTitle': {
    en: 'Talk — start a voice conversation',
    es: 'Hablar: iniciar una conversación por voz',
  },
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
  'window.here': { en: "Here's your window 👇", es: 'Aquí está tu ventana 👇' },
  'window.yourWindow': { en: 'Your unlocked window', es: 'Tu ventana desbloqueada' },
  'window.unlocked': { en: 'Unlocked', es: 'Desbloqueado' },
  'window.openFull': { en: 'Open full', es: 'Abrir completo' },
  'window.refresh': { en: 'Refresh', es: 'Actualizar' },
  'window.share': { en: 'Share', es: 'Compartir' },
  'window.copied': { en: 'Link copied', es: 'Enlace copiado' },
  'window.youDriving': { en: "You're driving", es: 'Tú conduces' },
  'window.antDriving': { en: 'Ant is driving', es: 'La hormiga conduce' },
  'window.livePage': { en: 'Live page', es: 'Página en vivo' },
  'window.readerPreview': { en: 'Reader preview', es: 'Vista de lector' },
  'window.startPage': { en: 'Start page', es: 'Página de inicio' },
  'window.opening': { en: 'Opening…', es: 'Abriendo…' },
  'window.loadFailed': { en: "Couldn't load a preview — Open full still works", es: 'No se pudo cargar la vista previa — Abrir completo sigue funcionando' },
  'obj.start': { en: 'Start', es: 'Iniciar' },
  'obj.working': { en: 'Working…', es: 'Trabajando…' },
  'obj.done': { en: 'Done', es: 'Hecho' },
  'window.takeOver': { en: 'Take over', es: 'Tomar el control' },
  'ghost.keyboard': { en: 'Keyboard', es: 'Teclado' },
  'ghost.mouse': { en: 'Mouse', es: 'Ratón' },
  'ghost.copyPaste': { en: 'Copy · Paste', es: 'Copiar · Pegar' },
  'ghost.handBack': { en: 'Hand back', es: 'Devolver' },
  'ghost.realKeys': { en: 'Type right on the desk', es: 'Escribe en el escritorio' },
  'ghost.takeOver': { en: 'Take over', es: 'Tomar el control' },
  'window.handBack': { en: "I'm done — hand back", es: 'Terminé — devolver' },
  'window.typeUrl': { en: 'Type a URL or a search…', es: 'Escribe una URL o una búsqueda…' },
  'unlocked.title': { en: '18+ — the unlocked lane', es: '18+ — el carril desbloqueado' },
  'unlocked.body': {
    en: 'Adults only. Confirm you are 18 or older and agree to the rules of use: only your own content, or content you have the rights to use. Nothing illegal. Nobody under 18 — ever. No imagery of real people without their consent. Breaking the rules ends this lane for your account.',
    es: 'Solo adultos. Confirma que tienes 18 años o más y acepta las reglas de uso: solo tu propio contenido, o contenido que tienes derecho a usar. Nada ilegal. Nadie menor de 18 años — nunca. Nada de imágenes de personas reales sin su consentimiento. Romper las reglas cierra este carril para tu cuenta.',
  },
  'unlocked.availability': {
    en: 'Honest state today: the lane is built, but no unlocked model is seated yet — so explicit generation is not live. Your confirmation is saved for the day it lights up, and the standard model will never fake an unlocked answer.',
    es: 'Estado honesto hoy: el carril está construido, pero aún no hay un modelo desbloqueado instalado — la generación explícita no está activa. Tu confirmación queda guardada para cuando se encienda, y el modelo estándar nunca fingirá una respuesta desbloqueada.',
  },
  'unlocked.agree': { en: "I'm 18+ — I agree", es: 'Tengo 18+ — acepto' },
  'unlocked.decline': { en: 'No thanks', es: 'No, gracias' },
  'unlocked.notSeated': {
    en: "You're confirmed for the unlocked lane. Honest state: no unlocked model is seated yet, so I can't run that here — and the standard model won't fake it. When the unlocked model seats, this lane lights up and your confirmation already counts.",
    es: 'Ya estás confirmado para el carril desbloqueado. Estado honesto: aún no hay un modelo desbloqueado instalado, así que no puedo hacerlo aquí — y el modelo estándar no lo fingirá. Cuando el modelo se instale, este carril se enciende y tu confirmación ya cuenta.',
  },
  'video.attached': { en: 'Video attached', es: 'Video adjunto' },
  'video.tellMe': { en: 'Tell me what to do with it — the task is tracked in Tasks & Results.', es: 'Dime qué hacer con él — la tarea queda registrada en Tareas y resultados.' },
  'video.taskNote': {
    en: "Video task created and tracked in Tasks & Results. Honest state: the heavy lifting rides the media engine (ComfyUI on the Lenovo), which isn't lit yet — so the task waits there, and your video stays on this device until the engine takes it. When the engine lights up, this is the first kind of job it runs.",
    es: 'Tarea de video creada y registrada en Tareas y resultados. Estado honesto: el trabajo pesado va por el motor de medios (ComfyUI en la Lenovo), que aún no está encendido — la tarea espera allí, y tu video se queda en este dispositivo hasta que el motor lo tome. Cuando el motor se encienda, este es el primer tipo de trabajo que corre.',
  },
  // Video studio intro (DEFECT FIX, Oct 29 2026 — parity gap #3):
  // the studio header used to advertise the daily counts as a live
  // capability ("makes the clip — real video generation... Premium
  // makes 10") while the engine is not lit. This paired string is
  // the honest state: counts are SET (they are what tiers.ts
  // enforces the day the engine lights), but nothing is generated
  // until then. Flip back to a capability claim only when the
  // production seat + a completed render are proven.
  'video.studioIntro': {
    en: "Describe a scene and Anthony ASI makes the clip on our own house media engine. Honest state today: that engine isn't lit yet — the studio is wired and the daily counts are set (free plan 1 video a day, Premium 10), but until the engine lights up, a video request gets the warming-up state below, never a faked clip.",
    es: 'Describe una escena y Anthony Asi hace el clip en nuestro propio motor de medios de la casa. Estado honesto hoy: ese motor aún no está encendido — el estudio está conectado y los conteos diarios están definidos (plan gratuito 1 video al día, Premium 10), pero hasta que el motor se encienda, una solicitud de video recibe el estado de calentamiento de abajo, nunca un clip fingido.',
  },
  'profile.open': { en: 'Agent profile', es: 'Perfil del agente' },
  'profile.title': { en: 'Agent Profile', es: 'Perfil del agente' },
  'profile.identity': { en: 'Agent identity', es: 'Identidad del agente' },
  'profile.editName': { en: 'Edit name', es: 'Editar nombre' },
  'profile.changeAvatar': { en: 'Change avatar', es: 'Cambiar avatar' },
  'profile.save': { en: 'Save', es: 'Guardar' },
  'profile.activity': { en: 'Activity log', es: 'Registro de actividad' },
  'profile.activityEmpty': { en: 'Nothing logged yet — your inputs, tasks and approvals will appear here as they happen.', es: 'Aún no hay nada registrado — tus mensajes, tareas y aprobaciones aparecerán aquí cuando ocurran.' },
  'profile.browserTasks': { en: 'Browser tasks', es: 'Tareas del navegador' },
  'profile.browserEmpty': { en: 'No window sessions yet — ask me to pull up the browser and it will be listed here.', es: 'Aún no hay sesiones de ventana — pídeme abrir el navegador y aparecerá aquí.' },
  'profile.windowSession': { en: 'Window session', es: 'Sesión de ventana' },
  'profile.scheduled': { en: 'Scheduled', es: 'Programado' },
  'profile.scheduledPending': { en: 'Recurring jobs (daily checks, sweeps, watchdogs) run in the house ops layer — they are not surfaced in the app yet, so nothing is listed here rather than inventing a schedule.', es: 'Los trabajos recurrentes (chequeos diarios, barridos, vigilantes) corren en la capa de operaciones — aún no se muestran en la app, así que no se lista nada antes que inventar un horario.' },
  'profile.approvals': { en: 'Approvals history', es: 'Historial de aprobaciones' },
  'profile.approvalsEmpty': { en: 'No consents recorded yet.', es: 'Aún no hay consentimientos registrados.' },
  'profile.consent18': { en: '18+ unlocked lane — consent given', es: 'Carril desbloqueado 18+ — consentimiento dado' },
  'profile.approved': { en: 'You approved', es: 'Aprobaste' },
  'profile.shareCards': { en: 'Share my avatar', es: 'Comparte mi avatar' },
  'profile.today': { en: 'Today', es: 'Hoy' },
  'profile.you': { en: 'You', es: 'Tú' },
  'profile.share': { en: 'Share', es: 'Compartir' },
  'profile.copied': { en: 'Copied', es: 'Copiado' },
  'profile.back': { en: 'Back', es: 'Atrás' },
  'profile.files': { en: 'System files', es: 'Archivos del sistema' },
  'profile.allSettings': { en: 'All settings', es: 'Todos los ajustes' },
  'library.tabArtifacts': { en: 'Artifacts', es: 'Artefactos' },
  'library.tabMedia': { en: 'Media', es: 'Medios' },
  'settings.title': { en: 'Settings', es: 'Ajustes' },
  'settings.plan': { en: 'Your plan', es: 'Tu plan' },
  'settings.free': { en: 'Free', es: 'Gratis' },
  'settings.premium': { en: 'Anthony ASI Premium', es: 'Anthony ASI Premium' },
  'settings.manage': { en: 'Manage subscription', es: 'Gestionar suscripción' },
  'settings.chatsToday': { en: 'Chats used', es: 'Chats usados' },
  'settings.imagesToday': { en: 'Images used', es: 'Imágenes usadas' },
  'settings.notLive': { en: 'Not live in the app yet', es: 'Aún no activo en la app' },
  'settings.vaultNote': { en: 'Credentials live in the house Secure Vault — never inside the app', es: 'Las credenciales viven en la bóveda segura de la casa — nunca dentro de la app' },
  'settings.guest': { en: 'Guest — sign in to save your work', es: 'Invitado — inicia sesión para guardar tu trabajo' },
  'settings.signIn': { en: 'Sign in', es: 'Iniciar sesión' },
  'settings.logOut': { en: 'Log out', es: 'Cerrar sesión' },
  'settings.thisDevice': { en: 'This device', es: 'Este dispositivo' },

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
  /* ---- App family on Google Play (Oct 30, 2026) ---- */
  'apps.feedTitle': { en: 'Our apps are on Google Play', es: 'Nuestras aplicaciones están en Google Play' },
  'apps.feedBody': {
    en: 'Anthony Asi and the whole Willow Rain family — flik Mobile, Crazy Town, Obsidian City, and Willow Rain Services — are live on Google Play. Free to install.',
    es: 'Anthony Asi y toda la familia Willow Rain — flik Mobile, Crazy Town, Obsidian City y Willow Rain Services — ya están en Google Play. Instalación gratuita.',
  },
  'apps.sideTitle': { en: 'On Google Play', es: 'En Google Play' },
  'apps.dismiss': { en: 'Dismiss', es: 'Descartar' },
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
