import React, { useEffect, useState } from 'react';
import { X, Settings, Sparkles, Volume2, Cpu, RotateCcw, Check, Sliders, Shield, UserRound, Trash2, Lock, Sun, Moon } from 'lucide-react';
import { AppSettings, AVAILABLE_MODELS, PERSONA_PRESETS, DEFAULT_PERSONA } from '../../types';
import { readStoredTheme, setTheme, type AppTheme } from '../../lib/theme';
import type { AuthUser } from '../../lib/supabase';
import { useSubscription, PRO_MODEL_ID } from '../../lib/subscription';
import { useLang } from '../../lib/lang';
import { WEEKLY_LIMIT } from '../../lib/store';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onSave: (newSettings: AppSettings) => void;
  onClose: () => void;
  /** Signed-in user, or null for guests (account tab adapts honestly). */
  user?: AuthUser | null;
  /**
   * Attempt the backend soft-delete. Resolves true when the backend
   * confirmed (account marked deleted + sessions revoked server-side);
   * false when account deletion is not live in the backend yet — the UI
   * then points to the delete-account page / email path instead of
   * pretending anything was deleted.
   */
  onDeleteAccount?: () => Promise<boolean>;
  /** Free user tapped the locked Pro model — hand off to the paywall. */
  onProUpsell?: () => void;
  onExportAll?: () => void;
  onDeleteAllConversations?: () => void;
  conversationCount?: number;
  /** Weekly meter count for the plan card on top (real store value). */
  usageUsed?: number;
  /**
   * Tab to land on when the modal opens (PROOF F21: deep links like the
   * API screen's "Manage in Settings" open the tab they mean — Account —
   * not wherever the modal last happened to be).
   */
  initialTab?: 'persona' | 'model' | 'voice' | 'theme' | 'account';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onSave,
  onClose,
  user,
  onDeleteAccount,
  onProUpsell,
  onExportAll,
  onDeleteAllConversations,
  conversationCount,
  usageUsed,
  initialTab,
}) => {
  const { t } = useLang();
  const { isProSubscriber } = useSubscription();
  const [current, setCurrent] = useState<AppSettings>({ ...settings });
  // Gap-closure fix: re-sync the editor every time the modal opens, so a
  // persona picked on the Characters screen (or any outside change) is
  // what the editor shows — previously the first mount's copy went stale.
  useEffect(() => {
    if (isOpen) {
      setCurrent({ ...settings });
      setDeleteStep('idle');
      setActiveTab(initialTab ?? 'persona');
      setExportNote(null);
      setDeleteChatsStep('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);
  const dirty = JSON.stringify(current) !== JSON.stringify(settings);
  const [activeTab, setActiveTab] = useState<'persona' | 'model' | 'voice' | 'theme' | 'account'>('persona');
  const [savedToast, setSavedToast] = useState(false);
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'busy' | 'done' | 'unavailable'>('idle');
  // PROOF F19/F1: export + delete-all get in-app feedback and an in-app
  // confirm (window.confirm is swallowed by some webviews, which made
  // both buttons look dead). State lives here so the result is visible
  // on the exact control that was tapped.
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [deleteChatsStep, setDeleteChatsStep] = useState<'idle' | 'confirm' | 'done'>('idle');
  // Appearance theme (Light default / Dark option): NOT part of
  // AppSettings — it applies instantly and persists per device via
  // lib/theme, so it never waits on this modal's Save button.
  const [appTheme, setAppTheme] = useState<AppTheme>('dark');
  useEffect(() => {
    if (isOpen) setAppTheme(readStoredTheme());
  }, [isOpen]);
  const chooseTheme = (t: AppTheme) => {
    setTheme(t);
    setAppTheme(t);
  };

  if (!isOpen) return null;

  const handleApplyPreset = (prompt: string) => {
    setCurrent((prev) => ({ ...prev, persona: prompt }));
  };

  const handleResetDefaults = () => {
    setCurrent({
      persona: DEFAULT_PERSONA,
      model: 'gemini-2.5-flash',
      webSearch: false,
      autoSpeak: false,
      ttsProvider: 'gemini',
      ttsVoice: 'Puck',
      speechRate: 1.0,
      stormEffects: true,
    });
  };

  const handleSave = () => {
    onSave(current);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div
        className="relative w-full max-w-2xl bg-[#070911] border border-white/30 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Storm electric top edge */}
        <div className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#93C5FD]" />

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/15 bg-[#070911]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-white/20 text-[#2563EB] border border-white/30">
              <Settings size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Assistant Settings
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Configure Anthony ASI's persona, model intelligence, and voice behavior
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Plan / usage card — rides the top of Settings (Oct 25 2026).
            Real values only: the subscription hook + the weekly meter. */}
        <div className="px-5 pt-4" data-testid="settings-plan-card">
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">{t('plan.title')}</p>
              <p className="truncate text-sm font-bold text-white">
                {isProSubscriber ? t('plan.pro') : user ? t('plan.free') : t('plan.guest')}
              </p>
              {typeof usageUsed === 'number' && (
                <p className="text-[11.5px] text-[#94A3B8]">
                  {t('plan.usage')
                    .replace('{used}', String(usageUsed))
                    .replace('{limit}', String(WEEKLY_LIMIT))}
                </p>
              )}
            </div>
            {!isProSubscriber && onProUpsell && (
              <button
                type="button"
                onClick={onProUpsell}
                data-testid="settings-plan-upgrade"
                className="shrink-0 rounded-full bg-[#2563EB] px-3.5 py-2 text-[12px] font-bold text-white transition hover:bg-[#1D4ED8] cursor-pointer"
              >
                {t('plan.seePro')}
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/15 bg-[#030306] px-4 pt-2 gap-2 text-xs font-medium overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('persona')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg transition-all cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'persona'
                ? 'border-[#2563EB] text-[#93C5FD] bg-white/10'
                : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Shield size={14} /> Persona Instructions
          </button>
          <button
            onClick={() => setActiveTab('model')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg transition-all cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'model'
                ? 'border-[#2563EB] text-[#93C5FD] bg-white/10'
                : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Cpu size={14} /> Gemini Model
          </button>
          <button
            onClick={() => setActiveTab('voice')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg transition-all cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'voice'
                ? 'border-[#2563EB] text-[#93C5FD] bg-white/10'
                : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Volume2 size={14} /> Voice & Audio
          </button>
          <button
            onClick={() => setActiveTab('theme')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg transition-all cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'theme'
                ? 'border-[#2563EB] text-[#93C5FD] bg-white/10'
                : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Sliders size={14} /> Appearance
          </button>
          <button
            onClick={() => setActiveTab('account')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg transition-all cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'account'
                ? 'border-[#2563EB] text-[#93C5FD] bg-white/10'
                : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <UserRound size={14} /> Account
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm flex-1">
          {activeTab === 'persona' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider block mb-1">
                  Preset Personas
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PERSONA_PRESETS.map((preset) => {
                    const isSelected = current.persona.trim() === preset.prompt.trim();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.prompt)}
                        className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-white/15 border-[#2563EB] text-white'
                            : 'bg-[#070911] border-white/10 text-[#F8FAFC] hover:border-white/30'
                        }`}
                      >
                        <div className="font-semibold text-xs text-[#93C5FD] mb-0.5 flex items-center justify-between">
                          <span>{preset.name}</span>
                          {isSelected && <Check size={14} className="text-[#2563EB]" />}
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider">
                    Custom System Instruction
                  </label>
                  <span className="text-[11px] text-[#64748B] font-mono">
                    {`${current.persona.length} chars`}
                  </span>
                </div>
                <textarea
                  rows={6}
                  value={current.persona}
                  onChange={(e) => setCurrent({ ...current, persona: e.target.value })}
                  placeholder="Define how Anthony ASI thinks, communicates, and assists you..."
                  className="w-full p-3.5 rounded-xl bg-[#030306] border border-white/20 text-[#F8FAFC] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] transition-all resize-none"
                />
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  Anthony ASI will adhere to this system instruction during every conversation.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'model' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider block mb-1">
                  Active Gemini Model
                </label>
                <p className="text-xs text-[#94A3B8] mb-3">
                  Select which Google Gemini foundational model powers Anthony ASI's responses.
                </p>
              </div>

              <div className="space-y-3">
                {AVAILABLE_MODELS.map((m) => {
                  const isSelected = current.model === m.id;
                  // Pro model is paywall-gated: on a free plan the row is
                  // locked and tapping it hands off to the paywall instead
                  // of selecting the model. (App's Save handler is the
                  // backstop if a selection ever slips through.)
                  const locked = m.id === PRO_MODEL_ID && !isProSubscriber;
                  return (
                    <div
                      key={m.id}
                      data-testid={locked ? 'settings-model-pro-locked' : undefined}
                      onClick={() => {
                        if (locked) {
                          onProUpsell?.();
                          return;
                        }
                        setCurrent({ ...current, model: m.id });
                      }}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#2563EB]/10 border-[#2563EB] shadow-md shadow-black/40'
                          : 'bg-[#070911] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">{m.name}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/20 text-[#93C5FD] border border-white/30">
                            {m.tag}
                          </span>
                          {locked && (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#2563EB]/20 text-[#93C5FD] border border-[#2563EB]/40">
                              <Lock size={10} /> PRO PLAN
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#94A3B8]">
                          {locked ? `${m.description} Locked on the free plan — tap to see Pro.` : m.description}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'border-[#2563EB] bg-[#2563EB] text-[#030306]'
                            : 'border-white/20 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'voice' && (
            <div className="space-y-5">
              {/* Auto speak toggle */}
              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-sm text-white block">Auto-speak Replies</span>
                  <p className="text-xs text-[#94A3B8]">
                    Automatically read assistant replies aloud when completed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrent({ ...current, autoSpeak: !current.autoSpeak })}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    current.autoSpeak ? 'bg-[#2563EB]' : 'bg-[#232833]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      current.autoSpeak ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* TTS Provider */}
              <div>
                <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider block mb-2">
                  Speech Synthesis Engine
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrent({ ...current, ttsProvider: 'gemini' })}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      current.ttsProvider === 'gemini'
                        ? 'bg-white/15 border-[#2563EB] text-white'
                        : 'bg-[#070911] border-white/10 text-[#F8FAFC]'
                    }`}
                  >
                    <span className="text-xs font-bold block text-[#93C5FD]">Gemini Neural TTS</span>
                    <span className="text-[11px] text-[#94A3B8]">High-fidelity 24kHz audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrent({ ...current, ttsProvider: 'browser' })}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      current.ttsProvider === 'browser'
                        ? 'bg-white/15 border-[#2563EB] text-white'
                        : 'bg-[#070911] border-white/10 text-[#F8FAFC]'
                    }`}
                  >
                    <span className="text-xs font-bold block text-[#F8FAFC]">Browser Native</span>
                    <span className="text-[11px] text-[#94A3B8]">Instant offline synthesis</span>
                  </button>
                </div>
              </div>

              {/* Prebuilt voice selection (for Gemini TTS) */}
              {current.ttsProvider === 'gemini' && (
                <div>
                  <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider block mb-2">
                    Gemini Voice Persona
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'Puck', desc: 'Calm & Masculine' },
                      { id: 'Charon', desc: 'Deep & Steady' },
                      { id: 'Fenrir', desc: 'Resolute & Bold' },
                      { id: 'Kore', desc: 'Warm & Articulate' },
                      { id: 'Zephyr', desc: 'Crisp & Modern' },
                    ].map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setCurrent({ ...current, ttsVoice: v.id })}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all ${
                          current.ttsVoice === v.id
                            ? 'bg-white/20 border-[#2563EB] text-white'
                            : 'bg-[#070911] border-white/10 text-[#F8FAFC] hover:border-white/15'
                        }`}
                      >
                        <span className="text-xs font-semibold block text-[#F8FAFC]">{v.id}</span>
                        <span className="text-[10px] text-[#94A3B8]">{v.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Speed rate */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider">
                    Speech Rate
                  </label>
                  <span className="text-xs font-mono text-[#93C5FD]">{current.speechRate}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.5"
                  step="0.1"
                  value={current.speechRate}
                  onChange={(e) =>
                    setCurrent({ ...current, speechRate: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
              </div>
            </div>
          )}

          {activeTab === 'theme' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#070911] border border-white/15">
                <span className="font-semibold text-sm text-white block">
                  {t('theme.heading')}
                </span>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  {t('theme.body')}
                </p>
                <div
                  className="mt-3 grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Appearance theme"
                  data-testid="theme-picker"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={appTheme === 'dark'}
                    data-testid="theme-dark"
                    onClick={() => chooseTheme('dark')}
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold cursor-pointer border ${
                      appTheme === 'dark'
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white/5 text-[#F8FAFC] border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <Moon size={15} /> {t('theme.dark')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={appTheme === 'light'}
                    data-testid="theme-light"
                    onClick={() => chooseTheme('light')}
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold cursor-pointer border ${
                      appTheme === 'light'
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white/5 text-[#F8FAFC] border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <Sun size={15} /> {t('theme.light')}
                    <span className="text-[10px] font-extrabold tracking-wider uppercase opacity-80">{t('theme.default')}</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-sm text-white block">
                    Volcano Ambient Lighting
                  </span>
                  <p className="text-xs text-[#94A3B8]">
                    Render the deep-black volcano backdrop and home glow
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCurrent({ ...current, stormEffects: !current.stormEffects })
                  }
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    current.stormEffects ? 'bg-[#2563EB]' : 'bg-[#232833]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      current.stormEffects ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-white/5 border border-white/15 text-xs text-[#94A3B8] space-y-1">
                <span className="text-[#93C5FD] font-semibold block">Aesthetic Notes:</span>
                <p>Designed around obsidian black (#030306), royal blue (#2563EB), and light typography.</p>
                <p>Features zero-pill modern panels, high-contrast typography, and tactile feedback.</p>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-4" data-testid="settings-account">
              <div className="p-4 rounded-xl bg-[#070911] border border-white/15">
                <span className="font-semibold text-sm text-white block">
                  {user ? `Signed in as ${user.email || 'your account'}` : 'Guest session'}
                </span>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  {user
                    ? 'Your conversations, memories, and usage are saved to your account. Session events (sign up, log in, log out, revocation) are logged for 7 days only, with hashed IPs — never raw addresses.'
                    : 'You are browsing as a guest. Guest chats and memory live only on this device, and you can erase them right here — Delete all conversations below, and Delete all memory on the Memory page. There is no server account to delete yet: sign in from the account row in the menu to save your work to an account, and once you have one, account deletion starts on this tab.'}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 text-xs text-[#94A3B8] leading-relaxed space-y-1.5">
                <span className="text-[#93C5FD] font-semibold block text-sm">Your data &amp; rights</span>
                <p>
                  <a href="/privacy.html" className="text-[#93C5FD] underline underline-offset-2">Privacy Policy</a>
                  {' · '}
                  <a href="/terms.html" className="text-[#93C5FD] underline underline-offset-2">Terms of Use</a>
                  {' · '}
                  <a href="/delete-account.html" className="text-[#93C5FD] underline underline-offset-2">Delete account page</a>
                </p>
                <p>We never sell your personal data. Deleting your account signs you out everywhere at once, starts a 7-day grace period (sign back in to cancel), then permanently erases your conversations, memories, usage, and session logs. If the Delete account button below says in-app deletion is not live for your account yet, the account deletion page and the email path complete the same deletion, with the same 7-day rule.</p>
              </div>

              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 text-xs text-[#94A3B8] leading-relaxed space-y-1.5" data-testid="settings-help">
                <span className="text-[#93C5FD] font-semibold block text-sm">Help</span>
                <p>
                  Stuck on something? Email the crew at{' '}
                  <a href="mailto:willow.rain.llc@gmail.com" className="text-[#93C5FD] underline underline-offset-2">
                    willow.rain.llc@gmail.com
                  </a>
                  {' '}— a real person reads it. The{' '}
                  <a href="/privacy.html" target="_blank" rel="noreferrer" className="text-[#93C5FD] underline underline-offset-2">Privacy Policy</a>
                  {' '}and{' '}
                  <a href="/terms.html" target="_blank" rel="noreferrer" className="text-[#93C5FD] underline underline-offset-2">Terms of Use</a>
                  {' '}answer most questions about your data and your plan.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#070911] border border-white/15 text-xs text-[#94A3B8] leading-relaxed space-y-2">
                <span className="text-[#93C5FD] font-semibold block text-sm">Export your data</span>
                <p>One JSON file with your conversations, memories, tasks, and artifacts — the same data this app keeps for you, in a file you own.</p>
                <button
                  type="button"
                  onClick={() => {
                    onExportAll?.();
                    setExportNote('Export started — look for anthony-asi-export.json in your downloads.');
                  }}
                  data-testid="export-all"
                  className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  Export all data
                </button>
                {exportNote && (
                  <p className="text-[#93C5FD]" data-testid="export-feedback" role="status">
                    {exportNote}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#070911] border border-red-400/30">
                <span className="font-semibold text-sm text-white block">Danger zone</span>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  {`Delete every conversation in this account scope (${conversationCount ?? 0} right now). Memories, tasks, and your account stay. This cannot be undone.`}
                </p>
                {deleteChatsStep === 'done' ? (
                  <p className="text-xs text-[#93C5FD] mt-2 leading-relaxed" data-testid="delete-chats-done" role="status">
                    All conversations deleted — a fresh chat is ready. Memories, tasks, and your account were not touched.
                  </p>
                ) : deleteChatsStep === 'confirm' ? (
                  <div className="mt-2.5 space-y-2" data-testid="delete-chats-confirm">
                    <p className="text-xs text-red-200 leading-relaxed">
                      {`Really delete all ${conversationCount ?? 0} conversations? This cannot be undone.`}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        data-testid="delete-all-chats-confirm"
                        onClick={() => {
                          onDeleteAllConversations?.();
                          setDeleteChatsStep('done');
                        }}
                        className="px-4 py-2 rounded-lg bg-red-500/90 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Yes, delete all conversations
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteChatsStep('idle')}
                        className="px-4 py-2 rounded-lg text-xs font-medium text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                      >
                        Keep them
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="delete-all-chats"
                    disabled={(conversationCount ?? 0) === 0}
                    onClick={() => setDeleteChatsStep('confirm')}
                    className="mt-2.5 px-4 py-2 rounded-lg border border-red-400/50 text-red-200 hover:bg-red-500/10 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {(conversationCount ?? 0) === 0 ? 'No conversations to delete' : 'Delete all conversations'}
                  </button>
                )}
              </div>

              {user && (
                <div className="p-4 rounded-xl bg-[#070911] border border-red-400/30">
                  <span className="font-semibold text-sm text-white block">Delete account</span>
                  {deleteStep === 'done' ? (
                    <p className="text-xs text-[#93C5FD] mt-1.5 leading-relaxed" data-testid="delete-done">
                      Your account is marked deleted and all sessions were revoked — you have been
                      signed out everywhere. Sign back in within 7 days to cancel; after 7 days
                      your data is permanently erased.
                    </p>
                  ) : deleteStep === 'unavailable' ? (
                    <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed" data-testid="delete-unavailable">
                      In-app deletion isn't live yet — nothing was deleted. You can still delete
                      your account right now: follow the steps on the{' '}
                      <a href="/delete-account.html" className="text-[#93C5FD] underline underline-offset-2">account deletion page</a>{' '}
                      or email{' '}
                      <a href="mailto:willow.rain.llc@gmail.com" className="text-[#93C5FD] underline underline-offset-2">willow.rain.llc@gmail.com</a>{' '}
                      and we'll start the deletion for you.
                    </p>
                  ) : deleteStep === 'confirm' ? (
                    <div className="mt-2 space-y-2.5">
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        Are you sure? This signs you out everywhere immediately. You have 7 days
                        to change your mind by signing back in; after that, everything is
                        permanently erased.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={false}
                          onClick={async () => {
                            setDeleteStep('busy');
                            const ok = onDeleteAccount ? await onDeleteAccount() : false;
                            setDeleteStep(ok ? 'done' : 'unavailable');
                          }}
                          className="px-4 py-2 rounded-lg bg-red-500/90 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          Yes, delete my account
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteStep('idle')}
                          className="px-4 py-2 rounded-lg text-xs font-medium text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          Keep my account
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        Permanently delete your account and its data, after a 7-day grace period.
                      </p>
                      <button
                        type="button"
                        disabled={deleteStep === 'busy'}
                        onClick={() => setDeleteStep('confirm')}
                        className="mt-2.5 flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-400/50 text-red-200 hover:bg-red-500/10 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 size={13} /> {deleteStep === 'busy' ? 'Working…' : 'Delete account'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#030306] border-t border-white/15 flex items-center justify-between">
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw size={14} /> Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#93C5FD] text-[#030306] text-xs font-bold transition-all cursor-pointer shadow-lg shadow-[#2563EB]/25"
            >
              {savedToast ? <Check size={14} /> : <Sparkles size={14} />}
              {savedToast ? 'Saved!' : dirty ? 'Save Settings' : 'Saved'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
