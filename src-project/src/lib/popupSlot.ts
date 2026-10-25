/**
 * popupSlot — the ONE pop-up slot (Amendment 5, Oct 25 2026).
 *
 * Root cause of the crowding screenshot (a Venice mini-card AND a
 * full-size Swagbucks card stacked over the chat at once):
 * PartnerPopup and HouseAdPopup were independent components with
 * independent timers and no shared state — nothing stopped both
 * from being visible in the same moment. The fix is at that level:
 * a shared slot both systems must acquire before showing. First
 * come holds it; the other waits. After a release, a minimum quiet
 * gap must pass before anyone acquires again, so appearances are
 * serialized with real space between them — never stacked, never
 * back-to-back.
 */

const TEST = import.meta.env.VITE_AA_ADS_TEST === '1';
/** Quiet gap after one pop-up leaves before the next may appear. */
export const POPUP_MIN_GAP_MS = TEST ? 4000 : 25000;
/** How often a waiting pop-up re-checks the slot. */
export const POPUP_RETRY_MS = TEST ? 1500 : 5000;

let holder: string | null = null;
let lastReleaseAt = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export const popupSlot = {
  /** Try to take the slot for `id`. True = you may show now. */
  tryAcquire(id: string): boolean {
    if (holder === id) return true;
    if (holder !== null) return false;
    if (lastReleaseAt > 0 && Date.now() - lastReleaseAt < POPUP_MIN_GAP_MS) {
      return false;
    }
    holder = id;
    emit();
    return true;
  },
  /** Give the slot back (dismissed / retreated / unmounted). */
  release(id: string): void {
    if (holder !== id) return;
    holder = null;
    lastReleaseAt = Date.now();
    emit();
  },
  isHeld(): boolean {
    return holder !== null;
  },
  /** Notified on every acquire/release — a waiting pop-up can retry. */
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
