import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { SourceRef } from '../lib/citations';

// Sources for the message currently rendering — inline `[n]` markers in the
// text become numbered citation chips linked to these (Variant B pattern).
let citationSources: SourceRef[] = [];

interface MarkdownRendererProps {
  content: string;
  sources?: SourceRef[];
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, sources }) => {
  citationSources = sources || [];
  // Split content into blocks: code blocks vs text blocks
  const parts: { type: 'code' | 'text'; code?: string; lang?: string; text?: string }[] = [];
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;

  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        text: content.substring(lastIndex, match.index),
      });
    }
    parts.push({
      type: 'code',
      lang: match[1] || 'plaintext',
      code: match[2].trimEnd(),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({
      type: 'text',
      text: content.substring(lastIndex),
    });
  }

  return (
    <div className="prose-storm space-y-3">
      {parts.map((part, idx) => {
        if (part.type === 'code') {
          return <CodeBlock key={idx} code={part.code || ''} lang={part.lang || ''} />;
        }
        return <TextBlock key={idx} rawText={part.text || ''} />;
      })}
    </div>
  );
};

const CodeBlock: React.FC<{ code: string; lang: string }> = ({ code, lang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-lg overflow-hidden border border-[#2563EB]/25 bg-[#030306] shadow-lg shadow-black/40">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#070911] border-b border-white/10 text-xs text-[#94A3B8]">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#2563EB] font-semibold">
          {lang || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] text-[#94A3B8] hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-400" />
              <span className="text-emerald-400 font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-[#F8FAFC] bg-[#030306]/90">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const TextBlock: React.FC<{ rawText: string }> = ({ rawText }) => {
  const lines = rawText.split('\n');
  const elements: React.ReactNode[] = [];
  let currentList: { type: 'ul' | 'ol'; items: string[] } | null = null;

  const flushList = () => {
    if (!currentList) return;
    if (currentList.type === 'ul') {
      elements.push(
        <ul key={`ul-${elements.length}`} className="my-2 pl-5 list-disc space-y-1 text-[#F8FAFC]">
          {currentList.items.map((item, i) => (
            <li key={i}>{formatInline(item)}</li>
          ))}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`ol-${elements.length}`} className="my-2 pl-5 list-decimal space-y-1 text-[#F8FAFC]">
          {currentList.items.map((item, i) => (
            <li key={i}>{formatInline(item)}</li>
          ))}
        </ol>
      );
    }
    currentList = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Headers
    if (trimmed.startsWith('### ')) {
      flushList();
      elements.push(
        <h3 key={i} className="text-base font-bold text-[#93C5FD] mt-3 mb-1 tracking-tight">
          {formatInline(trimmed.substring(4))}
        </h3>
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushList();
      elements.push(
        <h2 key={i} className="text-lg font-bold text-[#FFFFFF] mt-4 mb-1.5 tracking-tight border-b border-[#2563EB]/30 pb-1">
          {formatInline(trimmed.substring(3))}
        </h2>
      );
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushList();
      elements.push(
        <h1 key={i} className="text-xl font-extrabold text-white mt-4 mb-2 tracking-tight">
          {formatInline(trimmed.substring(2))}
        </h1>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      flushList();
      elements.push(
        <blockquote key={i} className="border-l-2 border-[#2563EB] pl-3 my-2 text-[#94A3B8] italic bg-[#2563EB]/10 py-1 rounded-r">
          {formatInline(trimmed.substring(2))}
        </blockquote>
      );
      continue;
    }

    // Unordered List (- or *)
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      continue;
    }

    // Ordered List (1. 2.)
    const numberMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numberMatch) {
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(numberMatch[2]);
      continue;
    }

    // Empty line
    if (trimmed === '') {
      flushList();
      continue;
    }

    // Regular paragraph
    flushList();
    elements.push(
      <p key={i} className="text-[#F8FAFC] text-[14.5px] leading-relaxed my-1.5">
        {formatInline(line)}
      </p>
    );
  }

  flushList();

  return <>{elements}</>;
};

// Inline parser for bold, italic, inline code, links, and citation markers
function formatInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Tokenize regex: citation [n], inline code `...`, bold **...**, italic *...*
  const tokenRegex = /(\[\d{1,2}\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.substring(lastIdx, match.index));
    }
    const token = match[0];
    if (/^\[\d{1,2}\]$/.test(token)) {
      const n = Number(token.slice(1, -1));
      const src = citationSources[n - 1];
      parts.push(
        src ? (
          <a
            key={match.index}
            className="cite-chip"
            href={src.url}
            target="_blank"
            rel="noreferrer"
            title={src.title}
          >
            {n}
          </a>
        ) : (
          <span key={match.index} className="cite-chip">
            {n}
          </span>
        )
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={match.index} className="px-1.5 py-0.5 rounded bg-[#1A2029]/80 border border-[#2563EB]/30 text-[#93C5FD] font-mono text-[13px]">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic text-[#94A3B8]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.substring(lastIdx));
  }

  return parts;
}
