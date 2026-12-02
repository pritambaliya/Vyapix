import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const INLINE_TOKEN_RE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

const renderInline = (text, keyPrefix) => {
  const parts = String(text || '').split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={key}
          className="rounded border border-orange-200/70 bg-orange-50 px-1 py-0.5 font-mono text-[11px] text-orange-800 dark:border-[#383838] dark:bg-[#181818] dark:text-orange-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={key} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
};

const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100 dark:border-[#383838] dark:bg-[#121212]">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const renderBlocks = (markdownText) => {
  const lines = String(markdownText || '').replace(/\r\n/g, '\n').split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      elements.push(
        <CodeBlock key={`code-${i}`} language={lang} code={codeLines.join('\n')} />
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const cls =
        level === 1
          ? 'mt-2 mb-1 text-sm font-bold text-slate-950 dark:text-white'
          : level === 2
            ? 'mt-2 mb-1 text-[13px] font-bold text-slate-900 dark:text-white'
            : 'mt-1.5 mb-0.5 text-xs font-bold text-slate-900 dark:text-slate-100';
      elements.push(
        <p key={`h-${i}`} className={cls}>
          {renderInline(headingText, `h-${i}`)}
        </p>
      );
      i += 1;
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trim())) {
      const listItems = [];
      const startIdx = i;
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol
          key={`ol-${startIdx}`}
          className="my-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed"
        >
          {listItems.map((itemText, idx) => (
            <li key={`oli-${startIdx}-${idx}`}>
              {renderInline(itemText, `oli-${startIdx}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(line.trim())) {
      const listItems = [];
      const startIdx = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul
          key={`ul-${startIdx}`}
          className="my-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed"
        >
          {listItems.map((itemText, idx) => (
            <li key={`uli-${startIdx}-${idx}`}>
              {renderInline(itemText, `uli-${startIdx}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph (gather contiguous non-special lines)
    const paraLines = [];
    const startIdx = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    elements.push(
      <p key={`p-${startIdx}`} className="my-1 text-xs leading-relaxed">
        {renderInline(paraLines.join(' '), `p-${startIdx}`)}
      </p>
    );
  }

  return elements;
};

export const MarkdownMessage = ({ content }) => {
  return (
    <div className="break-words text-slate-800 dark:text-[#F5F5F5]">
      {renderBlocks(content)}
    </div>
  );
};

export default MarkdownMessage;
