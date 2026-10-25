import React, { useState } from 'react';
import { ArrowLeft, Star, Trash2 } from 'lucide-react';
import { TopBar } from './TopBar';
import { addReview, deleteReview, loadReviews, type ReviewItem } from '../lib/reviews';

interface ReviewsPageProps {
  onBack: () => void;
  onOpenSidebar: () => void;
  modelShort: string;
  usageUsed: number;
  isPro: boolean;
  onTogglePro: () => void;
  initial: string;
  onAvatarClick: () => void;
}

const STAR_ON = '#FCD34D';
const STAR_OFF = '#64748B';

const Stars: React.FC<{ value: number; size?: number }> = ({ value, size = 15 }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        size={size}
        color={n <= value ? STAR_ON : STAR_OFF}
        fill={n <= value ? STAR_ON : 'none'}
        aria-hidden="true"
      />
    ))}
  </span>
);

/**
 * Reviews — the leave-a-review form + the wall of what people wrote.
 *
 * Honest by construction (owner's fake-engagement carve-out): the wall
 * renders ONLY reviews a user actually submitted on this device; the
 * empty state says so. Storage is device-local until the staged server
 * wall (Obsidian-style approved moderation) lands — the page says that
 * out loud instead of implying a public wall that doesn't exist yet.
 */
export const ReviewsPage: React.FC<ReviewsPageProps> = ({
  onBack,
  onOpenSidebar,
  modelShort,
  usageUsed,
  isPro,
  onTogglePro,
  initial,
  onAvatarClick,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>(() => loadReviews());
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const average = reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNote(null);
    if (!name.trim()) {
      setError('Add your name so the review is signed — anonymous reviews don’t go up.');
      return;
    }
    if (rating < 1) {
      setError('Pick a star rating — 1 to 5.');
      return;
    }
    if (!text.trim()) {
      setError('Write a line or two about your experience.');
      return;
    }
    setReviews(addReview(name, rating, text));
    setName('');
    setRating(0);
    setText('');
    setNote('Thanks — your review is on the wall below. It lives on this device for now (see the note under the form).');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0" data-testid="view-reviews">
      <TopBar
        onOpenSidebar={onOpenSidebar}
        modelShort={modelShort}
        usageUsed={usageUsed}
        isPro={isPro}
        onTogglePro={onTogglePro}
        initial={initial}
        onAvatarClick={onAvatarClick}
      />
      <div className="flex-1 overflow-y-auto bg-[#030306] relative">
        <div className="home-backdrop" aria-hidden="true" />
        <div className="relative max-w-[680px] mx-auto px-5 py-6 pb-16">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white transition-colors cursor-pointer mb-4"
          >
            <ArrowLeft size={16} /> Back to chat
          </button>

          <p className="text-[12px] tracking-[0.14em] uppercase text-[#2563EB] font-bold">
            Real words from real users
          </p>
          <h1 className="font-serif-display text-[36px] leading-tight text-[#F8FAFC] mt-2">Reviews</h1>
          <p className="text-[#94A3B8] leading-relaxed text-[15px] mt-2">
            Used Anthony ASI? Say how it went — the good, the bad, the broken. Every review on
            this wall was written by a user in the form below. Nothing here is seeded, bought,
            or written by us.
          </p>

          {/* Leave a review */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#070911] border border-white/10 p-5 mt-6"
            data-testid="review-form"
          >
            <h2 className="text-[#F8FAFC] font-semibold text-[17px]">Leave a review</h2>

            <label className="block mt-4 text-[13px] text-[#94A3B8]" htmlFor="review-name">
              Your name
            </label>
            <input
              id="review-name"
              data-testid="review-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Marcus D."
              className="mt-1.5 w-full bg-[#030306] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
            />

            <span className="block mt-4 text-[13px] text-[#94A3B8]">Your rating</span>
            <div className="flex items-center gap-1 mt-1.5" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n === 1 ? '' : 's'}`}
                  data-testid={`review-star-${n}`}
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    size={26}
                    color={n <= rating ? STAR_ON : STAR_OFF}
                    fill={n <= rating ? STAR_ON : 'none'}
                  />
                </button>
              ))}
              {rating > 0 && (
                <span className="text-sm text-[#94A3B8] ml-2">
                  {rating} of 5
                </span>
              )}
            </div>

            <label className="block mt-4 text-[13px] text-[#94A3B8]" htmlFor="review-text">
              Your review
            </label>
            <textarea
              id="review-text"
              data-testid="review-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="What did you use it for? What worked, what didn’t?"
              className="mt-1.5 w-full bg-[#030306] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#2563EB]/60 resize-y"
            />

            {error && (
              <p className="text-sm text-[#FCA5A5] mt-3" role="alert">
                {error}
              </p>
            )}
            {note && (
              <p className="text-sm text-[#4ADE80] mt-3" role="status">
                {note}
              </p>
            )}

            <button
              type="submit"
              data-testid="review-submit"
              className="mt-4 bg-[#2563EB] text-white text-sm font-semibold rounded-xl px-5 py-2.5 cursor-pointer hover:bg-[#1D4ED8] transition-colors"
            >
              Post my review
            </button>
            <p className="text-[13px] text-[#64748B] leading-relaxed mt-3">
              Honest storage note: reviews are saved on this device only for now — they don’t
              sync or appear for other people yet. A public, moderated wall (the same
              approved-first model as Obsidian’s reviews) is the staged next step.
            </p>
          </form>

          {/* The wall */}
          <div className="flex items-baseline justify-between mt-8">
            <h2 className="text-[#F8FAFC] font-semibold text-[19px]">What users say</h2>
            {reviews.length > 0 && (
              <span className="text-sm text-[#94A3B8]">
                {average.toFixed(1)} average · {reviews.length} review{reviews.length === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="grid gap-2.5 mt-3">
            {reviews.length === 0 ? (
              <div
                className="rounded-2xl bg-[#070911] border border-white/10 p-5 text-sm text-[#94A3B8] leading-relaxed"
                data-testid="reviews-empty"
              >
                No reviews yet — be the first to leave one.
              </div>
            ) : (
              reviews.map((r) => (
                <article
                  key={r.id}
                  className="rounded-2xl bg-[#070911] border border-white/10 p-5"
                  data-testid="review-card"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Stars value={r.rating} />
                    <button
                      type="button"
                      onClick={() => setReviews(deleteReview(r.id))}
                      aria-label="Delete your review"
                      className="text-[#64748B] hover:text-[#FCA5A5] transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="text-[#F8FAFC] text-[15px] leading-relaxed mt-2 whitespace-pre-wrap">{r.text}</p>
                  <p className="text-[13px] text-[#64748B] mt-2">
                    — {r.name} · {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
