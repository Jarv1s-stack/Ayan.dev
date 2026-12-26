import type { SVGProps } from "react";

type IconName = "grid" | "calls" | "shield" | "plus" | "search" | "arrow" | "play" | "pause" | "mic" | "close" | "upload" | "check" | "alert" | "clock" | "headphones" | "chevron" | "lock" | "trash" | "download" | "refresh";

const paths: Record<IconName, React.ReactNode> = {
  grid: <><rect x="3" y="3" width="8" height="8" rx="1.6"/><rect x="13" y="3" width="8" height="5" rx="1.6"/><rect x="13" y="10" width="8" height="11" rx="1.6"/><rect x="3" y="13" width="8" height="8" rx="1.6"/></>,
  calls: <><path d="M7.4 3.5 9 7.2 7 9.1c1.1 2.2 2.8 3.9 5 5l1.9-2 3.7 1.6-.5 4.4a1.5 1.5 0 0 1-1.6 1.3C9 19 5 15 4.6 8.5A1.5 1.5 0 0 1 6 6.9z"/><path d="M14.5 5.5c2 .5 3.5 2 4 4M15 2c3.6.7 6.2 3.3 7 7"/></>,
  shield: <><path d="M12 3 20 6v5c0 5.2-3.3 8.8-8 10-4.7-1.2-8-4.8-8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  play: <><path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/></>,
  pause: <><path d="M8 5h3v14H8zM15 5h3v14h-3z" fill="currentColor" stroke="none"/></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></>,
  check: <><path d="m5 12 4.2 4.2L19 6.5"/></>,
  alert: <><path d="M12 3 2.8 19h18.4z"/><path d="M12 9v4m0 3h.01"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></>,
  headphones: <><path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/></>,
  chevron: <><path d="m6 9 6 6 6-6"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></>,
  trash: <><path d="M4 7h16m-10 0V4h4v3m4 0-1 13H7L6 7m3 3v7m6-7v7"/></>,
  download: <><path d="M12 4v12m-5-5 5 5 5-5"/><path d="M5 19h14"/></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14-5L4 8"/><path d="M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2"/><path d="M20 20v-4h-4"/></>,
};

export function Icon({ name, size = 20, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>{paths[name]}</svg>;
}
