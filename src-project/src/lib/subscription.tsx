/**
 * Subscription state — the SINGLE source of truth for Pro entitlement.
 *
 * Every Pro gate in the app (top-bar toggle, model menu, Settings model
 * tab) reads from `useSubscription()`; nothing else may decide whether
 * Pro is on. The gate rule lives in App's model-change path: requesting
 * the Pro model without an active subscription opens the paywall and
 * leaves the model untouched.
 *
 * Where the truth lives today: a per-scope record in localStorage
 * (same scoping discipline as lib/store.ts — guests use `guest`, a
 * signed-in user uses their Supabase auth UUID). The record DEFAULTS TO
 * FREE for every scope. There is deliberately NO client-side code path
 * that can write a Pro record: nothing in this module, the paywall, or
 * any settings screen grants Pro.
 *
 * BILLING HOOKUP (follow-up, not yet wired):
 *   1. Add an `aa_subscriptions` table (user_id PK, plan, status,
 *      current_period_end, stripe_customer_id, stripe_subscription_id)
 *      to supabase-migration.sql, RLS owner-read only.
 *   2. Replace `loadSubscriptionRecord` below with a best-effort rest()
 *      read of that table for the signed-in scope (localStorage stays as
 *      a render cache only, exactly like the rest of store.ts sync).
 *   3. The ONLY writer of a Pro record is the Stripe webhook handler
 *      (server-side, signature-verified) updating `aa_subscriptions`.
 *      Client code must never mark a subscription active on its own —
 *      a "successful" checkout redirect is not proof of payment.
 *   4. PaywallModal's Subscribe button is where the Stripe Checkout
 *      session gets created/opened when this lands; until then it shows
 *      an honest "billing isn't connected yet" state and charges nothing.
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { GUEST_SCOPE } from './store';

/** The model id that requires a Pro subscription. */
export const PRO_MODEL_ID = 'gemini-2.5-pro';
/** Fallback model a free session is held to. */
export const FREE_MODEL_ID = 'gemini-2.5-flash';

export type SubscriptionPlan = 'free' | 'pro';
export type SubscriptionStatus = 'none' | 'active' | 'trialing' | 'past_due' | 'canceled';

export interface SubscriptionRecord {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  /** ISO date the current paid period ends, when known. */
  currentPeriodEnd: string | null;
}

export const FREE_SUBSCRIPTION: SubscriptionRecord = {
  plan: 'free',
  status: 'none',
  currentPeriodEnd: null,
};

const SUB_PREFIX = 'anthony_asi_subscription_v1';
const keyFor = (scope: string) => `${SUB_PREFIX}:${scope}`;

function loadSubscriptionRecord(scope: string): SubscriptionRecord {
  try {
    const raw = localStorage.getItem(keyFor(scope));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        (parsed.plan === 'free' || parsed.plan === 'pro') &&
        typeof parsed.status === 'string'
      ) {
        return {
          plan: parsed.plan,
          status: parsed.status,
          currentPeriodEnd: parsed.currentPeriodEnd ?? null,
        };
      }
    }
  } catch {
    // corrupted storage — fall through to the free default
  }
  return FREE_SUBSCRIPTION;
}

export interface SubscriptionContextValue {
  /** Scope the current record belongs to (guest id or auth UUID). */
  scope: string;
  /** Point the subscription state at a scope (App syncs this with auth). */
  setScope: (scope: string) => void;
  record: SubscriptionRecord;
  plan: SubscriptionPlan;
  /** True only when a Pro plan is in good standing. THE gate input. */
  isProSubscriber: boolean;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scope, setScopeState] = useState<string>(GUEST_SCOPE);
  const [record, setRecord] = useState<SubscriptionRecord>(() => loadSubscriptionRecord(GUEST_SCOPE));

  const setScope = useCallback((next: string) => {
    setScopeState((prev) => {
      if (prev !== next) setRecord(loadSubscriptionRecord(next));
      return next;
    });
  }, []);

  const value = useMemo<SubscriptionContextValue>(() => {
    const isProSubscriber =
      record.plan === 'pro' && (record.status === 'active' || record.status === 'trialing');
    return { scope, setScope, record, plan: record.plan, isProSubscriber };
  }, [scope, setScope, record]);

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
};

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used inside <SubscriptionProvider>');
  return ctx;
}
