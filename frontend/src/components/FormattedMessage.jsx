import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

const renderInline = (text) => {
  const normalized = text
    .replace(/\\rightarrow|\\to\b/g, "→")
    .replace(/\\leftarrow\b/g, "←")
    .replace(/\\le\b/g, "≤")
    .replace(/\\ge\b/g, "≥")
    .replace(/\\times\b/g, "×")
    .replace(/\\log\b/g, "log")
    .replace(/\$([^$\n]{1,60})\$/g, "`$1`");
  const parts = normalized.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={index} className="italic text-cyan-100">
          {part.slice(1, -1)}
        </em>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded-md border border-white/10 bg-black/35 px-1.5 py-0.5 font-mono text-[0.85em] text-cyan-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return part;
  });
};

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="my-3 max-w-full overflow-hidden rounded-2xl border border-white/10 bg-[#080c14]">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-slate-300">
        <span className="font-mono uppercase tracking-wider text-cyan-200/80">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
        >
          {copied ? <CheckIcon className="size-3.5 text-emerald-300" /> : <CopyIcon className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="max-w-full overflow-x-auto p-3.5 font-mono text-xs leading-6 text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const KNOWN_SECTION_HEADING =
  /^(Match Score|Section Scores|Strong Matches|Gaps|Risk Flags|Rewrite Suggestions|Verdict|Communication|Basic Knowledge|Improvements|Next Question|Direct Answer|Explanation|Next Step|Interview Question):?$/i;

const isTableDivider = (line = "") =>
  /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?)?\s*\|?\s*$/.test(line);

const isTableRow = (line = "") => {
  const trimmed = line.trim();
  return trimmed.includes("|") && trimmed.replace(/[^|]/g, "").length >= 2;
};

const parseTableCells = (line = "") =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

function TextBlock({ content }) {
  const lines = content.split(/\r?\n/);
  const elements = [];

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index];
    const trimmed = rawLine.trimEnd().trim();

    if (!trimmed) {
      elements.push(<div key={index} className="h-1.5" />);
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(<hr key={index} className="my-2.5 border-white/10" />);
      continue;
    }

    if (
      isTableRow(trimmed) &&
      index + 1 < lines.length &&
      isTableDivider(lines[index + 1])
    ) {
      const headers = parseTableCells(trimmed);
      const rows = [];
      let rowIndex = index + 2;

      while (rowIndex < lines.length && isTableRow(lines[rowIndex])) {
        if (!isTableDivider(lines[rowIndex])) {
          rows.push(parseTableCells(lines[rowIndex]));
        }
        rowIndex += 1;
      }

      elements.push(
        <div
          key={`table-${index}`}
          className="my-2.5 max-w-full overflow-x-auto rounded-xl border border-white/10 bg-black/25"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04]">
                {headers.map((header, cellIdx) => (
                  <th key={cellIdx} className="px-3 py-2 font-semibold text-cyan-200">
                    {renderInline(header)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((cells, rIdx) => (
                <tr key={rIdx} className="border-b border-white/5 last:border-b-0">
                  {cells.map((cell, cellIdx) => (
                    <td key={cellIdx} className="px-3 py-2 text-slate-200">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

      index = rowIndex - 1;
      continue;
    }

    const blockquoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (blockquoteMatch) {
      elements.push(
        <div
          key={index}
          className="border-l-2 border-emerald-400/50 pl-3 text-cyan-100/85 leading-7"
        >
          {renderInline(blockquoteMatch[1])}
        </div>
      );
      continue;
    }

    const markdownHeading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (markdownHeading) {
      elements.push(
        <h4 key={index} className="pt-2 text-sm font-bold tracking-wide text-cyan-200">
          {renderInline(markdownHeading[2])}
        </h4>
      );
      continue;
    }

    if (KNOWN_SECTION_HEADING.test(trimmed)) {
      elements.push(
        <h4 key={index} className="pt-2 text-sm font-bold tracking-wide text-emerald-300">
          {trimmed.replace(/:$/, "")}
        </h4>
      );
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      elements.push(
        <div key={index} className="flex items-start gap-2.5 pl-1">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-cyan-300/80" />
          <span className="leading-7">{renderInline(bulletMatch[1])}</span>
        </div>
      );
      continue;
    }

    const numberedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
    if (numberedMatch) {
      elements.push(
        <div key={index} className="flex items-start gap-2.5 pl-1">
          <span className="shrink-0 font-semibold text-emerald-300">{numberedMatch[1]}</span>
          <span className="leading-7">{renderInline(numberedMatch[2])}</span>
        </div>
      );
      continue;
    }

    elements.push(
      <p key={index} className="leading-7">
        {renderInline(trimmed)}
      </p>
    );
  }

  return <div className="space-y-1.5">{elements}</div>;
}

export default function FormattedMessage({ content = "" }) {
  if (!content) return null;

  const segments = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: "code", language: match[1], value: match[2].replace(/\n$/, "") });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({ type: "text", value: content.slice(lastIndex) });
  }

  return (
    <div className="min-w-0 max-w-full space-y-2 break-words">
      {segments.map((segment, index) =>
        segment.type === "code" ? (
          <CodeBlock key={index} language={segment.language} code={segment.value} />
        ) : (
          <TextBlock key={index} content={segment.value} />
        )
      )}
    </div>
  );
}
