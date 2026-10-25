/**
 * reflow — paragraph reflow for extracted page text (Amendment 3
 * addendum, Oct 25 2026: "when pressing expand, the text and
 * paragraph stay put").
 *
 * Root cause: the browse lane's extracted text arrives with HARD
 * line breaks baked in by the extractor, and the reader rendered it
 * with whitespace-pre-wrap — so the text kept its narrow source
 * wrapping at every width, forever. The fix: split the extraction
 * into real paragraphs (blank-line separated) and join the hard
 * wraps inside each paragraph back into flowing text. Rendered as
 * plain paragraphs, the words re-wrap at whatever width the
 * surface actually is — card, expanded, desktop.
 */
export function reflowParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim())
    .filter((p) => p.length > 0);
}
