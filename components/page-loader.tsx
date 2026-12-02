import { cn } from "@/lib/utils";

/**
 * Full-page loading state (Suspense fallback): a confused kos hunter with a map looks left and
 * right, question marks pop up, then a kos appears and they cheer. Loops until the page streams in.
 *
 * Pure CSS (`.page-loader` in globals.css), no JS: React does not hydrate a pending Suspense
 * fallback, so a GSAP/useEffect animation here would never start. Reduced motion: a still drawing.
 */
export function PageLoader({
  label = "Lagi nyariin kos buat kamu…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "page-loader flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16",
        className,
      )}
    >
      <svg viewBox="0 0 200 130" className="h-auto w-56 overflow-visible" aria-hidden>
        {/* ground */}
        <path
          d="M10 118 H190"
          className="stroke-border-strong"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="2 7"
        />

        {/* the kos that appears once found */}
        <g data-l="house">
          <path d="M126 82 L150 62 L174 82 Z" className="fill-primary" />
          <rect
            x="130"
            y="82"
            width="40"
            height="36"
            rx="2"
            className="fill-card stroke-sogan"
            strokeWidth="2"
          />
          <rect x="145" y="98" width="10" height="20" rx="1.5" className="fill-sogan" />
          <rect
            x="135"
            y="88"
            width="8"
            height="8"
            rx="1"
            className="fill-brand-subtle stroke-sogan"
            strokeWidth="1.5"
          />
          <rect
            x="157"
            y="88"
            width="8"
            height="8"
            rx="1"
            className="fill-brand-subtle stroke-sogan"
            strokeWidth="1.5"
          />
        </g>
        <text
          data-l="bang"
          x="150"
          y="52"
          textAnchor="middle"
          className="fill-primary font-serif"
          fontSize="22"
        >
          !
        </text>

        {/* question marks, left and right of the head */}
        <text
          data-l="q1"
          x="44"
          y="30"
          textAnchor="middle"
          className="fill-sogan font-serif"
          fontSize="20"
        >
          ?
        </text>
        <text
          data-l="q2"
          x="100"
          y="26"
          textAnchor="middle"
          className="fill-sogan font-serif"
          fontSize="20"
        >
          ?
        </text>

        {/* the kos hunter */}
        <g data-l="hunter">
          <g data-l="body">
            {/* legs */}
            <rect x="62" y="94" width="7" height="24" rx="3" className="fill-ink" />
            <rect x="74" y="94" width="7" height="24" rx="3" className="fill-ink" />
            {/* backpack, then jacket */}
            <rect x="52" y="60" width="14" height="28" rx="4" className="fill-sogan" />
            <rect x="58" y="56" width="28" height="42" rx="8" className="fill-primary" />
            {/* head with hair */}
            <circle cx="72" cy="42" r="14" fill="#f1c9a5" />
            <path d="M58 40 a14 14 0 0 1 28 0 q-6 -5 -14 -4 q-8 -1 -14 4 Z" className="fill-ink" />
            <g data-l="eyes">
              <circle cx="67" cy="44" r="1.8" className="fill-ink" />
              <circle cx="77" cy="44" r="1.8" className="fill-ink" />
            </g>
            <ellipse data-l="mouth-o" cx="72" cy="50.5" rx="1.8" ry="2.2" className="fill-ink" />
            <path
              data-l="mouth-smile"
              d="M67.5 49 q4.5 4.5 9 0"
              fill="none"
              className="stroke-ink"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* the map, held in front */}
            <g data-l="map">
              <path
                d="M56 66 L65 69 L74 66 L83 69 L92 66 V84 L83 87 L74 84 L65 87 L56 84 Z"
                className="fill-sogan-subtle stroke-sogan"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M65 69 V87 M74 66 V84 M83 69 V87" className="stroke-sogan" strokeWidth="1" />
              <circle cx="79" cy="75" r="2" className="fill-primary" />
            </g>
          </g>
        </g>
      </svg>
      <p className="text-ink-soft text-sm">{label}</p>
    </div>
  );
}
