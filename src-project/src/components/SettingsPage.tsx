import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useLang } from '../lib/lang';

/**
 * FULL SETTINGS PAGE (parity extension, Oct 25 2026 — the Muse
 * settings inventory in AA's expression): plan/usage card on top,
 * then the full row list. Rows wired to real AA systems navigate
 * or act; rows with no backend yet carry an HONEST state line —
 * never a fake working control. Device + permission rows read the
 * browser's real state.
 */

interface Row {
  id: string;
  label: string;
  value?: string;
  state?: string;
  action?: () => void;
  href?: string;
  danger?: boolean;
}

export const SettingsPage: React.FC<{
  planName: string;
  isPremium: boolean;
  chatsUsed: number;
  chatsLimit: number | null;
  imagesUsed: number;
  imagesLimit: number | null;
  agentName: string;
  userEmail: string | null;
  onBack: () => void;
  onManageSubscription: () => void;
  onNavigate: (view: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}> = ({
  planName,
  isPremium,
  chatsUsed,
  chatsLimit,
  imagesUsed,
  imagesLimit,
  agentName,
  userEmail,
  onBack,
  onManageSubscription,
  onNavigate,
  onSignIn,
  onSignOut,
}) => {
  const { t, lang, setLang } = useLang();
  const L = (en: string, es: string) => (lang === 'es' ? es : en);
  const [permLine, setPermLine] = useState<string>('');
  const [deviceLine, setDeviceLine] = useState<string>('');

  useEffect(() => {
    // REAL browser state: permission statuses + this device.
    const nav = navigator as Navigator & {
      userAgentData?: { platform?: string };
      permissions?: { query: (d: { name: string }) => Promise<{ state: string }> };
    };
    setDeviceLine(nav.userAgentData?.platform || nav.platform || '—');
    (async () => {
      if (!nav.permissions?.query) {
        setPermLine(L('Managed by your browser', 'Lo gestiona tu navegador'));
        return;
      }
      const parts: string[] = [];
      for (const [name, label] of [
        ['microphone', L('Mic', 'Micrófono')],
        ['notifications', L('Alerts', 'Avisos')],
      ] as const) {
        try {
          const r = await nav.permissions.query({ name });
          parts.push(`${label}: ${r.state}`);
        } catch {
          /* permission name unsupported — skipped honestly */
        }
      }
      setPermLine(parts.join(' · ') || L('Managed by your browser', 'Lo gestiona tu navegador'));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bar = (used: number, limit: number | null) =>
    limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : used > 0 ? 100 : 0;

  const rows: Row[] = [
    { id: 'connectors', label: L('Connectors', 'Conectores'), value: L('Open', 'Abrir'), action: () => onNavigate('connectors') },
    { id: 'wallet', label: L('Wallet', 'Billetera'), state: t('settings.notLive') },
    { id: 'credentials', label: L('Secure credentials store', 'Bóveda de credenciales'), state: t('settings.vaultNote') },
    { id: 'permissions', label: L('Permissions', 'Permisos'), value: permLine || '…' },
    { id: 'channels', label: L('Messaging channels', 'Canales de mensajería'), state: t('settings.notLive') },
    { id: 'devices', label: L('Devices', 'Dispositivos'), value: `${t('settings.thisDevice')}: ${deviceLine || '…'}` },
    { id: 'notifications', label: L('Notifications', 'Notificaciones'), value: permLine || '…' },
    {
      id: 'appearance',
      label: L('Appearance', 'Apariencia'),
      value:
        typeof document !== 'undefined'
          ? document.documentElement.dataset.theme === 'light'
            ? L('Light', 'Claro')
            : L('Dark', 'Oscuro')
          : undefined,
    },
    { id: 'applock', label: L('App lock', 'Bloqueo de la app'), state: t('settings.notLive') },
    { id: 'assistant', label: L('Default assistant', 'Asistente predeterminado'), value: agentName, action: () => onNavigate('profile') },
    {
      id: 'homescreen',
      label: L('Add to home screen', 'Añadir a pantalla de inicio'),
      state: L('Browser menu → “Add to Home Screen”', 'Menú del navegador → «Añadir a pantalla de inicio»'),
    },
    { id: 'referral', label: L('Redeem referral code', 'Canjear código de referido'), state: t('settings.notLive') },
    { id: 'data', label: L('Data controls', 'Controles de datos'), value: L('Memory', 'Memoria'), action: () => onNavigate('memory') },
    {
      id: 'delete',
      label: L('Delete account', 'Eliminar cuenta'),
      href: 'https://anthonyasi.com/delete-account.html',
      value: 'anthonyasi.com/delete-account.html',
    },
    {
      id: 'report',
      label: L('Report an issue', 'Reportar un problema'),
      href: 'mailto:willow.rain.llc@gmail.com?subject=Anthony%20ASI%20—%20issue%20report',
      value: 'willow.rain.llc@gmail.com',
    },
    { id: 'help', label: L('Help & support', 'Ayuda y soporte'), value: L('Ask the crew', 'Pregunta al equipo'), action: () => onNavigate('chat') },
    { id: 'privacy', label: L('Privacy policy', 'Política de privacidad'), href: 'https://anthonyasi.com/privacy', value: 'anthonyasi.com/privacy' },
    { id: 'terms', label: L('Terms', 'Términos'), href: 'https://anthonyasi.com/terms', value: 'anthonyasi.com/terms' },
    {
      id: 'account',
      label: L('Account', 'Cuenta'),
      value: userEmail ?? t('settings.guest'),
      action: userEmail ? undefined : onSignIn,
    },
    ...(userEmail
      ? [{ id: 'logout', label: t('settings.logOut'), danger: true, action: onSignOut } as Row]
      : []),
  ];

  const rowInner = (r: Row) => (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14.5px] font-semibold ${r.danger ? 'text-red-300' : 'text-white'}`}>
          {r.label}
        </span>
        {r.state && <span className="mt-0.5 block text-[12px] leading-snug text-slate-500">{r.state}</span>}
      </span>
      {r.value && <span className="max-w-[46%] shrink-0 truncate text-right text-[12.5px] text-slate-400">{r.value}</span>}
      {(r.action || r.href) && <ChevronRight size={15} className="shrink-0 text-slate-600" />}
    </>
  );

  return (
    <div className="flex-1 overflow-y-auto min-w-0" data-testid="settings-page">
      <div className="mx-auto w-full max-w-[700px] px-5 pb-10 pt-6">
        <button
          type="button"
          onClick={onBack}
          data-testid="settings-back"
          className="mb-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-[13px] font-semibold text-slate-300 transition hover:text-white"
        >
          <ArrowLeft size={14} /> {t('profile.back')}
        </button>
        <h1 className="text-[26px] font-extrabold leading-tight text-white">{t('settings.title')}</h1>

        {/* PLAN / USAGE CARD */}
        <div className="matte-card mt-5 rounded-3xl p-5" data-testid="settings-plan-card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-500">{t('settings.plan')}</p>
              <p className="mt-1 text-[18px] font-extrabold text-white">{planName}</p>
            </div>
            <button
              type="button"
              onClick={onManageSubscription}
              data-testid="settings-manage"
              className="royal-send-btn shrink-0 cursor-pointer rounded-full px-4 py-2.5 text-[13px] font-bold text-white"
            >
              {t('settings.manage')}
            </button>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-[12px] font-semibold text-slate-400">
                <span>{t('settings.chatsToday')}</span>
                <span>
                  {chatsUsed}
                  {chatsLimit ? ` / ${chatsLimit}` : ''}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${bar(chatsUsed, chatsLimit)}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-semibold text-slate-400">
                <span>{t('settings.imagesToday')}</span>
                <span>
                  {imagesUsed}
                  {imagesLimit ? ` / ${imagesLimit}` : ''}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#8B3DFF]" style={{ width: `${bar(imagesUsed, imagesLimit)}%` }} />
              </div>
            </div>
          </div>
          {isPremium && <p className="mt-3 text-[12px] text-emerald-300">Premium active — the gate is passed for this account.</p>}
        </div>

        {/* ROWS */}
        <div className="matte-card mt-5 divide-y divide-white/5 rounded-3xl px-4" data-testid="settings-rows">
          {rows.map((r) =>
            r.href ? (
              <a
                key={r.id}
                href={r.href}
                target={r.href.startsWith('http') ? '_blank' : undefined}
                rel="noreferrer"
                data-testid={`settings-row-${r.id}`}
                className="flex w-full items-center gap-3 py-3.5"
              >
                {rowInner(r)}
              </a>
            ) : r.action ? (
              <button
                key={r.id}
                type="button"
                onClick={r.action}
                data-testid={`settings-row-${r.id}`}
                className="flex w-full cursor-pointer items-center gap-3 py-3.5 text-left"
              >
                {rowInner(r)}
              </button>
            ) : (
              <div key={r.id} data-testid={`settings-row-${r.id}`} className="flex w-full items-center gap-3 py-3.5">
                {rowInner(r)}
              </div>
            ),
          )}
          {/* LANGUAGE — placement law (owner, Oct 25): language lives in
              the drawer + Settings ONLY. No floating pill anywhere. */}
          <div data-testid="settings-row-language" className="flex w-full items-center gap-3 py-3.5">
            <span className="min-w-0 flex-1 truncate text-[14.5px] text-slate-200">
              {L('Language', 'Idioma')}
            </span>
            <span className="flex items-center gap-1" role="group" aria-label={L('Language', 'Idioma')}>
              {(['en', 'es'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  data-testid={`settings-lang-${l}`}
                  className={`min-h-[30px] cursor-pointer rounded-full px-2.5 text-[11px] font-extrabold uppercase tracking-wide ${
                    lang === l ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
