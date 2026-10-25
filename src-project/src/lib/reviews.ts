/**
 * Reviews — leave-a-review form + reviews wall (owner order Oct 24, 2026:
 * "leave a review sections on these builds and companies").
 *
 * GENUINE REVIEWS ONLY (owner's fake-engagement carve-out): this module
 * stores exactly what a user types into the form on this device. Nothing
 * is seeded, pre-filled, or fabricated — a fresh install shows the honest
 * empty state ("No reviews yet — be the first").
 *
 * STORAGE HONESTY: there is no reviews endpoint on the Anthony ASI server
 * today, so reviews live on THIS DEVICE ONLY (localStorage key
 * `aa_reviews_v1`). They do not sync, they are not moderated, and other
 * people cannot see them yet. The staged server follow-up mirrors the
 * Obsidian model exactly: a `public.reviews`-style table with an
 * `approved` moderation flag, a GET/POST `/api/reviews` function, and
 * this wall reading approved rows once it exists (see
 * reviews-build/BUILD-NOTES.md in the app folder).
 */

export interface ReviewItem {
  id: string;
  name: string;
  /** 1–5 stars, chosen by the reviewer. */
  rating: number;
  text: string;
  createdAt: number;
}

export const REVIEWS_STORAGE_KEY = 'aa_reviews_v1';

export function loadReviews(): ReviewItem[] {
  try {
    const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (r): r is ReviewItem =>
          !!r &&
          typeof r.name === 'string' &&
          typeof r.text === 'string' &&
          typeof r.rating === 'number' &&
          r.rating >= 1 &&
          r.rating <= 5 &&
          typeof r.createdAt === 'number',
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function addReview(name: string, rating: number, text: string): ReviewItem[] {
  const item: ReviewItem = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    rating,
    text: text.trim(),
    createdAt: Date.now(),
  };
  const next = [item, ...loadReviews()];
  try {
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* private mode etc. — the wall still shows it for this session */
  }
  return next;
}

export function deleteReview(id: string): ReviewItem[] {
  const next = loadReviews().filter((r) => r.id !== id);
  try {
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore — same as above */
  }
  return next;
}
