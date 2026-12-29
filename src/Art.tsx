import type { ReactNode } from "react";
import { MEDIA } from "./media.ts";
import type { App } from "./setup.ts";

/** Wallpaper colours for each app's drawing: pale, middle, deep. */
const COLOURS: Record<string, [string, string, string]> = {
  windhawk: ["#f4b8a0", "#e07a5f", "#8c3f34"],
  explorerpatcher: ["#9fd0ea", "#4b9cc9", "#1f5f8b"],
  startallback: ["#a8dcc8", "#4fa88b", "#1f6657"],
  start11: ["#f3d08a", "#dc9a3c", "#8d5518"],
  translucenttb: ["#c3c5f0", "#7f83cf", "#43468f"],
  "seelen-ui": ["#f1b3c8", "#d06a90", "#7f2f52"],
  rainmeter: ["#a5c4de", "#5a86ad", "#294d70"],
  "wallpaper-engine": ["#f6c1a1", "#d9657a", "#5a2a5e"],
  lively: ["#a4e0e6", "#36a3b5", "#125a70"],
  raycast: ["#f2aca4", "#d9584e", "#7d231f"],
};
const PLAIN: [string, string, string] = ["#cbd5dd", "#8397a6", "#445664"];

// Set in styles.css, where they change with the theme.
const WINDOW = "var(--art-window)";
const SOFT = "var(--art-soft)";
const DETAIL = "var(--art-detail)";
const TASKBAR = "var(--art-taskbar)";
const WHITE = "#ffffff";

const box = (x: number, y: number, width: number, height: number, fill: string, rx = 4, opacity = 1) => (
  <rect key={`${x},${y},${width}`} x={x} y={y} width={width} height={height} rx={rx} fill={fill} opacity={opacity} />
);
const dots = (x: number, y: number, count: number, fill = DETAIL, size = 9, gap = 15) =>
  Array.from({ length: count }, (_, i) => box(x + i * gap, y, size, size, fill, 2));
const taskbar = box(0, 162, 320, 18, TASKBAR, 0);

/** What each app changes, drawn on a 320 by 180 desktop. */
const DRAWINGS: Record<string, (pale: string, mid: string, deep: string) => ReactNode> = {
  windhawk: () => [
    box(8, 158, 62, 17, WINDOW, 8), dots(17, 162, 3), box(100, 158, 120, 17, WINDOW, 8), dots(112, 162, 7),
    box(256, 158, 56, 17, WINDOW, 8), box(266, 163, 36, 6, DETAIL, 3),
  ],
  explorerpatcher: (_, mid, deep) => [
    taskbar, dots(7, 166, 6), box(6, 62, 132, 96, WINDOW, 2),
    [0, 1, 2, 3, 4, 5].map((i) => box(48 + (i % 3) * 28, 74 + Math.floor(i / 3) * 28, 24, 24, i % 2 ? mid : deep, 1)),
    [0, 1, 2, 3].map((i) => box(14, 74 + i * 14, 24, 6, SOFT, 2)),
  ],
  startallback: (pale, mid) => [
    taskbar, dots(28, 166, 5), <circle key="start" cx="14" cy="171" r="8" fill={mid} />, box(6, 48, 150, 108, WINDOW, 7),
    [0, 1, 2, 3, 4].flatMap((i) => [box(15, 58 + i * 17, 11, 11, i % 2 ? mid : pale, 2), box(32, 61 + i * 17, 48, 5, SOFT, 2)]),
    box(96, 48, 60, 108, SOFT, 7, 0.6), [0, 1, 2, 3].map((i) => box(105, 62 + i * 15, 38, 5, DETAIL, 2)),
  ],
  start11: (pale, mid) => [
    taskbar, dots(118, 166, 6), box(84, 52, 152, 102, WINDOW, 10), box(96, 61, 128, 10, SOFT, 5),
    Array.from({ length: 12 }, (_, i) => box(99 + (i % 4) * 32, 79 + Math.floor(i / 4) * 23, 17, 17, i % 3 ? mid : pale)),
  ],
  translucenttb: () => [box(0, 160, 320, 20, WHITE, 0, 0.22), dots(104, 166, 8, WHITE)],
  "seelen-ui": (_, mid, deep) => [
    box(26, 50, 268, 13, deep, 6), box(34, 54, 30, 5, WHITE, 2, 0.8), box(244, 54, 42, 5, WHITE, 2, 0.8),
    box(26, 69, 126, 70, WINDOW, 6), box(158, 69, 136, 32, WINDOW, 6, 0.85), box(158, 107, 136, 32, WINDOW, 6, 0.7),
    box(88, 148, 144, 25, WINDOW, 11), dots(99, 153, 6, mid, 15, 22),
  ],
  rainmeter: () => [
    <text key="clock" x="24" y="82" fontSize="52" fontWeight="300" fontFamily="Segoe UI, sans-serif" fill={WHITE}>10:24</text>,
    box(26, 96, 118, 3, WHITE, 1, 0.7), box(206, 96, 92, 3, WHITE, 1, 0.7),
    [22, 36, 28, 48, 40, 58, 34, 46].map((height, i) => box(206 + i * 12, 88 - height, 7, height, WHITE, 2, 0.85)),
  ],
  "wallpaper-engine": (_, mid, deep) => [
    <circle key="sun" cx="226" cy="64" r="30" fill="#ffe3bd" />,
    <path key="hills" d="M0 118 L64 62 L112 104 L168 50 L236 116 L276 88 L320 122 V180 H0 Z" fill={mid} />,
    <path key="front" d="M0 150 Q80 112 160 146 T320 138 V180 H0 Z" fill={deep} />,
    taskbar, dots(118, 166, 6),
  ],
  lively: (_, mid, deep) => [
    <path key="far" d="M0 84 Q40 62 80 84 T160 84 T240 84 T320 84 V180 H0 Z" fill={WHITE} opacity="0.28" />,
    <path key="near" d="M0 110 Q40 90 80 110 T160 110 T240 110 T320 110 V180 H0 Z" fill={mid} />,
    <path key="front" d="M0 138 Q40 120 80 138 T160 138 T240 138 T320 138 V180 H0 Z" fill={deep} />,
    <circle key="play" cx="160" cy="62" r="22" fill={WHITE} />,
    <path key="arrow" d="M154 51 L172 62 L154 73 Z" fill={deep} />,
  ],
  powertoys: (_, mid) => [
    box(14, 16, 142, 138, WINDOW, 6), box(164, 16, 142, 65, WINDOW, 6), box(164, 89, 67, 65, WINDOW, 6), box(239, 89, 67, 65, mid, 6),
    box(26, 30, 74, 7, SOFT, 3), box(26, 45, 108, 5, SOFT, 2), box(26, 57, 96, 5, SOFT, 2), box(176, 30, 58, 7, SOFT, 3),
  ],
  raycast: (_, mid, deep) => [
    box(52, 36, 216, 112, WINDOW, 11), box(66, 49, 84, 8, DETAIL), box(52, 67, 216, 1, SOFT, 0), box(60, 75, 200, 20, SOFT, 5, 0.75),
    [0, 1, 2].flatMap((i) => [box(67, 79 + i * 22, 12, 12, i ? mid : deep, 3), box(87, 82 + i * 22, 78 - i * 14, 6, DETAIL, 3)]),
  ],
};
/** These drawings are the wallpaper, so they don't get the usual hills. */
const OWN_WALLPAPER = new Set(["wallpaper-engine", "lively"]);
/** Drawings that sit high, moved down so wide windows don't crop them. */
const LOWERED = new Set(["rainmeter", "raycast"]);

const line = (d: string) => (
  <path key={d} d={d} fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
);

/** Our own symbols for apps whose icon can't be used, on a 64 by 64 grid. They show what the app does, not its logo. */
const SYMBOLS: Record<string, (pale: string, mid: string, deep: string) => ReactNode> = {
  explorerpatcher: (pale) => [
    <path key="back" d="M12 20 Q12 15 17 15 H26 L32 21 H47 Q52 21 52 26 V40 H12 Z" fill={pale} />, box(12, 27, 40, 22, WHITE, 5),
  ],
  startallback: (pale) => [
    line("M20 21 H39 A9.5 9.5 0 0 1 39 40 H27"), line("M28 12 L19 21 L28 30"), box(12, 48, 40, 6, pale, 3),
  ],
  start11: (pale, _, deep) => [
    box(14, 10, 36, 33, WHITE, 6), [17, 28].flatMap((y) => [19, 28, 37].map((x) => box(x, y, 8, 8, deep, 2))), box(10, 48, 44, 7, pale, 3.5),
  ],
  "seelen-ui": (pale) => [
    box(12, 12, 40, 6, pale, 3), box(12, 22, 23, 20, WHITE), box(39, 22, 13, 20, WHITE), box(19, 46, 26, 7, pale, 3.5),
  ],
  rainmeter: (pale) => [
    line("M14 42 A18 18 0 1 1 50 42"), <path key="needle" d="M32 40 L40 29" stroke={pale} strokeWidth="5" strokeLinecap="round" />,
    <circle key="hub" cx="32" cy="40" r="4.5" fill={pale} />, box(20, 50, 24, 5, pale, 2.5),
  ],
  "wallpaper-engine": (_, mid, deep) => [
    box(11, 14, 42, 36, WHITE, 6), <path key="hills" d="M16 45 L26 30 L34 40 L39 34 L48 45 Z" fill={deep} />,
    <circle key="sun" cx="42" cy="24" r="4" fill={mid} />,
  ],
  powertoys: (pale) => [[19, 39], [32, 23], [45, 42]].flatMap(([x, y]) => [
    box(x - 2, 12, 4, 40, pale, 2), <circle key={`knob${x}`} cx={x} cy={y} r="6.5" fill={WHITE} />,
  ]),
  raycast: (pale) => [
    line("M37 37 L49 49"), <circle key="lens" cx="28" cy="28" r="12.5" fill={pale} stroke={WHITE} strokeWidth="6" />,
  ],
};

/** The app's own icon, our symbol where the icon can't be used, or a letter if there is neither. */
export function AppIcon({ app }: { app: App }) {
  const icon = MEDIA[app.id]?.icon;
  if (icon) return <img className="icon" src={icon} alt="" />;
  const [pale, mid, deep] = COLOURS[app.id] ?? PLAIN;
  const symbol = SYMBOLS[app.id]?.(pale, mid, deep);
  if (symbol) return <svg className="icon" viewBox="0 0 64 64" style={{ background: deep }} aria-hidden="true">{symbol}</svg>;
  return <span className="icon" style={{ background: deep }} aria-hidden="true">{app.name.replace("Microsoft ", "")[0]}</span>;
}

/** An official screenshot, or a drawing of what the app changes. */
export function Picture({ app }: { app: App }) {
  const shot = MEDIA[app.id]?.screenshot;
  const [pale, , deep] = COLOURS[app.id] ?? PLAIN;
  return (
    <figure>
      {shot ? (
        <div className="hero shot" style={{ background: `light-dark(${pale}, ${deep})` }}><img src={shot.src} alt={shot.alt} /></div>
      ) : (
        <Art id={app.id} />
      )}
      <figcaption>{shot ? `Official screenshot: ${shot.credit}` : `Illustration of what ${app.name} does, not a screenshot`}</figcaption>
    </figure>
  );
}

/** An app without a drawing gets a plain desktop. */
function Art({ id }: { id: string }) {
  const [pale, mid, deep] = COLOURS[id] ?? PLAIN;
  return (
    <svg className="hero" viewBox="0 0 320 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="320" height="180" style={{ fill: `light-dark(${pale}, ${deep})` }} />
      {!OWN_WALLPAPER.has(id) && (
        <>
          <path d="M0 132 Q70 78 150 116 T320 92 V180 H0 Z" fill={mid} />
          <path d="M0 158 Q100 112 200 144 T320 134 V180 H0 Z" style={{ fill: `light-dark(${deep}, #17151c)` }} opacity="0.7" />
        </>
      )}
      <g transform={LOWERED.has(id) ? "translate(0 18)" : undefined}>
        {DRAWINGS[id]?.(pale, mid, deep) ?? [taskbar, dots(118, 166, 6)]}
      </g>
    </svg>
  );
}
