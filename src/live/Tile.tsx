import type { ReactNode, Ref } from "react";
import { Link, useLocation } from "react-router-dom";

interface Props {
  id: string;
  name: string;
  what: string; // what is running in this tile, in plain words
  status: "live" | "connecting" | "paused" | "recorded" | "idle" | "offline";
  statusText?: string;
  metric?: { value: string; label: string };
  demo?: string;
  className?: string;
  rootRef?: Ref<HTMLElement>;
  children: ReactNode;
}

const STATUS: Record<Props["status"], string> = {
  live: "live",
  connecting: "connecting",
  paused: "paused off screen",
  recorded: "click to run",
  idle: "interactive",
  offline: "offline",
};

/**
 * An instrument screen: a dark panel with a title bar (project, what's running,
 * live state) and a footer (one measured number, the case study, the full site).
 */
export default function Tile({
  id,
  name,
  what,
  status,
  statusText,
  metric,
  demo,
  className = "",
  rootRef,
  children,
}: Props) {
  // on the project's own case study, "How it works" would link to itself
  const onCase = useLocation().pathname === `/work/${id}`;
  const Name = onCase ? "h2" : "h3"; // straight under the page title there
  return (
    <article
      ref={rootRef}
      className={`group relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-screen text-screen-text ring-1 ring-line ${className}`}
      aria-label={`${name}: ${what}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-screen-line px-4 py-2.5">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <Name className="font-display text-[17px] font-bold tracking-tight">
            {name}
          </Name>
          <p className="truncate text-[13px] text-screen-dim">{what}</p>
        </div>
        <p className="flex shrink-0 items-center gap-2 text-[12px] text-screen-dim">
          {status === "live" ? (
            <span className="live-dot" aria-hidden />
          ) : (
            <span
              className={`inline-block h-2 w-2 rounded-full ${status === "offline" ? "bg-down" : "bg-screen-dim/60"}`}
              aria-hidden
            />
          )}
          {statusText ?? STATUS[status]}
        </p>
      </header>
      <div className="relative min-h-0 flex-1">{children}</div>
      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-screen-line px-4 py-2.5 text-[13px]">
        {metric ? (
          <p className="text-screen-dim">
            <span className="tnum mr-1.5 font-semibold text-screen-text">
              {metric.value}
            </span>
            {metric.label}
          </p>
        ) : (
          <span />
        )}
        <p className="flex items-center gap-4">
          {!onCase && (
            <Link
              to={`/work/${id}`}
              className="text-screen-dim underline-offset-4 transition-colors hover:text-screen-text hover:underline"
            >
              How it works
            </Link>
          )}
          {demo && (
            <a
              href={demo}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-screen-text underline-offset-4 hover:underline"
            >
              Full site ↗
            </a>
          )}
        </p>
      </footer>
    </article>
  );
}
