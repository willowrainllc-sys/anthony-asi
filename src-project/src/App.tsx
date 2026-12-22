import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Conversation, Message, AppSettings, ChatImage, DEFAULT_PERSONA, LEGACY_DEFAULT_PERSONA, modelShortLabel } from './types';
import { Sidebar, AppView } from './components/Sidebar';
import {
  CharactersScreen,
  DomainScreen,
  BurnScreen,
  StakeScreen,
  ApiScreen,
  ImageScreen,
  VideoScreen,
  HistoryScreen,
  JobsScreen,
  WorldView,
} from './components/WorldScreens';
import { ChatArea } from './components/ChatArea';
import { BrowserScreen, ConnectorsScreen, ComputerScreen } from './components/AgentScreens';
import {
  apiUrl,
  authHeaders,
  connectorSummaryLine,
  createAgentTask,
  fetchAllConnectors,
  listAgentTasks,
  type ServerUsage,
} from './lib/api';
import { AntsHome, CreateAntScreen, AntToolsScreen, AntTasksScreen } from './components/AntsScreens';
import WelcomeScreen from './components/WelcomeScreen';
import CookieConsent from './components/CookieConsent';
import {
  CHIEF_ID,
  antPersona,
  antStatusLine,
  buildBriefMarkdown,
  buildIntakeClose,
  deleteAnt as deleteStoredAnt,
  latestArtifactForConversation,
  loadAnts,
  loadApprovals,
  saveAnt,
  saveApproval,
  setAntsScope,
  templateById,
  ANT_TEMPLATES,
  type AntDef,
  type ApprovalItem,
  type BriefToolLine,
  type IntakeOption,
} from './lib/ants';
import { restoreFromFunctionalCookies, syncFunctionalCookies } from './lib/cookies';
import { setBotsScope } from './lib/bots';
import BotConnectors from './components/BotConnectors';
import { MemoryPage } from './components/MemoryPage';
import { ReviewsPage } from './components/ReviewsPage';
import { AuthModal } from './components/AuthModal';
import { SettingsModal } from './components/Modals/SettingsModal';
import { LinksModal, type LinkType } from './components/Modals/LinksModal';
import { OwnerDeckModal } from './components/Modals/OwnerDeckModal';
import { ImageModal } from './components/Modals/ImageModal';
import {
  AuthUser,
  captureSessionFromUrl,
  currentUser,
  onAuthChange,
  requestAccountDeletion,
  signOut,
} from './lib/supabase';
import {
  GUEST_SCOPE,
  MemoryItem,
  UsageState,
  TaskItem,
  ArtifactItem,
  loadConversations,
  saveConversations,
  loadMemories,
  saveMemories,
  loadUsage,
  saveUsage,
  loadTasks,
  saveTasks,
  loadArtifacts,
  saveArtifacts,
  migrateGuestData,
  scheduleRemoteSync,
  deleteRemoteMemory,
  deleteRemoteConversation,
  deleteRemoteTask,
  deleteRemoteArtifact,
  buildFullExport,
  downloadTextFile,
} from './lib/store';
import { ArtifactViewer, QuickAction, QUICK_ACTIONS } from './components/TaskPanel';
import { TabBar, type AppTab } from './components/TabBar';
import { NamePlate, type PlateFeedLine } from './components/NamePlate';
import { matchBrowserWindowAsk } from './lib/browserIntent';
import {
  UNLOCKED_LANE_FLAG,
  detectExplicitAsk,
  unlockedConsent,
  unlockedConsentAt,
  storeUnlockedConsent,
} from './lib/unlockedLane';
import { UnlockedGateModal } from './components/UnlockedGateModal';
import {
  ProfileHub,
  type ActivityEntry,
  type ApprovalHistoryEntry,
  type BrowserTaskEntry,
  type CrewCard,
  type FileFolder,
} from './components/ProfileHub';
import { SettingsPage } from './components/SettingsPage';
import { headFor } from './components/AntAvatar';
import {
  FeedView,
  IdeasView,
  GoalsView,
  LibraryView,
  type FeedItem,
  type IdeaCard,
} from './components/TabViews';
import { t as tr } from './lib/lang';
import { TasksModal } from './components/Modals/TasksModal';
import { PaywallModal } from './components/Modals/PaywallModal';
import { HouseAdPopup, PartnerPopup } from './components/HouseAds';
import {
  SubscriptionProvider,
  useSubscription,
  PRO_MODEL_ID,
  FREE_MODEL_ID,
} from './lib/subscription';

const STORAGE_SETTINGS_KEY = 'anthony_asi_settings_v1';
const MEMORY_ENABLED_KEY = 'anthony_asi_memory_enabled_v1';
/* The old save-prompt dismissal key (anthony_asi_save_prompt_dismissed_v1)
   is retired with the in-stream card — owner order, Oct 24 2026. The
   sidebar "Save my work" item never needs dismissing. */

type View = AppView;

function freshConversation(): Conversation {
  const id = `mission-${Date.now()}`;
  return { id, title: 'New chat', createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
}

/** Explicit "remember …" / "note that …" requests become visible memories. */
function extractMemoryRequest(text: string): string | null {
  const m = text.match(
    /^\s*(?:please\s+)?(?:remember|note|save)\s+(?:that\s+|this:\s*)?(.{3,240})$/i
  );
  if (!m) return null;
  const fact = m[1].trim().replace(/\.*\s*$/, '');
  if (!fact) return null;
  return fact.charAt(0).toUpperCase() + fact.slice(1) + '.';
}

function AppShell() {
  /* ---------------- Auth ---------------- */
  const [user, setUser] = useState<AuthUser | null>(() => currentUser());
  const scope = user?.id || GUEST_SCOPE;

  /* ------------- Subscription (single source of truth) ------------- */
  const subscription = useSubscription();
  const { setScope: setSubscriptionScope, isProSubscriber } = subscription;
  useEffect(() => {
    setSubscriptionScope(scope);
    // Ants scope follows the same identity; the cookie layer restores
    // functional mirrors (counters/theme) before the crew state loads.
    setAntsScope(scope);
    setBotsScope(scope);
    restoreFromFunctionalCookies(scope);
    setAnts(loadAnts());
    setApprovals(loadApprovals());
  }, [scope, setSubscriptionScope]);
  const [paywallOpen, setPaywallOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Complete magic-link / OAuth returns, then adopt the session.
    captureSessionFromUrl().then((signedIn) => {
      if (!cancelled && signedIn) setUser(signedIn);
    });
    const off = onAuthChange((u) => setUser(u));
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  // Guest data migrates into the account on sign-in (ask-before-account
  // with conversion — the first conversation is never thrown away).
  const prevUserRef = useRef<AuthUser | null>(user);
  useEffect(() => {
    const prev = prevUserRef.current;
    prevUserRef.current = user;
    if (user && !prev) {
      const migrated = migrateGuestData(user.id);
      // Reload this scope now that migration may have merged guest data in.
      setConversations(loadConversations(user.id) || []);
      setMemories(loadMemories(user.id));
      setUsage(loadUsage(user.id));
      setTasks(loadTasks(user.id));
      setArtifacts(loadArtifacts(user.id));
      if (migrated) console.info('Guest data migrated into the signed-in account.');
    }
    if (!user && prev) {
      // Signed out — back to the (now empty) guest scope.
      setConversations(loadConversations(GUEST_SCOPE) || []);
      setMemories(loadMemories(GUEST_SCOPE));
      setUsage(loadUsage(GUEST_SCOPE));
      setTasks(loadTasks(GUEST_SCOPE));
      setArtifacts(loadArtifacts(GUEST_SCOPE));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  /* ---------------- Settings ---------------- */
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (saved) {
        const parsed = { webSearch: false, ...JSON.parse(saved) };
        // Migrate anyone still on the pre-rebuild cage persona to the new
        // general-assistant default; custom personas are left untouched.
        if (parsed.persona === LEGACY_DEFAULT_PERSONA) parsed.persona = DEFAULT_PERSONA;
        return parsed;
      }
    } catch (e) {
      console.warn('Failed to load settings:', e);
    }
    return {
      persona: DEFAULT_PERSONA,
      model: 'deepseek/deepseek-v4.1-flash-1017',
      webSearch: false,
      autoSpeak: false,
      ttsProvider: 'gemini',
      ttsVoice: 'Puck',
      speechRate: 1.0,
      stormEffects: true,
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
    // Functional-cookie mirror (consent-gated inside the helper).
    syncFunctionalCookies(scope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  /* ---------------- Per-user data (scoped) ---------------- */
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const loaded = loadConversations(scope);
    return loaded && loaded.length > 0 ? loaded : [freshConversation()];
  });
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadMemories(scope));
  const [usage, setUsage] = useState<UsageState>(() => loadUsage(scope));
  // Chat-driven browser navigation (round-2): when the assistant opens
  // a page/search (SSE action frame), App switches to the Browser
  // screen and hands it this request; the nonce makes repeat opens of
  // the same URL re-fire the load.
  const [browserRequest, setBrowserRequest] = useState<{
    url?: string;
    nonce: number;
  } | null>(null);
  // Server-side daily usage (tier caps) as last reported by the API —
  // drives the "chats left today" note in the top bar. Null until the
  // first metered response lands.
  const [serverUsage, setServerUsage] = useState<ServerUsage | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks(scope));
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>(() => loadArtifacts(scope));
  /* GrokBot rebuild: the Ants crew + approval cards (lib/ants.ts,
     scoped like every other store) and the welcome/cookie layers. */
  const [ants, setAnts] = useState<AntDef[]>(() => loadAnts());
  const [approvals, setApprovals] = useState<ApprovalItem[]>(() => loadApprovals());
  const [editingAnt, setEditingAnt] = useState<AntDef | null>(null);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [cookiesForceOpen, setCookiesForceOpen] = useState(false);
  const [expandedArtifact, setExpandedArtifact] = useState<ArtifactItem | null>(null);
  /* NO load screen (white-system build, Oct 25 2026): the old branded
     "M" splash — inline in index.html plus this React handoff — is
     removed by the owner's order. The app mounts straight onto the
     welcome door (signed-out) or the shell (signed-in). */
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MEMORY_ENABLED_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id || '');
  const [view, setView] = useState<View>('chat');
  /* Five-tab structure (Oct 25 2026): Chat hosts the existing view
     family (chat + channels); Feed / Ideas / Goals / Library are
     their own views over the same real stores. */
  const [tab, setTab] = useState<AppTab>('chat');

  // Persist + best-effort remote sync whenever scoped data changes.
  useEffect(() => {
    saveConversations(scope, conversations);
    if (user) scheduleRemoteSync(user.id, conversations, memories, usage, tasks, artifacts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, scope]);
  useEffect(() => {
    saveMemories(scope, memories);
    if (user) scheduleRemoteSync(user.id, conversations, memories, usage, tasks, artifacts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memories, scope]);
  useEffect(() => {
    saveTasks(scope, tasks);
    saveArtifacts(scope, artifacts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, artifacts, scope]);
  useEffect(() => {
    saveUsage(scope, usage);
    // Functional-cookie mirror of the counters (consent-gated).
    syncFunctionalCookies(scope);
  }, [usage, scope]);
  useEffect(() => {
    try {
      localStorage.setItem(MEMORY_ENABLED_KEY, memoryEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [memoryEnabled]);

  // Keep activeId valid for the current scope.
  useEffect(() => {
    if (conversations.length === 0) {
      const fresh = freshConversation();
      setConversations([fresh]);
      setActiveId(fresh.id);
    } else if (!conversations.some((c) => c.id === activeId)) {
      setActiveId(conversations[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations]);

  /* ---------------- UI state ---------------- */
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  // PROOF F21: which Settings tab a deep link asked for (API screen's
  // "Manage in Settings" means the Account tab).
  const [settingsTab, setSettingsTab] = useState<'persona' | 'model' | 'voice' | 'theme' | 'account'>('persona');
  const openSettings = useCallback(
    (tab: 'persona' | 'model' | 'voice' | 'theme' | 'account' = 'persona') => {
      setSettingsTab(tab);
      setIsSettingsOpen(true);
    },
    []
  );
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  // Made videos live as session blob URLs (the status endpoint streams
  // the MP4 bytes to the browser; nothing durable is claimed for them).
  const [generatedVideos, setGeneratedVideos] = useState<string[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [memoryNote, setMemoryNote] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<null | 'save-progress' | 'account'>(null);
  const [linkModal, setLinkModal] = useState<LinkType | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const answeredOnceRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0] || null;

  const firstName = user?.email ? user.email.split('@')[0] : null;

  // Owner order (Oct 24 2026): the guest save prompt no longer interrupts
  // the chat after the first answer. The action lives in the sidebar as
  // "Save my work" (guests only) and opens the same 'save-progress' flow.

  /* ---------------- Conversation handlers ---------------- */
  const handleNewChat = useCallback(() => {
    const newConv = freshConversation();
    setConversations((prev) => [newConv, ...prev]);
    setActiveId(newConv.id);
    setView('chat');
    setMemoryNote(null);
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (user) deleteRemoteConversation(user.id, id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [user]
  );

  const handleRenameConversation = useCallback((id: string, newTitle: string) => {
    const t = newTitle.trim();
    if (!t) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: t, updatedAt: Date.now() } : c))
    );
  }, []);

  const handleTogglePin = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned, updatedAt: Date.now() } : c))
    );
  }, []);

  const handleToggleArchive = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, archived: !c.archived, updatedAt: Date.now() } : c))
    );
  }, []);

  const handleDeleteAllConversations = useCallback(() => {
    if (user) conversations.forEach((c) => deleteRemoteConversation(user.id, c.id));
    const fresh = freshConversation();
    setConversations([fresh]);
    setActiveId(fresh.id);
    setView('chat');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, conversations]);

  const handleStopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeId) return c;
        const lastIdx = c.messages.length - 1;
        if (lastIdx >= 0 && c.messages[lastIdx].isStreaming) {
          const updatedMessages = [...c.messages];
          updatedMessages[lastIdx] = { ...updatedMessages[lastIdx], isStreaming: false };
          return { ...c, messages: updatedMessages };
        }
        return c;
      })
    );
  }, [activeId]);

  // Keyboard shortcuts (gap-closure): Cmd/Ctrl+K focuses the thread
  // search in the sidebar; Cmd/Ctrl+Shift+O starts a new chat.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && (e.key === 'O' || e.key === 'o')) {
        e.preventDefault();
        handleNewChat();
      } else if (mod && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsSidebarOpen(true);
        setTimeout(() => {
          document.querySelector<HTMLInputElement>('[data-testid="thread-search"]')?.focus();
        }, 60);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleNewChat]);

  /* ---------------- Memory handlers ---------------- */
  const addMemory = useCallback(
    (text: string, memScope = 'General') => {
      const item: MemoryItem = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text,
        scope: memScope,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setMemories((prev) => [item, ...prev]);
      return item;
    },
    []
  );

  const handleDeleteMemory = useCallback(
    (id: string) => {
      if (user) deleteRemoteMemory(user.id, id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
      setMemoryNote((note) => (note && memories.find((m) => m.id === id)?.text === note ? null : note));
    },
    [user, memories]
  );

  /* ---------------- Usage metering ---------------- */
  const incrementUsage = useCallback(() => {
    setUsage((prev) => {
      const fresh = loadUsage(scope);
      const base = prev.weekStart === fresh.weekStart ? prev : fresh;
      return { used: base.used + 1, weekStart: base.weekStart };
    });
  }, [scope]);

  /* ---------------- Send ---------------- */
  /* Agent identity (Profile Hub): the owner can rename the agent
   * and change its avatar — real choices, persisted per device. */
  const [agentName, setAgentName] = useState<string>(() => {
    try {
      return window.localStorage.getItem('anthony_asi_agent_name_v1') || 'Anthony ASI';
    } catch {
      return 'Anthony ASI';
    }
  });
  const [agentAvatar, setAgentAvatar] = useState<string>(() => {
    try {
      return window.localStorage.getItem('anthony_asi_agent_avatar_v1') || '/images/heads/head-chief.webp';
    } catch {
      return '/images/heads/head-chief.webp';
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('anthony_asi_agent_name_v1', agentName);
    } catch { /* private mode */ }
  }, [agentName]);
  useEffect(() => {
    try {
      window.localStorage.setItem('anthony_asi_agent_avatar_v1', agentAvatar);
    } catch { /* private mode */ }
  }, [agentAvatar]);

  /* The Share pill docks into the top bar on EVERY app tab (owner
   * fix: it used to fall back to a bottom seat on Feed/Library and
   * overlap the tab row). index.css keys the dock to this class. */
  useEffect(() => {
    document.documentElement.classList.add('aa-app-mounted');
    return () => document.documentElement.classList.remove('aa-app-mounted');
  }, []);

  /* 18+ unlocked-lane gate: the held ask while the consent prompt
   * is up (Amendment 4). */
  const [unlockedGateText, setUnlockedGateText] = useState<string | null>(null);

  /* Self-upload video task (Amendment 4C): the pending upload
   * waiting for its instruction. */
  const [pendingVideo, setPendingVideo] = useState<{ taskId: string; name: string } | null>(null);
  const pendingVideoRef = useRef<{ taskId: string; name: string } | null>(null);

  /* Append a user message + a finished assistant message to the
   * active conversation (creating one if needed) — the shared
   * shape behind the instant action answers (window card,
   * unlocked lane, video tasks). No model call is spent. */
  const appendExchange = (
    userText: string,
    assistant: Partial<Message> & { content: string },
  ) => {
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: Date.now(),
    };
    const asstMsg: Message = {
      id: `asst-${Date.now() + 1}`,
      role: 'assistant',
      timestamp: Date.now() + 1,
      ...assistant,
    };
    const conv = conversations.find((c) => c.id === activeId) || null;
    if (!conv) {
      const newConv: Conversation = {
        id: `mission-${Date.now()}`,
        title: userText.slice(0, 30) || 'New chat',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [userMsg, asstMsg],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(newConv.id);
    } else {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conv.id) return c;
          const updatedTitle =
            (c.title === 'New chat' || c.title === 'New Mission') && userText
              ? userText.slice(0, 32).trim() + (userText.length > 32 ? '...' : '')
              : c.title;
          return {
            ...c,
            title: updatedTitle,
            updatedAt: Date.now(),
            messages: [...c.messages, userMsg, asstMsg],
          };
        }),
      );
    }
  };

  /* Self-upload: picking a video creates its tracked task at once;
   * the user's next message becomes the instruction (handled in
   * handleSendMessage via pendingVideoRef). */
  const handleVideoTask = (file: File) => {
    const taskId = `task-${Date.now()}`;
    const task: TaskItem = {
      id: taskId,
      title: `Video task — ${file.name}`,
      kind: 'chat',
      status: 'running',
      conversationId: activeId ?? 'chat',
      prompt: '(awaiting instruction)',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setTasks((prev) => [task, ...prev]);
    const pv = { taskId, name: file.name };
    pendingVideoRef.current = pv;
    setPendingVideo(pv);
  };

  const handleSendMessage = useCallback(
    async (text: string, image?: ChatImage) => {
      if (!text && !image) return;

      // Explicit "remember …" requests are saved to Visible Memory and
      // announced in chat the moment they happen (blueprint §2).
      if (memoryEnabled && text) {
        const fact = extractMemoryRequest(text);
        if (fact && !image) {
          addMemory(fact);
          setMemoryNote(fact.replace(/\.$/, ''));
        }
      }

      // 18+ UNLOCKED LANE GATE (Amendment 4, Venice-style): an
      // explicit ask first meets ONE consent prompt — confirm 18+
      // and agree to the rules. Consent is stored per user, so it
      // is never re-asked per message; declining keeps the standard
      // lane and the ask does not send. A consented ask gets the
      // honest not-seated answer while no unlocked model is seated
      // — the standard model never fakes an unlocked reply.
      if (text && !image && UNLOCKED_LANE_FLAG && detectExplicitAsk(text)) {
        if (!unlockedConsent(scope)) {
          setUnlockedGateText(text);
          return;
        }
        appendExchange(text, { content: tr('unlocked.notSeated') });
        return;
      }

      // SELF-UPLOAD VIDEO TASK (Amendment 4C): a message sent
      // while a video upload is pending becomes that task's
      // instruction — tracked in Tasks & Results with an honest
      // status (the media engine on the Lenovo is not lit yet, so
      // the task waits there; the video never leaves the device).
      const pv = pendingVideoRef.current;
      if (text && !image && pv) {
        pendingVideoRef.current = null;
        setPendingVideo(null);
        setTasks((prev) =>
          prev.map((tk) =>
            tk.id === pv.taskId
              ? { ...tk, title: `Video — ${text.slice(0, 44)}`, prompt: text, updatedAt: Date.now() }
              : tk,
          ),
        );
        appendExchange(text, { content: tr('video.taskNote') });
        return;
      }

      // APPS = ACTIONS (owner verdict, Oct 25 2026): "pull up the
      // browser window" is an ACTION, not a chat topic. Root cause
      // of the dead ask: the only road from chat to the browser was
      // a server SSE action frame — when the model answered in words
      // instead of emitting the frame, nothing fired; and when the
      // frame did fire, the app yanked the user out of the chat to
      // the full Browser screen. The ask is now matched HERE, on the
      // client, and answered with the Obsidian Browser window card
      // in the stream (lib/browserIntent.ts). No model call is spent.
      if (text && !image) {
        const windowAsk = matchBrowserWindowAsk(text);
        if (windowAsk) {
          const userMsg: Message = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: text,
            timestamp: Date.now(),
          };
          const cardMsg: Message = {
            id: `asst-${Date.now() + 1}`,
            role: 'assistant',
            content: tr('window.here'),
            windowCard: { url: windowAsk.url, driver: 'you' },
            timestamp: Date.now() + 1,
          };
          const conv = conversations.find((c) => c.id === activeId) || null;
          if (!conv) {
            const newConv: Conversation = {
              id: `mission-${Date.now()}`,
              title: text.slice(0, 30) || 'New chat',
              createdAt: Date.now(),
              updatedAt: Date.now(),
              messages: [userMsg, cardMsg],
            };
            setConversations((prev) => [newConv, ...prev]);
            setActiveId(newConv.id);
          } else {
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== conv.id) return c;
                const updatedTitle =
                  (c.title === 'New chat' || c.title === 'New Mission') && text
                    ? text.slice(0, 32).trim() + (text.length > 32 ? '...' : '')
                    : c.title;
                return {
                  ...c,
                  title: updatedTitle,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMsg, cardMsg],
                };
              })
            );
          }
          return;
        }
      }

      const userMsgId = `user-${Date.now()}`;
      const assistantMsgId = `asst-${Date.now() + 1}`;

      const userMessage: Message = {
        id: userMsgId,
        role: 'user',
        content: text,
        image,
        timestamp: Date.now(),
      };
      const pendingAssistantMessage: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now() + 1,
        isStreaming: true,
      };

      let currentConvId = activeId;
      const convAtSend = conversations.find((c) => c.id === activeId) || null;
      if (!convAtSend) {
        currentConvId = `mission-${Date.now()}`;
        const newConv: Conversation = {
          id: currentConvId,
          title: text.slice(0, 30) || 'New chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [userMessage, pendingAssistantMessage],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(currentConvId);
      } else {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentConvId) return c;
            const updatedTitle =
              (c.title === 'New chat' || c.title === 'New Mission') && text
                ? text.slice(0, 32).trim() + (text.length > 32 ? '...' : '')
                : c.title;
            return {
              ...c,
              title: updatedTitle,
              updatedAt: Date.now(),
              messages: [...c.messages, userMessage, pendingAssistantMessage],
            };
          })
        );
      }

      const setAssistantContent = (content: string) =>
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentConvId) return c;
            return {
              ...c,
              messages: c.messages.map((m) => (m.id === assistantMsgId ? { ...m, content } : m)),
            };
          })
        );

      // Image-generation requests ("create an image of …") via /api/image/generate
      const isImageRequest =
        text.toLowerCase().startsWith('create an image') ||
        text.toLowerCase().startsWith('create image') ||
        text.toLowerCase().startsWith('generate an image') ||
        text.toLowerCase().startsWith('generate image');

      if (isImageRequest) {
        setIsStreaming(true);
        try {
          const imagePrompt = text.replace(/^(create|generate)\s+(an\s+)?image(\s+of)?/i, '').trim();
          const res = await fetch(apiUrl('/api/image/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
            body: JSON.stringify({ prompt: imagePrompt || text }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({} as any));
            if (res.status === 429 && errData?.error === 'daily_limit') {
              // Daily image cap (server tier gate) — show the limit
              // message as the reply; do NOT fall through to chat.
              setServerUsage({
                tier: errData.tier, kind: errData.kind, used: errData.used,
                limit: errData.limit, resetsAt: errData.resetsAt,
              });
              setAssistantContent(errData.message || "You've reached today's image limit.");
              setConversations((prev) =>
                prev.map((c) =>
                  c.id !== currentConvId
                    ? c
                    : {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                        ),
                      }
                )
              );
              setIsStreaming(false);
              return;
            }
            throw new Error(errData.message || errData.error || 'Failed to generate image');
          }
          const data = await res.json();
          incrementUsage();
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== currentConvId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content: data.isConceptGraphic
                          ? `The image maker couldn't make a real picture of that yet, so this is a labeled concept placeholder for: "${imagePrompt || text}".` +
                            (data.notice ? "\n\n" + data.notice : "") +
                            (data.providerError ? "\n\nProvider said: " + (data.providerError.status ?? "") + " \u2014 " + (data.providerError.message ?? "") : "")
                          : `Here is the image generated for: "${imagePrompt || text}".\n\nCrafted via Gemini Image. Click the preview to inspect or download.`,
                        generatedImage: data.imageUrl,
                        isStreaming: false,
                      }
                    : m
                ),
              };
            })
          );
          setIsStreaming(false);
          answeredOnceRef.current = true;
          return;
        } catch (err: any) {
          console.warn('Direct image generation failed, falling back to chat streaming:', err);
        }
      }

      // Video-generation requests ("create a video of …") via
      // /api/video/generate + /api/video/status (Amendment 4A). The
      // pipeline answers honestly: warming_up (no provider seated)
      // becomes a plain note naming the provider state — never a
      // fake player; a returned render attaches as generatedVideo.
      const isVideoRequest =
        /^(create|generate|make)(\s+me)?\s+(a\s+)?video\b/i.test(text.trim());
      if (isVideoRequest) {
        const finishNote = (note: string) => {
          setAssistantContent(note);
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== currentConvId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                    ),
                  }
            )
          );
          setIsStreaming(false);
          answeredOnceRef.current = true;
        };
        setIsStreaming(true);
        try {
          const videoPrompt = text
            .replace(/^(create|generate|make)(\s+me)?\s+(a\s+)?video(\s+of)?/i, '')
            .trim();
          const res = await fetch(apiUrl('/api/video/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
            body: JSON.stringify({ prompt: videoPrompt || text }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({} as any));
            if (res.status === 429 && errData?.error === 'daily_limit') {
              setServerUsage({
                tier: errData.tier, kind: errData.kind, used: errData.used,
                limit: errData.limit, resetsAt: errData.resetsAt,
              });
              finishNote(errData.message || "You've reached today's video limit.");
              return;
            }
            throw new Error(errData.message || errData.error || 'Failed to generate video');
          }
          const data = await res.json();
          if (data.status === 'warming_up' || !data.operationName) {
            finishNote(
              "The video maker isn't warmed up yet, so no video was made." +
                (data.providerError?.message ? `\n\nProvider said: ${data.providerError.message}` : '')
            );
            return;
          }
          setAssistantContent('Rendering your video…');
          const op = encodeURIComponent(data.operationName);
          let done = false;
          for (let i = 0; i < 27 && !done; i++) {
            await new Promise((r) => setTimeout(r, 10000));
            const sres = await fetch(apiUrl(`/api/video/status?name=${op}`), {
              headers: { ...(await authHeaders()) },
            });
            const ctype = sres.headers.get('content-type') || '';
            if (ctype.includes('video/mp4')) {
              const blob = await sres.blob();
              const videoUrl = URL.createObjectURL(blob);
              incrementUsage();
              setConversations((prev) =>
                prev.map((c) => {
                  if (c.id !== currentConvId) return c;
                  return {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: `Here is the video for: "${videoPrompt || text}".`,
                            generatedVideo: videoUrl,
                            isStreaming: false,
                          }
                        : m
                    ),
                  };
                })
              );
              setIsStreaming(false);
              answeredOnceRef.current = true;
              done = true;
            } else {
              const sdata = await sres.json().catch(() => ({} as any));
              if (sdata.status === 'failed' || sdata.status === 'provider_error') {
                finishNote(
                  "The video render didn't finish, so no video was made." +
                    (sdata.providerError?.message ? `\n\nProvider said: ${sdata.providerError.message}` : '')
                );
                done = true;
              }
            }
          }
          if (!done) {
            finishNote('Your video is still rendering — ask me again in a bit and I\'ll check on it. No fake finish line: it is not done yet.');
          }
          return;
        } catch (err: any) {
          console.warn('Direct video generation failed, falling back to chat streaming:', err);
        }
      }

      // URL reading: the first link in the message is fetched via
      // /api/fetch-url and attached as labeled context (displayed message
      // stays as typed; a failed read never blocks the send).
      let outboundText = text;
      const urlMatch = text.match(/https?:\/\/[^\s]+/);
      if (urlMatch) {
        const targetUrl = urlMatch[0].replace(/[)\].,;!?]+$/, '');
        setAssistantContent('Reading link…');
        try {
          const linkRes = await fetch(apiUrl('/api/fetch-url'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl }),
          });
          if (linkRes.ok) {
            const linkData = await linkRes.json();
            if (linkData?.text) {
              outboundText = `${text}\n\n---\n[Content from linked page${linkData.title ? `: "${linkData.title}"` : ''} — source: ${linkData.url || targetUrl}]\n${linkData.text}`;
            }
          }
        } catch (linkErr) {
          console.warn('Link read failed, continuing without page context:', linkErr);
        }
        setAssistantContent('');
      }

      const conversationHistory = (convAtSend?.messages || []).map((m) => ({
        role: m.role,
        content: m.content,
        image: m.image ? { data: m.image.data, mimeType: m.image.mimeType } : undefined,
      }));
      conversationHistory.push({
        role: 'user',
        content: outboundText,
        image: image ? { data: image.data, mimeType: image.mimeType } : undefined,
      });

      setIsStreaming(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await fetch(apiUrl('/api/chat/stream'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({
            messages: conversationHistory,
            // Ant threads carry their own brief (Conversation.persona);
            // ordinary chats keep the settings persona, unchanged.
            persona: convAtSend?.persona || settings.persona,
            model: settings.model,
            webSearch: settings.webSearch === true,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          // Daily cap (server tier gate): the reply IS the limit
          // message — show it in the bubble, don't dress it as an error.
          if (response.status === 429) {
            const errData = await response.json().catch(() => ({} as any));
            if (errData?.error === 'daily_limit') {
              setServerUsage({
                tier: errData.tier, kind: errData.kind, used: errData.used,
                limit: errData.limit, resetsAt: errData.resetsAt,
              });
              setAssistantContent(errData.message || "You've reached today's message limit.");
              setConversations((prev) =>
                prev.map((c) =>
                  c.id !== currentConvId
                    ? c
                    : {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                        ),
                      }
                )
              );
              return;
            }
          }
          throw new Error(`HTTP ${response.status}: Failed to reach assistant server`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('Unable to read streaming response');

        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.replace(/^data:\s*/, '');
            if (dataStr === '[DONE]') break;
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.usage) {
                // Server usage frame (tier caps) — feeds the top bar.
                setServerUsage(parsed.usage as ServerUsage);
                continue;
              }
              if (parsed.action?.type === 'open_browser') {
                // The assistant opened a page: the window lands IN
                // the stream as the Obsidian Browser card (the Ant
                // is driving) — the chat is never yanked away to the
                // full screen (Amendment 3, Oct 25 2026). The card's
                // Open full expands into the Browser surface.
                const url =
                  typeof parsed.action.url === 'string'
                    ? parsed.action.url
                    : undefined;
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== currentConvId) return c;
                    return {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, windowCard: { url, driver: 'bot' as const } }
                          : m
                      ),
                    };
                  })
                );
                continue;
              }
              if (parsed.error) throw new Error(parsed.error);
              if (parsed.text) {
                accumulatedText += parsed.text;
                const snapshot = accumulatedText;
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== currentConvId) return c;
                    return {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, content: snapshot } : m
                      ),
                    };
                  })
                );
              }
            } catch (jsonErr) {
              // Ignore partial JSON frames (same tolerance as before).
            }
          }
        }

        incrementUsage();
        answeredOnceRef.current = true;
        // PROOF F7: a stream that ends with NO text must never render
        // as an empty turn — it becomes an error state with Retry.
        const streamCameBackEmpty = accumulatedText.trim().length === 0;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentConvId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      isStreaming: false,
                      ...(streamCameBackEmpty
                        ? {
                            content:
                              'That reply came back empty — nothing was generated. Tap Retry to run it again.',
                            error: true,
                          }
                        : {}),
                    }
                  : m
              ),
            };
          })
        );
      } catch (err: any) {
        if (err.name === 'AbortError') {
          console.log('Stream aborted by user');
        } else {
          console.error('Chat stream error:', err);
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== currentConvId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content:
                          m.content ||
                          `Encountered an issue connecting to Gemini: ${err.message || 'Check server connection.'}`,
                        isStreaming: false,
                        error: true,
                      }
                    : m
                ),
              };
            })
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [activeId, conversations, settings, memoryEnabled, addMemory, incrementUsage]
  );

  const sendRef = useRef(handleSendMessage);
  sendRef.current = handleSendMessage;

  /* -------- Message-level: regenerate / edit-and-resend / retry --------
   * Each truncates the active conversation to just before the relevant
   * user turn, then re-runs the normal send pipeline (same harness,
   * same streaming, same metering). Truncation is explicit and visible:
   * the turns after the edited/regenerated point are replaced. */
  const truncateAndResend = useCallback(
    (userMessageIndexInConv: number, text: string, image?: ChatImage) => {
      const conv = conversations.find((c) => c.id === activeId);
      if (!conv) return;
      const kept = conv.messages.slice(0, userMessageIndexInConv);
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, messages: kept, updatedAt: Date.now() } : c))
      );
      // Send on the next tick so the truncated history is what the
      // pipeline reads (handleSendMessage closes over `conversations`).
      setTimeout(() => {
        void (async () => {
          // Rebuild a one-off send against the truncated history by
          // temporarily reusing handleSendMessage with state already set;
          // the timeout lets React commit the truncation first.
          await sendRef.current(text, image);
        })();
      }, 30);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversations, activeId]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      const conv = conversations.find((c) => c.id === activeId);
      if (!conv || isStreaming) return;
      const idx = conv.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx < 0) return;
      // Find the user turn that produced this reply.
      let userIdx = idx - 1;
      while (userIdx >= 0 && conv.messages[userIdx].role !== 'user') userIdx--;
      if (userIdx < 0) return;
      const u = conv.messages[userIdx];
      truncateAndResend(userIdx, u.content, u.image);
    },
    [conversations, activeId, isStreaming, truncateAndResend]
  );

  const handleRetryMessage = handleRegenerate;

  const handleEditAndResend = useCallback(
    (userMessageId: string, newText: string) => {
      const conv = conversations.find((c) => c.id === activeId);
      if (!conv || isStreaming) return;
      const idx = conv.messages.findIndex((m) => m.id === userMessageId);
      if (idx < 0) return;
      const img = conv.messages[idx].image;
      truncateAndResend(idx, newText, img);
    },
    [conversations, activeId, isStreaming, truncateAndResend]
  );

  const handleContinue = useCallback(() => {
    if (isStreaming) return;
    void sendRef.current('Continue from where you left off. Pick up the previous answer and finish it — do not repeat what you already said.');
  }, [isStreaming]);

  /* -------- Tasks + artifacts management (gap-closure) -------- */
  const handleCancelTask = useCallback(
    (taskId: string) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId && t.status === 'running'
            ? { ...t, status: 'cancelled' as const, error: 'Cancelled by you.', updatedAt: Date.now() }
            : t
        )
      );
      if (pendingTaskRef.current?.taskId === taskId) pendingTaskRef.current = null;
      // If the cancelled task is the in-flight chat run, stop it too.
      handleStopGeneration();
    },
    [handleStopGeneration]
  );

  const handleRetryTask = useCallback(
    (taskId: string) => {
      const t = tasks.find((x) => x.id === taskId);
      if (!t || isStreaming) return;
      setActiveId(t.conversationId);
      setView('chat');
      const retry: TaskItem = {
        ...t,
        id: `task-${Date.now()}`,
        status: 'running',
        error: undefined,
        artifactId: undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      pendingTaskRef.current = { taskId: retry.id };
      setTasks((prev) => [retry, ...prev.filter((x) => x.id !== taskId)]);
      setTimeout(() => void sendRef.current(t.prompt), 40);
    },
    [isStreaming, tasks]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      if (user) deleteRemoteTask(user.id, taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [user]
  );

  const handleRenameArtifact = useCallback((artifactId: string, newTitle: string) => {
    const t = newTitle.trim();
    if (!t) return;
    setArtifacts((prev) => prev.map((a) => (a.id === artifactId ? { ...a, title: t } : a)));
    setExpandedArtifact((prev) => (prev && prev.id === artifactId ? { ...prev, title: t } : prev));
  }, []);

  const handleDeleteArtifact = useCallback(
    (artifactId: string) => {
      if (user) deleteRemoteArtifact(user.id, artifactId);
      setArtifacts((prev) => prev.filter((a) => a.id !== artifactId));
      setExpandedArtifact((prev) => (prev && prev.id === artifactId ? null : prev));
      setTasks((prev) => prev.map((t) => (t.artifactId === artifactId ? { ...t, artifactId: undefined } : t)));
    },
    [user]
  );

  /* Direct message delete (owner ruling, Oct 25 2026): one tap on a
     message's Delete removes exactly that message — no confirm dialog,
     no rename detour. */
  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (!activeId) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeId
            ? { ...c, messages: c.messages.filter((m) => m.id !== messageId), updatedAt: Date.now() }
            : c,
        ),
      );
    },
    [activeId],
  );

  const handleExportAll = useCallback(() => {
    downloadTextFile('anthony-asi-export.json', buildFullExport(scope));
  }, [scope]);

  /* ---------------- Ants: crew, approvals, brief ---------------- */
  const needsYouCount = approvals.filter((a) => a.status === 'pending').length;
  const activeAnt: AntDef | null = activeConversation?.antId
    ? (ants.find((a) => a.id === activeConversation.antId) ?? null)
    : null;

  /** Find-or-create the thread an Ant lives in; returns its id. */
  const ensureAntConversation = useCallback((ant: AntDef): string => {
    const existing = conversationsRef.current.find((c) => c.antId === ant.id && !c.archived);
    if (existing) return existing.id;
    const conv: Conversation = {
      id: `ant-${ant.id}-${Date.now()}`,
      title: ant.name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
      persona: antPersona(ant),
      antId: ant.id,
    };
    setConversations((prev) => [conv, ...prev]);
    return conv.id;
  }, []);

  const openAntChat = useCallback(
    (ant: AntDef) => {
      const id = ensureAntConversation(ant);
      setActiveId(id);
      setView('chat');
      setMemoryNote(null);
    },
    [ensureAntConversation]
  );

  /** Append an assistant message to a thread (used by the brief and
   *  by the creation flowchart's acks / greetings). */
  const appendThreadMessage = useCallback((convId: string, content: string) => {
    const msg: Message = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'assistant',
      content,
      timestamp: Date.now(),
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId ? { ...c, messages: [...c.messages, msg], updatedAt: Date.now() } : c
      )
    );
  }, []);

  const handleSaveAnt = useCallback(
    (ant: AntDef) => {
      const isNew = !editingAnt && !ants.some((a) => a.id === ant.id);
      setAnts(saveAnt(ant));
      // Keep the Ant's thread brief in step with its edited instructions.
      setConversations((prev) =>
        prev.map((c) =>
          c.antId === ant.id ? { ...c, persona: antPersona(ant), title: ant.name } : c
        )
      );
      setEditingAnt(null);
      if (!isNew) {
        openAntChat(ant);
        return;
      }
      /* CREATION FLOWCHART (Amendment 12): the new Ant's chat opens
       * at once in "Starting the conversation" state; the Ant then
       * speaks first — a greeting that states the user's REAL
       * allowance — and the intake chain card opens under it. */
      const convId = ensureAntConversation(ant);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, starting: true, intake: 'pending' as const, intakeStep: 'focus' as const }
            : c
        )
      );
      setActiveId(convId);
      setView('chat');
      setMemoryNote(null);
      const tierLine = isProSubscriber
        ? "You're on Premium: 300 chats and 50 images a day."
        : "You're on the Free plan: 25 chats and 5 images a day. Premium unlocks through the intro training and a passed test — never by payment alone.";
      window.setTimeout(() => {
        appendThreadMessage(
          convId,
          `Hey — I'm ${ant.name}, your ${ant.role} Ant. I'm here whenever you need me. ${tierLine}`
        );
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, starting: false } : c))
        );
      }, 1500);
    },
    [openAntChat, ensureAntConversation, editingAnt, ants, isProSubscriber, appendThreadMessage]
  );

  /* ---------------- Intake chain handlers (Amendment 12) ------------- */

  const handleIntakeFocus = useCallback(
    (convId: string, opt: IntakeOption) => {
      appendThreadMessage(convId, `Got it — ${opt.label.toLowerCase()}.`);
      if (!opt.templateId) {
        // "Something else": the chain closes into free chat.
        appendThreadMessage(
          convId,
          'No boxes, then — tell me in the chat below what you need and I’ll take it from there.'
        );
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId ? { ...c, intake: 'done' as const, intakeBrief: opt.label } : c
          )
        );
        return;
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                intakeStep: 'habitat' as const,
                intakeFocusLabel: opt.label,
                intakeFocusTemplate: opt.templateId,
              }
            : c
        )
      );
    },
    [appendThreadMessage]
  );

  const handleIntakeHandover = useCallback(
    (convId: string, sibling: AntDef, opt: IntakeOption) => {
      const source = conversationsRef.current.find((c) => c.id === convId);
      const sourceAnt = source?.antId ? ants.find((a) => a.id === source.antId) : null;
      appendThreadMessage(
        convId,
        `Got it — ${opt.label.toLowerCase()}. That's ${sibling.name}'s desk — handing you over.`
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId ? { ...c, intake: 'done' as const, intakeBrief: opt.label } : c
        )
      );
      const sibConvId = ensureAntConversation(sibling);
      appendThreadMessage(
        sibConvId,
        `${sourceAnt ? sourceAnt.name : 'Your Ant'} handed you over — ${opt.label.toLowerCase()} is my desk. One quick setup question:`
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === sibConvId
            ? {
                ...c,
                intake: 'pending' as const,
                intakeStep: 'habitat' as const,
                intakeFocusLabel: opt.label,
                intakeFocusTemplate: opt.templateId,
              }
            : c
        )
      );
      setActiveId(sibConvId);
      setView('chat');
      setMemoryNote(null);
    },
    [appendThreadMessage, ensureAntConversation, ants]
  );

  const handleIntakeHabitat = useCallback(
    (convId: string, habitatLabel: string) => {
      const conv = conversationsRef.current.find((c) => c.id === convId);
      if (!conv) return;
      const ant = conv.antId ? ants.find((a) => a.id === conv.antId) : null;
      const focusLabel = conv.intakeFocusLabel ?? 'Your focus';
      appendThreadMessage(convId, `Got it — ${habitatLabel.toLowerCase()}.`);
      // The chain ENDS in configuration: focus + habitat are written
      // into the Ant's brief (its instructions), not just summarized.
      if (ant && !ant.instructions.includes('Focus:')) {
        const updated = {
          ...ant,
          instructions: `${ant.instructions}\nFocus: ${focusLabel}. Habitat: ${habitatLabel}.`,
        };
        setAnts(saveAnt(updated));
        setConversations((prev) =>
          prev.map((c) => (c.antId === ant.id ? { ...c, persona: antPersona(updated) } : c))
        );
      }
      const close = buildIntakeClose(conv.intakeFocusTemplate ?? null, focusLabel, habitatLabel);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, intake: 'done' as const, intakeBrief: focusLabel, intakeClose: close }
            : c
        )
      );
    },
    [appendThreadMessage, ants]
  );

  const handleIntakeDismiss = useCallback((convId: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId ? { ...c, intake: 'dismissed' as const, intakeClose: undefined } : c
      )
    );
  }, []);

  const handleIntakeCloseClear = useCallback((convId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, intakeClose: undefined } : c))
    );
  }, []);

  const handleDeleteAnt = useCallback(
    (ant: AntDef) => {
      setAnts(deleteStoredAnt(ant.id));
      setEditingAnt(null);
      setView('ants');
      // The Ant's threads stay as ordinary chats (user data is never
      // deleted by removing a crew member); their brief stops applying
      // because the Ant no longer resolves in the roster.
    },
    []
  );

  const handleToggleAntPause = useCallback((ant: AntDef) => {
    setAnts(saveAnt({ ...ant, paused: !ant.paused }));
  }, []);

  const handleDismissApproval = useCallback((a: ApprovalItem) => {
    setApprovals(saveApproval({ ...a, status: 'dismissed', updatedAt: Date.now() }));
  }, []);

  /** Approve = submit to the REAL task engine. Posting is owner-gated
   *  there: the task parks (blocked-gate / needs-owner) and the card
   *  updates to say exactly that. Nothing is ever posted from here. */
  const handleApproveApproval = useCallback(async (a: ApprovalItem) => {
    try {
      const { task } = await createAgentTask('post', { text: a.detail, title: a.title });
      const engineNote =
        (typeof task.result?.note === 'string' && task.result.note) ||
        (typeof task.result?.summary === 'string' && task.result.summary) ||
        '';
      const note =
        engineNote ||
        (task.status === 'blocked-gate'
          ? 'The task engine parked this at the owner gate — posting needs the owner step on the app computer. Nothing was posted.'
          : `The task engine recorded this as "${task.status}". Nothing goes live without the owner step.`);
      setApprovals(
        saveApproval({
          ...a,
          status: 'parked',
          serverTaskId: task.id,
          serverStatus: task.status,
          resultNote: note,
          updatedAt: Date.now(),
        })
      );
    } catch {
      setApprovals(
        saveApproval({
          ...a,
          status: 'parked',
          serverStatus: 'unreachable',
          resultNote:
            'The task engine did not answer, so nothing was submitted and nothing was posted. Try again when it is back.',
          updatedAt: Date.now(),
        })
      );
    }
  }, []);

  /** Poster Ant: the latest finished draft in this thread becomes an
   *  approval card (deduped by exact content). */
  const handleRequestPostApproval = useCallback(() => {
    const conv = activeConversation;
    if (!conv?.antId) return;
    const latest = latestArtifactForConversation(artifacts, conv.id);
    if (!latest) return;
    setApprovals((prev) => {
      if (prev.some((x) => x.status !== 'dismissed' && x.detail === latest.content)) return prev;
      return saveApproval({
        id: `appr-${Date.now()}`,
        antId: conv.antId!,
        kind: 'post',
        title: `Post this draft — "${latest.title}"`,
        detail: latest.content,
        status: 'pending',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
  }, [activeConversation, artifacts]);

  /** Morning Brief — assembled ONLY from real state (local task store,
   *  approvals, live connector statuses, engine tasks) and delivered
   *  into Chief Ant's thread as a message. */
  const handleOpenBrief = useCallback(async () => {
    const chief = ants.find((a) => a.id === CHIEF_ID) ?? ants[0];
    if (!chief) return;
    const convId = ensureAntConversation(chief);
    let tools: BriefToolLine[] = [];
    try {
      const all = await fetchAllConnectors();
      tools = all.map((st) => ({
        name: st.service,
        ok: st.connected,
        summary: connectorSummaryLine(st),
      }));
    } catch {
      tools = [];
    }
    let engineTasks: { title: string; status: string }[] = [];
    try {
      const res = await listAgentTasks();
      engineTasks = res.tasks.slice(0, 5).map((t) => ({
        title: t.type + (t.payload?.service ? ` · ${String(t.payload.service)}` : ''),
        status: t.status,
      }));
    } catch {
      engineTasks = [];
    }
    const md = buildBriefMarkdown({
      now: Date.now(),
      tasks: tasksRef.current,
      approvals,
      tools,
      engineTasks,
    });
    const msg: Message = {
      id: `brief-${Date.now()}`,
      role: 'assistant',
      content: md,
      timestamp: Date.now(),
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId ? { ...c, messages: [...c.messages, msg], updatedAt: Date.now() } : c
      )
    );
    setActiveId(convId);
    setView('chat');
    setMemoryNote(null);
  }, [ants, approvals, ensureAntConversation]);

  /* ---------------- Agent tasks (quick actions assign REAL work) ------ */
  const tasksRef = useRef<TaskItem[]>(tasks);
  tasksRef.current = tasks;
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const pendingTaskRef = useRef<{ taskId: string } | null>(null);

  const runQuickAction = useCallback(
    (action: QuickAction) => {
      const task: TaskItem = {
        id: `task-${Date.now()}`,
        title: action.title,
        kind: action.kind,
        status: 'running',
        conversationId: activeId,
        // Tasks born in an Ant thread belong to that Ant (roster status,
        // brief and Tasks & Results all read this stamp).
        antId: conversationsRef.current.find((c) => c.id === activeId)?.antId,
        prompt: action.prompt,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      pendingTaskRef.current = { taskId: task.id };
      setTasks((prev) => [task, ...prev]);
      setView('chat');
      setMemoryNote(null);
      void sendRef.current(action.prompt);
    },
    [activeId]
  );

  // Task lifecycle follows the REAL request lifecycle: when streaming
  // ends, the pending task completes with an artifact built from the
  // actual assistant reply (or fails if the reply errored / is empty).
  useEffect(() => {
    if (isStreaming) return;
    const pending = pendingTaskRef.current;
    if (!pending) return;
    pendingTaskRef.current = null;
    const task = tasksRef.current.find((t) => t.id === pending.taskId);
    if (!task || task.status !== 'running') return;
    const conv =
      conversations.find((c) => c.id === task.conversationId) || conversations[0];
    const msgs = conv?.messages || [];
    const last = [...msgs]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.isStreaming && (m.content || m.generatedImage));
    if (!last || last.error || !conv) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: 'failed' as const, error: 'The run did not produce a result.', updatedAt: Date.now() }
            : t
        )
      );
      return;
    }
    const isImg = Boolean(last.generatedImage);
    const artifact: ArtifactItem = {
      id: `art-${Date.now()}`,
      taskId: task.id,
      conversationId: conv.id,
      // Image artifacts live in the panel/resources (the chat already
      // shows the generated image inline); text artifacts also get the
      // in-chat artifact card.
      messageId: isImg ? undefined : last.id,
      title: isImg
        ? 'moodboard-image'
        : task.title.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'artifact',
      kind: isImg
        ? 'image'
        : task.kind === 'estimate'
          ? 'estimate'
          : task.kind === 'research'
            ? 'research'
            : 'document',
      mime: isImg ? 'image/png' : 'text/markdown',
      content: isImg ? last.generatedImage! : last.content,
      createdAt: Date.now(),
    };
    setArtifacts((prev) => [artifact, ...prev]);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, status: 'completed' as const, artifactId: artifact.id, updatedAt: Date.now() } : t
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStreaming, conversations]);
  const handleDraftEstimate = useCallback(
    (id: string) => {
      setActiveId(id);
      setView('chat');
      setMemoryNote(null);
      setTimeout(() => {
        // PROOF F7: name the job in the prompt so the draft has its
        // context even in a fresh thread — and if the run still comes
        // back empty, the stream guard turns it into a Retry state,
        // never a blank turn.
        const job = conversations.find((c) => c.id === id);
        const title = job?.title && job.title !== 'New chat' ? ` "${job.title}"` : '';
        void sendRef.current(
          `Draft the estimate for this job${title}. Use the details in this conversation; where a detail is missing, list it as a line to confirm rather than leaving the draft blank.`
        );
      }, 60);
    },
    [conversations]
  );

  const handleToggleWebSearch = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, webSearch: enabled }));
  }, []);

  const handleChangeModel = useCallback((modelId: string) => {
    setSettings((prev) => ({ ...prev, model: modelId }));
  }, []);

  /**
   * THE Pro gate — every model-change request from the UI (composer,
   * model menu, top-bar toggle, world screens) funnels through here.
   * Asking for the Pro model without an active subscription opens the
   * paywall and changes NOTHING: Pro never activates on a free plan.
   * Switching away from Pro is always allowed.
   */
  const requestModelChange = useCallback(
    (modelId: string) => {
      if (modelId === PRO_MODEL_ID && !isProSubscriber) {
        setPaywallOpen(true);
        return;
      }
      handleChangeModel(modelId);
    },
    [handleChangeModel, isProSubscriber]
  );

  // Gate enforcement for state the gate never saw being set — e.g.
  // settings persisted before the paywall existed, holding the Pro model
  // on a free plan. Once the subscription record for this scope is
  // known, a free session is stepped back down to the free model.
  useEffect(() => {
    if (subscription.scope !== scope) return;
    if (!isProSubscriber && settings.model === PRO_MODEL_ID) {
      setSettings((prev) =>
        prev.model === PRO_MODEL_ID ? { ...prev, model: FREE_MODEL_ID } : prev
      );
    }
  }, [subscription.scope, scope, isProSubscriber, settings.model]);

  const handleGenerateImageDirectly = useCallback(
    async (prompt: string) => {
      await handleSendMessage(`create image of ${prompt}`);
    },
    [handleSendMessage]
  );

  const handleSignOut = useCallback(async () => {
    await signOut();
    setView('chat');
  }, []);

  /**
   * Delete account (Settings → Account). Attempts the backend soft-delete
   * (aa_soft_delete_account: deleted_at marker + all sessions revoked).
   * Only when the backend confirms do we sign out everywhere locally and
   * report success; until the migration is applied this returns false and
   * Settings shows the honest path (delete-account page / email) instead
   * of pretending the account was deleted.
   */
  const handleDeleteAccount = useCallback(async (): Promise<boolean> => {
    const ok = await requestAccountDeletion();
    if (ok) {
      await signOut();
      setView('chat');
    }
    return ok;
  }, []);

  // PROOF F14: one shared label helper for every surface.
  const modelShort = modelShortLabel(settings.model);
  const isPro = settings.model === 'gemini-2.5-pro';
  // The ONE Pro control (top-bar toggle). Off → always allowed; on →
  // through the paywall gate, so a free user gets the paywall, not Pro.
  const handleTogglePro = () => {
    if (isPro) handleChangeModel(FREE_MODEL_ID);
    else requestModelChange(PRO_MODEL_ID);
  };
  const topBarProps = {
    onOpenSidebar: () => setIsSidebarOpen(true),
    modelShort,
    usageUsed: usage.used,
    isPro,
    onTogglePro: handleTogglePro,
    initial: firstName ? firstName.charAt(0).toUpperCase() : 'G',
    onAvatarClick: () => openSettings(),
  };
  const generatedImages = conversations.flatMap((c) =>
    c.messages.map((m) => m.generatedImage).filter((u): u is string => Boolean(u))
  );
  const goChat = (id?: string) => {
    if (id) setActiveId(id);
    setView('chat');
    setMemoryNote(null);
  };

  /* ---------------- Five-tab wiring (Oct 25 2026) ---------------- */
  const chiefStatus = ants[0]
    ? antStatusLine(ants[0], tasks, approvals, Date.now()).text
    : undefined;
  // LIVE CREW TERMINAL feed (owner, Oct 25 2026 + work-narration
  // refinement): the name plate's PRIMARY content is live work
  // narration — what the Chief and each Ant are working on RIGHT
  // NOW, in the ant's color, fed only by the app's real Tasks &
  // Results state. Format per line: ANT · the work · progress hint
  // where the task carries one (elapsed for a running task is
  // real). Idle lanes are simply not listed; approvals waiting are
  // secondary lines; a finished line shows only when nothing is
  // live. Whole crew idle = the quiet status line, as before.
  const plateFeed: PlateFeedLine[] = (() => {
    const lines: PlateFeedLine[] = [];
    const antOf = (id?: string) =>
      ants.find((a) => a.id === id) ?? (id ? templateById(id) : undefined);
    const colorOf = (a?: (typeof ants)[number]) =>
      a ? (a.id === 'chief' ? '#E8ECF3' : a.color) : '#8B95A5';
    const shortName = (a?: (typeof ants)[number]) =>
      (a?.name ?? 'Crew').replace(/\s+Ant$/, '').toUpperCase();
    const elapsed = (t0: number) => {
      const mins = Math.max(0, Math.floor((Date.now() - t0) / 60000));
      return mins < 1 ? 'just now' : `${mins}m in`;
    };
    if (isStreaming) {
      lines.push({
        id: 'stream',
        text: 'CHIEF · Working on your reply',
        color: '#E8ECF3',
      });
    }
    const sorted = [...tasks].sort((x, y) => y.updatedAt - x.updatedAt);
    for (const tk of sorted.filter((x) => x.status === 'running')) {
      const ant = antOf(tk.antId);
      lines.push({
        id: `tk-${tk.id}`,
        text: `▸ ${shortName(ant)} · ${tk.title} · ${elapsed(tk.createdAt)}`,
        color: colorOf(ant),
      });
    }
    for (const a of approvals.filter((x) => x.status === 'pending')) {
      const ant = antOf(a.antId);
      lines.push({
        id: `ap-${a.id}`,
        text: `⚠ ${shortName(ant)} · Needs your OK — ${a.title}`,
        color: colorOf(ant),
      });
    }
    if (lines.length === 0) {
      const done = sorted.find((x) => x.status === 'completed');
      if (done) {
        const ant = antOf(done.antId);
        lines.push({
          id: `tk-${done.id}`,
          text: `✓ ${shortName(ant)} · ${done.title} — done`,
          color: colorOf(ant),
        });
      }
      const failed = sorted.find((x) => x.status === 'failed');
      if (failed) {
        const ant = antOf(failed.antId);
        lines.push({
          id: `tk-${failed.id}`,
          text: `✗ ${shortName(ant)} · ${failed.title} — failed`,
          color: '#E63329',
        });
      }
    }
    return lines.slice(0, 8);
  })();
  const selectTab = (next: AppTab) => {
    setTab(next);
    if (next === 'chat') setView('chat');
  };
  // The Feed is DERIVED from the user's own stores — pending
  // approvals, task states, produced artifacts. Nothing is invented
  // to fill it; an empty store reads as the honest first-run state.
  // FEED DEDUPE (owner defect, Oct 25 2026): one result = ONE
  // card. A task's artifact used to ALSO appear as its own "New
  // file" card beside the task's "Finished" card. Now the file
  // rides INSIDE its result card (fileName chip, or the image in
  // the body), and an artifact with a task in the feed never gets
  // a second card. Task-less artifacts keep their own card.
  const feedItems: FeedItem[] = [
    ...approvals
      .filter((a) => a.status === 'pending')
      .map<FeedItem>((a) => ({
        id: `ap-${a.id}`,
        kind: 'approval',
        title: a.title,
        note: tr('feed.needsYou'),
        at: a.updatedAt,
        conversationId: conversations.find((c) => c.antId === a.antId)?.id,
      })),
    ...tasks.map<FeedItem>((task) => {
      const art =
        (task.artifactId ? artifacts.find((a) => a.id === task.artifactId) : undefined) ??
        artifacts.find((a) => a.taskId === task.id);
      return {
        id: `tk-${task.id}`,
        kind:
          task.status === 'completed'
            ? 'task-done'
            : task.status === 'running'
              ? 'task-running'
              : 'task-failed',
        title: task.title,
        note:
          task.status === 'completed'
            ? tr('feed.taskDone')
            : task.status === 'running'
              ? tr('feed.taskRunning')
              : task.status === 'cancelled'
                ? tr('goal.cancelled')
                : tr('feed.taskFailed'),
        at: task.updatedAt,
        conversationId: task.conversationId,
        fileName: art && art.kind !== 'image' ? art.title : undefined,
        image: art && art.kind === 'image' ? art.content : undefined,
      };
    }),
    ...artifacts
      .filter((a) => {
        const ownerTask = tasks.find(
          (tk) => tk.artifactId === a.id || (a.taskId != null && tk.id === a.taskId),
        );
        return !ownerTask;
      })
      .map<FeedItem>((a) => ({
        id: `ar-${a.id}`,
        kind: 'artifact',
        title: a.title,
        note: tr('feed.newFile'),
        at: a.createdAt,
        conversationId: a.conversationId,
        image: a.kind === 'image' ? a.content : undefined,
      })),
  ]
    .sort((x, y) => y.at - x.at)
    .slice(0, 20);

  /* ——— PROFILE HUB data (parity addendum): every list is derived
   * from the app's real stores — nothing is invented for the hub. */
  const activityEntries: ActivityEntry[] = (() => {
    const out: ActivityEntry[] = [];
    for (const c of conversations) {
      for (const m of c.messages) {
        if (m.role === 'user' && m.content) {
          out.push({
            id: `in-${m.id}`,
            at: m.timestamp,
            kind: 'input',
            text: `${tr('profile.you')}: ${m.content.slice(0, 90)}`,
            color: '#2563EB',
          });
        }
        if (m.windowCard) {
          let host = 'obsidian browser';
          try {
            if (m.windowCard.url) host = new URL(m.windowCard.url).hostname;
          } catch { /* keep the generic host */ }
          out.push({
            id: `win-${m.id}`,
            at: m.timestamp,
            kind: 'window',
            text: `${tr('profile.browserTasks')}: ${host}`,
            color: '#7C3AED',
          });
        }
      }
    }
    for (const tk of tasks) {
      const ant = ants.find((a) => a.id === tk.antId) ?? (tk.antId ? templateById(tk.antId) : undefined);
      out.push({
        id: `tk-${tk.id}`,
        at: tk.updatedAt,
        kind: 'task',
        text: `${(ant?.name ?? 'Crew').replace(/\s+Ant$/, '')} · ${tk.title} — ${tk.status}`,
        color: ant ? (ant.id === 'chief' ? '#5B6B84' : ant.color) : '#8B95A5',
      });
    }
    for (const a of approvals) {
      const ant = ants.find((x) => x.id === a.antId) ?? (a.antId ? templateById(a.antId) : undefined);
      out.push({
        id: `ap-${a.id}`,
        at: a.updatedAt,
        kind: 'approval',
        text:
          a.status === 'pending'
            ? `${(ant?.name ?? 'Crew').replace(/\s+Ant$/, '')} · ${a.title} — needs your OK`
            : `${tr('profile.approved')} — ${a.title}`,
        color: '#B45309',
      });
    }
    return out.sort((x, y) => y.at - x.at).slice(0, 40);
  })();

  const browserTaskEntries: BrowserTaskEntry[] = (() => {
    const out: BrowserTaskEntry[] = [];
    for (const c of conversations) {
      for (const m of c.messages) {
        if (!m.windowCard) continue;
        let host = 'obsidian browser';
        try {
          if (m.windowCard.url) host = new URL(m.windowCard.url).hostname;
        } catch { /* keep the generic host */ }
        out.push({ id: `bt-${m.id}`, at: m.timestamp, host, url: m.windowCard.url, driver: m.windowCard.driver });
      }
    }
    return out.sort((x, y) => y.at - x.at).slice(0, 20);
  })();

  const approvalHistory: ApprovalHistoryEntry[] = (() => {
    const out: ApprovalHistoryEntry[] = [];
    const consentAt = unlockedConsentAt(scope);
    if (consentAt) out.push({ id: 'consent-18', at: consentAt, text: tr('profile.consent18') });
    for (const a of approvals.filter((x) => x.status === 'parked')) {
      out.push({ id: `ap-${a.id}`, at: a.updatedAt, text: `${tr('profile.approved')} — ${a.title}` });
    }
    return out.sort((x, y) => y.at - x.at);
  })();

  // The share carousel shows the HOUSE crew (all 8, from the templates) —
  // a fresh user's instance list holds only the chief, but the crew is a
  // house fact, not user data.
  const crewCards: CrewCard[] = ANT_TEMPLATES.map((tp) => ({
    id: tp.id,
    name: tp.name,
    role: tp.role,
    src: headFor(tp.color).src,
  }));

  /* System Files for the hub: the app's real stores as folders. */
  const hubFiles: FileFolder[] = [
    {
      id: 'conversations',
      name: 'Conversations',
      items: conversations
        .map((c) => ({ id: c.id, name: c.title || 'New chat', kind: 'chat', at: c.updatedAt }))
        .slice(0, 50),
    },
    {
      id: 'tasks',
      name: 'Tasks & Results',
      items: tasks.map((tk) => ({ id: tk.id, name: tk.title, kind: tk.kind, at: tk.updatedAt })),
    },
    {
      id: 'artifacts',
      name: 'Artifacts',
      items: artifacts.map((a) => ({ id: a.id, name: a.title, kind: a.kind, at: a.createdAt })),
    },
    {
      id: 'memories',
      name: 'Memories',
      items: memories.map((m) => ({ id: m.id, name: m.text, kind: 'memory', at: m.updatedAt })),
    },
    {
      id: 'approvals',
      name: 'Approvals',
      items: approvals.map((a) => ({ id: a.id, name: a.title, kind: a.status, at: a.updatedAt })),
    },
  ];
  const ideaCards: IdeaCard[] = [
    {
      id: 'weather',
      label: tr('sugg.weather'),
      sub: tr('idea.weatherSub'),
      action: () => {
        selectTab('chat');
        void handleSendMessage("What's the weather like in Saint Charles");
      },
    },
    {
      id: 'draft',
      label: tr('sugg.draft'),
      sub: tr('idea.draftSub'),
      action: () => {
        selectTab('chat');
        void handleSendMessage('Draft a polite follow-up note for a customer.');
      },
    },
    {
      id: 'plan',
      label: tr('sugg.plan'),
      sub: tr('idea.planSub'),
      action: () => {
        setTab('chat');
        setView('jobs');
      },
    },
    {
      id: 'image',
      label: tr('sugg.image'),
      sub: tr('idea.imageSub'),
      action: () => {
        setTab('chat');
        setView('image');
      },
    },
    ...QUICK_ACTIONS.map<IdeaCard>((a) => ({
      id: `qa-${a.title}`,
      label: a.label,
      sub: tr('idea.quickSub'),
      action: () => {
        selectTab('chat');
        runQuickAction(a);
      },
    })),
  ];

  return (
    <div className="flex h-dvh w-screen overflow-hidden text-[#F8FAFC] font-sans antialiased obsidian-surface">
      <Sidebar
        tab={tab}
        onSelectTab={selectTab}
        statusLine={chiefStatus}
        onOpenProfile={() => setView('profile')}
        agentName={agentName}
        agentAvatar={agentAvatar}
        onOpenModelSettings={() => openSettings('model')}
        onOpenPro={() => setPaywallOpen(true)}
        modelLabel={modelShort}
        activeView={view}
        onNavigate={(v) => {
          // Channels live under the Chat tab (five-tab structure).
          setTab('chat');
          // PROOF F12: re-tapping Browser while already in the Browser
          // returns it to its start page (url-less open request).
          if (v === 'browser' && view === 'browser') {
            setBrowserRequest({ nonce: Date.now() });
          }
          setView(v);
        }}
        onNewChat={handleNewChat}
        onOpenSettings={() => openSettings()}
        onOpenLink={(t) => setLinkModal(t)}
        onOpenDeck={() => setDeckOpen(true)}
        onOpenTasks={() => setTasksOpen(true)}
        onSaveWork={() => setAuthModal('save-progress')}
        user={user}
        onAccountClick={() => {
          if (!user) setAuthModal('account');
          else openSettings('account');
        }}
        onSignOut={handleSignOut}
        isOpen={isSidebarOpen}
        onCloseMobile={() => setIsSidebarOpen(false)}
        conversations={conversations}
        activeConversationId={activeId}
        onSelectConversation={(id) => goChat(id)}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onTogglePin={handleTogglePin}
        onToggleArchive={handleToggleArchive}
        needsYouCount={needsYouCount}
        onOpenCookies={() => setCookiesForceOpen(true)}
      />

      {/* Content column: the active tab's view + the bottom tab bar */}
      <div className="flex flex-1 flex-col min-w-0 min-h-0">
        <div className="flex flex-1 min-w-0 min-h-0">
      {tab === 'feed' ? (
        <FeedView
          items={feedItems}
          onOpenItem={(item) => {
            if (item.conversationId) goChat(item.conversationId);
            selectTab('chat');
          }}
          onStartChat={() => selectTab('chat')}
        />
      ) : tab === 'ideas' ? (
        <IdeasView cards={ideaCards} />
      ) : tab === 'goals' ? (
        <GoalsView
          tasks={tasks}
          onOpenTask={(task) => {
            goChat(task.conversationId);
            selectTab('chat');
          }}
          onStartChat={() => selectTab('chat')}
        />
      ) : tab === 'library' ? (
        <LibraryView
          artifacts={artifacts}
          images={generatedImages}
          hasVideos={generatedVideos.length > 0}
          onOpenArtifact={(a) => setExpandedArtifact(a)}
          onPreviewImage={(url) => setPreviewImageUrl(url)}
          onOpenVideos={() => {
            setTab('chat');
            setView('video');
          }}
        />
      ) : view === 'memory' ? (
        <MemoryPage
          memories={memories}
          memoryEnabled={memoryEnabled}
          onToggleEnabled={setMemoryEnabled}
          onAdd={(text, memScope) => addMemory(text, memScope || 'General')}
          onUpdate={(id, text, memScope) =>
            setMemories((prev) =>
              prev.map((m) =>
                m.id === id ? { ...m, text, scope: memScope || m.scope, updatedAt: Date.now() } : m
              )
            )
          }
          onDelete={handleDeleteMemory}
          onDeleteAll={() => {
            if (user) memories.forEach((m) => deleteRemoteMemory(user.id, m.id));
            setMemories([]);
            setMemoryNote(null);
          }}
          onBack={() => setView('chat')}
          {...topBarProps}
        />
      ) : view === 'characters' ? (
        <CharactersScreen
          {...topBarProps}
          currentPersona={settings.persona}
          onSelectPersona={(prompt) => {
            setSettings((prev) => ({ ...prev, persona: prompt }));
            handleNewChat();
          }}
        />
      ) : view === 'domain' ? (
        <DomainScreen {...topBarProps} onGo={(v) => setView(v)} />
      ) : view === 'burn' ? (
        <BurnScreen {...topBarProps} />
      ) : view === 'stake' ? (
        <StakeScreen {...topBarProps} />
      ) : view === 'api' ? (
        <ApiScreen {...topBarProps} onOpenSettings={() => openSettings('account')} />
      ) : view === 'image' ? (
        <ImageScreen
          {...topBarProps}
          generatedImages={generatedImages}
          onGenerateImage={(prompt) => {
            setView('chat');
            void handleGenerateImageDirectly(prompt);
          }}
          onPreview={(url) => setPreviewImageUrl(url)}
        />
      ) : view === 'video' ? (
        <VideoScreen
          {...topBarProps}
          generatedVideos={generatedVideos}
          onVideoReady={(url) => setGeneratedVideos((prev) => [url, ...prev])}
          dailyVideoUsage={
            serverUsage && /video/.test(serverUsage.kind)
              ? { used: serverUsage.used, limit: serverUsage.limit }
              : null
          }
        />
      ) : view === 'history' ? (
        <HistoryScreen
          {...topBarProps}
          conversations={conversations}
          onSelectConversation={(id) => goChat(id)}
          onDeleteConversation={handleDeleteConversation}
          onRenameConversation={handleRenameConversation}
          onTogglePin={handleTogglePin}
          onToggleArchive={handleToggleArchive}
        />
      ) : view === 'jobs' ? (
        <JobsScreen
          {...topBarProps}
          conversations={conversations}
          tasks={tasks}
          onOpenJob={(id) => goChat(id)}
          onDraftEstimate={handleDraftEstimate}
        />
      ) : view === 'browser' ? (
        <BrowserScreen
          {...topBarProps}
          openRequest={browserRequest}
          onHandBack={() => setView('chat')}
          onAskAboutPage={(url) => {
            setView('chat');
            handleSendMessage(`Open this page and summarize it for me: ${url}`);
          }}
        />
      ) : view === 'reviews' ? (
        <ReviewsPage {...topBarProps} onBack={() => setView('chat')} />
      ) : view === 'connectors' ? (
        <ConnectorsScreen {...topBarProps} />
      ) : view === 'computer' ? (
        <ComputerScreen {...topBarProps} />
      ) : view === 'settings' ? (
        <SettingsPage
          planName={isProSubscriber ? tr('settings.premium') : tr('settings.free')}
          isPremium={!!isProSubscriber}
          chatsUsed={serverUsage?.kind === 'chats' ? serverUsage.used : usage.used}
          chatsLimit={serverUsage?.kind === 'chats' ? serverUsage.limit : null}
          imagesUsed={serverUsage?.kind === 'images' ? serverUsage.used : 0}
          imagesLimit={serverUsage?.kind === 'images' ? serverUsage.limit : null}
          agentName={agentName}
          userEmail={user?.email ?? null}
          onBack={() => setView('chat')}
          onManageSubscription={() => setPaywallOpen(true)}
          onNavigate={(v) => setView(v as View)}
          onSignIn={() => setAuthModal('account')}
          onSignOut={handleSignOut}
        />
      ) : view === 'profile' ? (
        <ProfileHub
          name={agentName}
          avatar={agentAvatar}
          onRename={setAgentName}
          onAvatar={setAgentAvatar}
          activity={activityEntries}
          browserTasks={browserTaskEntries}
          approvals={approvalHistory}
          crew={crewCards}
          files={hubFiles}
          onOpenConversation={(id) => goChat(id)}
          onOpenSettingsPage={() => setView('settings')}
          onClose={() => setView('chat')}
        />
      ) : view === 'bots' ? (
        <BotConnectors onBackToChat={() => setView('chat')} />
      ) : view === 'ants' ? (
        <AntsHome
          ants={ants}
          tasks={tasks}
          approvals={approvals}
          onBackToChat={() => setView('chat')}
          onOpenAnt={openAntChat}
          onOpenCreate={() => {
            setEditingAnt(null);
            setView('ant-create');
          }}
          onOpenTools={() => setView('ant-tools')}
          onOpenTasks={() => setView('ant-tasks')}
          onOpenBots={() => setView('bots')}
          onBrief={() => void handleOpenBrief()}
          onApprove={(a) => void handleApproveApproval(a)}
          onDismissApproval={handleDismissApproval}
          onTogglePause={handleToggleAntPause}
          onEditAnt={(ant) => {
            setEditingAnt(ant);
            setView('ant-create');
          }}
        />
      ) : view === 'ant-create' ? (
        <CreateAntScreen
          editing={editingAnt}
          isPro={isProSubscriber}
          onSave={handleSaveAnt}
          onDelete={handleDeleteAnt}
          onBack={() => setView('ants')}
          onProUpsell={() => setPaywallOpen(true)}
        />
      ) : view === 'ant-tools' ? (
        <AntToolsScreen ants={ants} onBack={() => setView('ants')} />
      ) : view === 'ant-tasks' ? (
        <AntTasksScreen
          tasks={tasks}
          artifacts={artifacts}
          onOpenArtifact={(a) => setExpandedArtifact(a)}
          onCancelTask={(t) => handleCancelTask(t.id)}
          onDeleteTask={(t) => handleDeleteTask(t.id)}
          onBack={() => setView('ants')}
        />
      ) : (
        <div className="flex flex-1 min-w-0 h-full">
        <ChatArea
          conversation={activeConversation}
          settings={settings}
          onSendMessage={handleSendMessage}
          onStopGeneration={handleStopGeneration}
          isStreaming={isStreaming}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onOpenSettings={() => openSettings()}
          onSelectImagePreview={(url) => setPreviewImageUrl(url)}
          onOpenWindow={(url) => {
            setBrowserRequest({ url, nonce: Date.now() });
            setView('browser');
          }}
          onVideoTask={handleVideoTask}
          pendingVideoName={pendingVideo?.name ?? null}
          onGenerateImageDirectly={handleGenerateImageDirectly}
          onToggleWebSearch={handleToggleWebSearch}
          onChangeModel={requestModelChange}
          usageUsed={usage.used}
          dailyUsage={serverUsage}
          firstName={firstName}
          memoryNote={memoryNote}
          onOpenMemory={() => setView('memory')}
          onOpenView={(v) => setView(v as View)}
          artifacts={artifacts}
          onQuickAction={runQuickAction}
          onExpandArtifact={(a) => setExpandedArtifact(a)}
          onRegenerate={handleRegenerate}
          onRetryMessage={handleRetryMessage}
          onEditAndResend={handleEditAndResend}
          onContinue={handleContinue}
          onRenameArtifact={handleRenameArtifact}
          onDeleteArtifact={handleDeleteArtifact}
          onDeleteMessage={handleDeleteMessage}
          onNewChat={handleNewChat}
          ant={activeAnt}
          antApprovals={
            activeConversation?.antId
              ? approvals.filter((a) => a.antId === activeConversation.antId)
              : []
          }
          onApproveApproval={(a) => void handleApproveApproval(a)}
          onDismissApproval={handleDismissApproval}
          onRequestPostApproval={handleRequestPostApproval}
          onOpenAnts={() => setView('ants')}
          onOpenBrief={() => void handleOpenBrief()}
          chiefStatusLine={chiefStatus}
          needsYouCount={needsYouCount}
          antsRoster={ants}
          onIntakeFocus={handleIntakeFocus}
          onIntakeHandover={handleIntakeHandover}
          onIntakeHabitat={handleIntakeHabitat}
          onIntakeDismiss={handleIntakeDismiss}
          onIntakeCloseClear={handleIntakeCloseClear}
        />
        </div>
      )}
        </div>
        <TabBar tab={tab} onSelect={selectTab} needsYouCount={needsYouCount} />
        {/* Bottom NAME BOX — the very-bottom footer of the chat's
            bottom stack (composer → tabs → plate; owner flip law,
            Oct 25 2026). Chat surface only. */}
        {view === 'chat' && (
          <NamePlate
            statusLine={isStreaming ? tr('plate.working') : (chiefStatus ?? tr('plate.alwaysOn'))}
            feed={plateFeed}
            name={agentName.toUpperCase()}
            onOpenProfile={() => setView('profile')}
          />
        )}
      </div>

      {/* Active Task & Resources — sidebar-homed (owner order, Oct 24
          2026): no longer a rail/card in the chat view; the sidebar item
          opens this modal with the same real panel content. */}
      <TasksModal
        open={tasksOpen}
        onClose={() => setTasksOpen(false)}
        tasks={tasks}
        artifacts={artifacts}
        onQuickAction={runQuickAction}
        onExpandArtifact={(a) => setExpandedArtifact(a)}
        onOpenConversation={(id) => goChat(id)}
        onCancelTask={handleCancelTask}
        onRetryTask={handleRetryTask}
        onDeleteTask={handleDeleteTask}
        onRenameArtifact={handleRenameArtifact}
        onDeleteArtifact={handleDeleteArtifact}
      />

      <ArtifactViewer
        artifact={expandedArtifact}
        onClose={() => setExpandedArtifact(null)}
        onRenameArtifact={handleRenameArtifact}
        onDeleteArtifact={handleDeleteArtifact}
      />

      <SettingsModal
        usageUsed={usage.used}
        isOpen={isSettingsOpen}
        settings={settings}
        onSave={(newSettings) => {
          // Backstop gate: even if a Pro selection reaches Save, a free
          // plan never lands on the Pro model — the rest of the settings
          // still save, the model stays put, and the paywall opens.
          if (newSettings.model === PRO_MODEL_ID && !isProSubscriber) {
            setSettings({
              ...newSettings,
              model: settings.model === PRO_MODEL_ID ? FREE_MODEL_ID : settings.model,
            });
            setPaywallOpen(true);
            return;
          }
          setSettings(newSettings);
        }}
        onProUpsell={() => {
          setIsSettingsOpen(false);
          setPaywallOpen(true);
        }}
        onClose={() => setIsSettingsOpen(false)}
        initialTab={settingsTab}
        user={user}
        onDeleteAccount={handleDeleteAccount}
        onExportAll={handleExportAll}
        onDeleteAllConversations={handleDeleteAllConversations}
        conversationCount={conversations.length}
      />

      <LinksModal type={linkModal} onClose={() => setLinkModal(null)} />

      <OwnerDeckModal open={deckOpen} onClose={() => setDeckOpen(false)} />

      <PaywallModal isOpen={paywallOpen} onClose={() => setPaywallOpen(false)} />
      <UnlockedGateModal
        open={unlockedGateText !== null}
        onDecline={() => setUnlockedGateText(null)}
        onAgree={() => {
          storeUnlockedConsent(scope);
          const held = unlockedGateText;
          setUnlockedGateText(null);
          if (held) appendExchange(held, { content: tr('unlocked.notSeated') });
        }}
      />

      {/* In-house ads: server-tier-gated (owner/premium get no pop-ups);
          renders nothing unless the /api/ads feed carries cards.
          Partner cards (Oct 25 placement ruling): a slim pop-up at the
          top of the chat — never a rail in the stream's bottom band. */}
      <HouseAdPopup sessionKey={scope} />
      <PartnerPopup sessionKey={scope} isStreaming={isStreaming} />

      <ImageModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />

      <AuthModal
        isOpen={authModal !== null}
        context={authModal || 'account'}
        onClose={() => setAuthModal(null)}
      />

      {/* Welcome — the front door (owner amendment): signed-out only,
          once per page session. The pill opens the plain auth layer;
          "Continue as guest" keeps AA's guest funnel one tap away. */}
      {!user && !welcomeDismissed && (
        <WelcomeScreen
          onLogin={() => {
            setWelcomeDismissed(true);
            setAuthModal('account');
          }}
          onGuest={() => setWelcomeDismissed(true)}
        />
      )}

      {/* Cookie consent layer — first-party only; shows until a choice
          is stored, reopenable any time from the drawer's Cookies link. */}
      <CookieConsent
        forceOpen={cookiesForceOpen}
        onCloseForce={() => setCookiesForceOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <SubscriptionProvider>
      <AppShell />
    </SubscriptionProvider>
  );
}
