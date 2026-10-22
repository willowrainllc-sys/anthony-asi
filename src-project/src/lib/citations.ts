/**
 * Citation handling for web-grounded answers.
 *
 * The chat function appends grounding sources to the streamed answer as a
 * trailing markdown block:
 *
 *     **Sources:**
 *     - [Title](https://example.com)
 *     - [Other title](https://example.org)
 *
 * Variant B renders those as NUMBERED CITATION CHIPS instead of a pasted
 * paragraph: this module splits the block off the answer, returns the
 * sources as data, and maps the model's inline `[n]` markers onto the
 * source list so the renderer can draw red superscript chips.
 */

export interface SourceRef {
  title: string;
  url: string;
}

export interface ParsedAnswer {
  body: string;
  sources: SourceRef[];
}

const SOURCES_HEADER = /\n?\s*\*\*Sources:\*\*\s*\n/i;
const SOURCE_LINE = /^-\s*\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*$/;

/** Split a trailing "**Sources:**" block off an assistant message. */
export function parseSources(content: string): ParsedAnswer {
  const match = content.match(SOURCES_HEADER);
  if (!match || match.index === undefined) return { body: content, sources: [] };

  const tail = content.slice(match.index + match[0].length);
  const sources: SourceRef[] = [];
  for (const line of tail.split('\n')) {
    const m = line.trim().match(SOURCE_LINE);
    if (m) sources.push({ title: m[1], url: m[2] });
  }
  if (sources.length === 0) return { body: content, sources: [] };
  return { body: content.slice(0, match.index).trimEnd(), sources };
}

/**
 * True while a message is still streaming AND its tail already looks like a
 * sources block arriving — used to hide the half-typed block so users never
 * see the raw "**Sources:**" text flash before the chips render.
 */
export function hasPartialSourcesTail(content: string): boolean {
  return /\n\s*\*\*Sources:\*\*\s*\n?(-\s*(\[[^\]]*\]?)?(\([^)]*)?)?\s*$/.test(content) ||
    /\n\s*\*\*Sources:\*\*\s*$/.test(content) ||
    /\n\s*\*\*Sources:\s*$/.test(content) ||
    /\n\s*\*\*Sources$/.test(content) ||
    /\n\s*\*\*Sour/.test(content.slice(-24));
}

/**
 * Insert plain `[n]` citation markers into an answer body. Gemini's grounded
 * text does not reliably carry markers, so when the model didn't add any we
 * distribute them deterministically: the first marker after the first
 * paragraph, the rest spread across the remaining paragraphs in order —
 * never more markers than sources. If the model already emitted `[n]`
 * markers that fit the source list, the body is returned untouched.
 */
export function addCitations(body: string, sourceCount: number): string {
  if (sourceCount === 0 || !body.trim()) return body;
  const existing = body.match(/\[(\d{1,2})\]/g);
  if (existing && existing.some((m) => Number(m.slice(1, -1)) <= sourceCount)) {
    return body;
  }

  const paragraphs = body.split('\n');

  // Exact mapping: a numbered list with one item per source (e.g. a
  // headlines answer) maps item n → citation [n], in order.
  const numberedIdx = paragraphs
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => /^\s*\d+\.\s+\S/.test(p))
    .map(({ i }) => i);
  if (numberedIdx.length === sourceCount && sourceCount > 1) {
    return paragraphs
      .map((p, i) => {
        const pos = numberedIdx.indexOf(i);
        return pos >= 0 ? p.replace(/\s+$/, '') + ` [${pos + 1}]` : p;
      })
      .join('\n');
  }

  const textIdx = paragraphs
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => {
      const t = p.trim();
      return (
        t.length > 40 &&
        !t.startsWith('#') &&
        !t.startsWith('```') &&
        !t.startsWith('|') &&
        !t.startsWith('>')
      );
    })
    .map(({ i }) => i);
  if (textIdx.length === 0) return body;

  const picks: { para: number; cite: number }[] = [];
  const perPara = Math.max(1, Math.floor(textIdx.length / sourceCount));
  for (let s = 0; s < sourceCount; s++) {
    const para = textIdx[Math.min(s * perPara, textIdx.length - 1)];
    if (para !== undefined) picks.push({ para, cite: s + 1 });
  }

  const byPara = new Map<number, number[]>();
  for (const { para, cite } of picks) {
    byPara.set(para, [...(byPara.get(para) || []), cite]);
  }
  return paragraphs
    .map((p, i) => {
      const cites = byPara.get(i);
      if (!cites) return p;
      const trimmed = p.replace(/\s+$/, '');
      return trimmed + cites.map((n) => ` [${n}]`).join('');
    })
    .join('\n');
}
