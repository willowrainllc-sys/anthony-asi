import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Conversation, Message, AppSettings, ChatImage, DEFAULT_PERSONA, LEGACY_DEFAULT_PERSONA } from './types';
import { Sidebar, AppView } from './components/Sidebar';
import {
  CharactersScreen,
  DomainScreen,
  BurnScreen,
  StakeScreen,
  ApiScreen,
  ImageScreen,
  HistoryScreen,
  JobsScreen,
  WorldView,
} from './components/WorldScreens';
import { ChatArea } from './components/ChatArea';
import { BrowserScreen, ConnectorsScreen, ComputerScreen } from './components/AgentScreens';
import { apiUrl } from './lib/api';
import { MemoryPage } from './components/MemoryPage';
import { AuthModal } from './components/AuthModal';
import { SettingsModal } from './components/Modals/SettingsModal';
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
import { TaskRail, ArtifactViewer, QuickAction } from './components/TaskPanel';
import { MEmblem } from './components/AntLogo';
import { PaywallModal } from './components/Modals/PaywallModal';
import {
  SubscriptionProvider,
  useSubscription,
  PRO_MODEL_ID,
  FREE_MODEL_ID,
} from './lib/subscription';

const STORAGE_SETTINGS_KEY = 'anthony_asi_settings_v1';
const MEMORY_ENABLED_KEY = 'anthony_asi_memory_enabled_v1';
const SAVE_PROMPT_DISMISSED_KEY = 'anthony_asi_save_prompt_dismissed_v1';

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
      model: 'gemini-2.5-flash',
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
  }, [settings]);

  /* ---------------- Per-user data (scoped) ---------------- */
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const loaded = loadConversations(scope);
    return loaded && loaded.length > 0 ? loaded : [freshConversation()];
  });
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadMemories(scope));
  const [usage, setUsage] = useState<UsageState>(() => loadUsage(scope));
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks(scope));
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>(() => loadArtifacts(scope));
  const [expandedArtifact, setExpandedArtifact] = useState<ArtifactItem | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  // LAUNCH BOOT: the branded splash (inlined in index.html for first paint)
  // hands off to this React splash, which fades once the shell is ready.
  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 1000);
    return () => clearTimeout(t);
  }, []);
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MEMORY_ENABLED_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id || '');
  const [view, setView] = useState<View>('chat');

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
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [memoryNote, setMemoryNote] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<null | 'save-progress' | 'account'>(null);
  const [savePromptDismissed, setSavePromptDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SAVE_PROMPT_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const answeredOnceRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0] || null;

  const firstName = user?.email ? user.email.split('@')[0] : null;

  // Prompt to save after the first completed answer (guest-first pattern).
  const hasCompletedAnswer = conversations.some((c) =>
    c.messages.some((m) => m.role === 'assistant' && !m.isStreaming && m.content)
  );
  const showSavePrompt = !user && hasCompletedAnswer && !savePromptDismissed && view === 'chat';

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
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: imagePrompt || text }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Failed to generate image');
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
                        content: `Here is the visual concept generated for: "${imagePrompt || text}".\n\nCrafted via Gemini Image. Click the preview to inspect or download.`,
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: conversationHistory,
            persona: settings.persona,
            model: settings.model,
            webSearch: settings.webSearch === true,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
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
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentConvId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, isStreaming: false } : m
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

  const handleExportAll = useCallback(() => {
    downloadTextFile('anthony-asi-export.json', buildFullExport(scope));
  }, [scope]);

  /* ---------------- Agent tasks (quick actions assign REAL work) ------ */
  const tasksRef = useRef<TaskItem[]>(tasks);
  tasksRef.current = tasks;
  const pendingTaskRef = useRef<{ taskId: string } | null>(null);

  const runQuickAction = useCallback(
    (action: QuickAction) => {
      const task: TaskItem = {
        id: `task-${Date.now()}`,
        title: action.title,
        kind: action.kind,
        status: 'running',
        conversationId: activeId,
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
        void sendRef.current('Draft the estimate for this job.');
      }, 60);
    },
    []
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

  const modelShort =
    settings.model === 'gemini-2.5-pro'
      ? 'Asi Deep'
      : settings.model === 'gemini-2.5-flash-lite'
        ? 'Asi Lite'
        : 'Asi Fast';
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
    onAvatarClick: () => setIsSettingsOpen(true),
  };
  const generatedImages = conversations.flatMap((c) =>
    c.messages.map((m) => m.generatedImage).filter((u): u is string => Boolean(u))
  );
  const goChat = (id?: string) => {
    if (id) setActiveId(id);
    setView('chat');
    setMemoryNote(null);
  };

  return (
    <div className="flex h-dvh w-screen overflow-hidden text-[#F8FAFC] font-sans antialiased obsidian-surface" style={{ background: '#000000' }}>
      {/* LAUNCH BOOT splash — branded, fades when the shell is ready.
          First paint is already branded via the inline splash in index.html. */}
      {showSplash && (
        <div
          data-testid="launch-splash"
          className="fixed inset-0 z-[90] bg-black flex flex-col items-center justify-center gap-4"
        >
          <span className="boot-mark rounded-2xl">
            <MEmblem size={64} />
          </span>
          <div className="text-center">
            <p className="text-white font-black tracking-wide text-lg">ANTHONY ASI</p>
            <p className="text-royal-300 text-xs mt-1 tracking-[0.18em] uppercase">Creative Superintelligence</p>
          </div>
          <div className="w-40 h-1 rounded-full bg-obsidian-700 overflow-hidden">
            <div className="h-full w-1/2 bg-gradient-to-r from-royal-700 to-royal-400 boot-skeleton" />
          </div>
        </div>
      )}

      <Sidebar
        activeView={view}
        onNavigate={(v) => setView(v)}
        onNewChat={handleNewChat}
        onOpenSettings={() => setIsSettingsOpen(true)}
        user={user}
        onAccountClick={() => {
          if (!user) setAuthModal('account');
          else setIsSettingsOpen(true);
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
      />

      {view === 'memory' ? (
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
        <ApiScreen {...topBarProps} onOpenSettings={() => setIsSettingsOpen(true)} />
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
          onOpenJob={(id) => goChat(id)}
          onDraftEstimate={handleDraftEstimate}
        />
      ) : view === 'browser' ? (
        <BrowserScreen
          {...topBarProps}
          onAskAboutPage={(url) => {
            setView('chat');
            handleSendMessage(`Open this page and summarize it for me: ${url}`);
          }}
        />
      ) : view === 'connectors' ? (
        <ConnectorsScreen {...topBarProps} />
      ) : view === 'computer' ? (
        <ComputerScreen {...topBarProps} />
      ) : (
        <div className="flex flex-1 min-w-0 h-full">
        <ChatArea
          conversation={activeConversation}
          settings={settings}
          onSendMessage={handleSendMessage}
          onStopGeneration={handleStopGeneration}
          isStreaming={isStreaming}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onSelectImagePreview={(url) => setPreviewImageUrl(url)}
          onGenerateImageDirectly={handleGenerateImageDirectly}
          onToggleWebSearch={handleToggleWebSearch}
          onChangeModel={requestModelChange}
          usageUsed={usage.used}
          firstName={firstName}
          memoryNote={memoryNote}
          onOpenMemory={() => setView('memory')}
          onOpenView={(v) => setView(v as View)}
          showSavePrompt={showSavePrompt}
          onSavePrompt={() => setAuthModal('save-progress')}
          onDismissSavePrompt={() => {
            setSavePromptDismissed(true);
            try {
              localStorage.setItem(SAVE_PROMPT_DISMISSED_KEY, '1');
            } catch {
              // ignore
            }
          }}
          tasks={tasks}
          artifacts={artifacts}
          onQuickAction={runQuickAction}
          onExpandArtifact={(a) => setExpandedArtifact(a)}
          onOpenConversation={(id) => goChat(id)}
          onRegenerate={handleRegenerate}
          onRetryMessage={handleRetryMessage}
          onEditAndResend={handleEditAndResend}
          onContinue={handleContinue}
          onCancelTask={handleCancelTask}
          onRetryTask={handleRetryTask}
          onDeleteTask={handleDeleteTask}
          onRenameArtifact={handleRenameArtifact}
          onDeleteArtifact={handleDeleteArtifact}
        />
        <TaskRail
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
        </div>
      )}

      <ArtifactViewer
        artifact={expandedArtifact}
        onClose={() => setExpandedArtifact(null)}
        onRenameArtifact={handleRenameArtifact}
        onDeleteArtifact={handleDeleteArtifact}
      />

      <SettingsModal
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
        user={user}
        onDeleteAccount={handleDeleteAccount}
        onExportAll={handleExportAll}
        onDeleteAllConversations={handleDeleteAllConversations}
        conversationCount={conversations.length}
      />

      <PaywallModal isOpen={paywallOpen} onClose={() => setPaywallOpen(false)} />

      <ImageModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />

      <AuthModal
        isOpen={authModal !== null}
        context={authModal || 'account'}
        onClose={() => setAuthModal(null)}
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
