/**
 * In-house ad feed client.
 *
 * The feed is decided SERVER-side (/api/ads): the server resolves the
 * caller's tier from the owner lane / verified Supabase session and
 * returns only the cards that tier may see (owner: none, premium: no
 * pop-ups, free/guest: the house rotation). This module only fetches
 * and types that feed — it NEVER decides a tier and never invents a
 * card. If the fetch fails, the app simply shows no ads.
 */
import { apiUrl, authHeaders } from './api';

export interface AdCardData {
  id: string;
  kind: 'house' | 'affiliate';
  slot: string | null;
  label: string;
  title: string;
  blurb: string;
  price: string | null;
  video: string | null;
  poster: string;
  cta: string;
  url: string;
  disclosure: string | null;
}

export interface AdPolicyData {
  popups: boolean;
  firstDelaySec: number;
  intervalSec: number;
  maxPerSession: number;
}

export interface AdFeedData {
  tier: string;
  popupsEnabled: boolean;
  policy: AdPolicyData;
  popups: AdCardData[];
  rail: AdCardData[];
}

export const NO_ADS: AdFeedData = {
  tier: 'unknown',
  popupsEnabled: false,
  policy: { popups: false, firstDelaySec: 0, intervalSec: 0, maxPerSession: 0 },
  popups: [],
  rail: [],
};

export async function fetchAdFeed(): Promise<AdFeedData> {
  try {
    const headers = await authHeaders();
    const res = await fetch(apiUrl('/api/ads'), { headers });
    if (!res.ok) return NO_ADS;
    const data = await res.json().catch(() => null);
    if (!data || !Array.isArray(data.popups) || !Array.isArray(data.rail)) return NO_ADS;
    return {
      tier: String(data.tier || 'unknown'),
      popupsEnabled: Boolean(data.popupsEnabled),
      policy: {
        popups: Boolean(data.policy?.popups),
        firstDelaySec: Number(data.policy?.firstDelaySec) || 0,
        intervalSec: Number(data.policy?.intervalSec) || 0,
        maxPerSession: Number(data.policy?.maxPerSession) || 0,
      },
      popups: data.popups as AdCardData[],
      rail: data.rail as AdCardData[],
    };
  } catch {
    return NO_ADS;
  }
}
