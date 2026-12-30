import { BotIcon, SparklesIcon, Volume2Icon } from "lucide-react";

function AiVoiceStudioTile({
  title,
  statusText,
  accentActive,
  compact = false,
  className = "",
}) {
  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-300/15 bg-[linear-gradient(135deg,rgba(16,185,129,0.12),rgba(15,23,42,0.92),rgba(56,189,248,0.1))] px-4 py-3 text-white ${className}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`relative flex size-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/10 ${
              accentActive ? "shadow-[0_0_24px_rgba(16,185,129,0.28)]" : ""
            }`}
          >
            {accentActive ? (
              <span className="absolute inset-0 animate-ping rounded-2xl border border-emerald-300/35" />
            ) : null}
            <BotIcon className="size-5 text-emerald-200" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{title}</p>
            <p className="truncate text-xs text-slate-300/80">
              {accentActive ? "Streaming live response & voice ready" : statusText}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex h-4 items-end gap-1" aria-hidden="true">
            {[8, 14, 10, 16, 11, 13].map((height, idx) => (
              <span
                key={idx}
                className={`w-1 rounded-full transition-all duration-300 ${
                  accentActive ? "animate-pulse bg-emerald-400" : "bg-cyan-300/35"
                }`}
                style={{
                  height: accentActive ? `${height}px` : "5px",
                  animationDelay: `${idx * 90}ms`,
                }}
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/25 px-2.5 py-1 text-xs font-medium text-emerald-300">
            <span
              className={`inline-block size-1.5 rounded-full ${
                accentActive ? "animate-pulse bg-emerald-400" : "bg-emerald-400/75"
              }`}
            />
            {accentActive ? "Live" : "Ready"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-white/10 bg-slate-950 text-white ${className}`}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-slate-400">{statusText}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-300">
          <span
            className={`inline-block size-2 rounded-full ${
              accentActive ? "animate-pulse bg-emerald-400" : "bg-emerald-400/75"
            }`}
          />
          {accentActive ? "Active" : "Ready"}
        </div>
      </div>

      <div className="relative flex min-h-[210px] flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.22),transparent_48%),radial-gradient(circle_at_bottom,rgba(56,189,248,0.18),transparent_50%),linear-gradient(135deg,#040914,#0b1322,#0f172a)] px-6 py-6 text-center">
        <div
          className={`relative flex size-20 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-400/10 transition-transform duration-300 ${
            accentActive ? "scale-105 shadow-[0_0_45px_rgba(16,185,129,0.3)]" : ""
          }`}
        >
          {accentActive ? (
            <span className="absolute inset-0 animate-ping rounded-full border border-emerald-300/35" />
          ) : null}
          <BotIcon className="size-10 text-emerald-200" />
        </div>

        <div>
          <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-white">
            {accentActive ? (
              <Volume2Icon className="size-4 text-emerald-300" />
            ) : (
              <SparklesIcon className="size-4 text-emerald-300" />
            )}
            {accentActive ? "AI Coach Responding Live" : "AI Voice & Transcript Studio"}
          </p>
          <p className="mt-1.5 max-w-[300px] text-xs leading-5 text-slate-400">
            Real-time streaming answers with browser voice playback and interactive follow-up chat.
          </p>
        </div>

        <div className="flex h-5 items-end gap-1.5" aria-hidden="true">
          {[10, 18, 14, 20, 12, 16, 10].map((height, idx) => (
            <span
              key={idx}
              className={`w-1 rounded-full transition-all duration-300 ${
                accentActive ? "animate-pulse bg-emerald-400" : "bg-cyan-300/35"
              }`}
              style={{
                height: accentActive ? `${height}px` : "6px",
                animationDelay: `${idx * 90}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default AiVoiceStudioTile;
