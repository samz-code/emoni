import { useEffect, useRef, useState } from "react";
import { Feather } from "lucide-react";

const SHOW_AFTER = 400; // px scrolled before the button can appear
const IDLE_DELAY = 700; // ms without scrolling before it reappears
const RADIUS = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const BackToTop = () => {
  const [pastThreshold, setPastThreshold] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const idleTimer = useRef<number | null>(null);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const update = () => {
      frame.current = null;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setPastThreshold(y > SHOW_AFTER);
      setProgress(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0);
    };

    const onScroll = () => {
      // Hide while the page is moving, show again once scrolling stops.
      setScrolling(true);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setScrolling(false), IDLE_DELAY);

      if (frame.current === null) frame.current = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
    };
  }, []);

  const scrollTop = () => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const visible = pastThreshold && !scrolling;

  return (
    <button
      type="button"
      onClick={scrollTop}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 flex items-center rounded-full border border-cream/15 bg-forest text-cream shadow-lg transition-all duration-300 ease-out hover:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:bottom-6 sm:left-6 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      {/* Progress ring + icon (smaller on phones) */}
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center sm:h-14 sm:w-14">
        <svg
          className="absolute inset-0 h-full w-full -rotate-90"
          viewBox="0 0 56 56"
          aria-hidden="true"
        >
          <circle
            cx="28"
            cy="28"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="2.5"
          />
          <circle
            cx="28"
            cy="28"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            className="text-ember transition-[stroke-dashoffset] duration-150 ease-linear"
          />
        </svg>
        <Feather
          aria-hidden="true"
          className="relative h-[17px] w-[17px] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:-rotate-12 sm:h-[18px] sm:w-[18px]"
        />
      </span>

      {/* Label: opens to its full natural width (never clipped); hidden on small screens */}
      <span className="hidden grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-300 ease-out group-hover:grid-cols-[1fr] group-hover:opacity-100 group-focus-visible:grid-cols-[1fr] group-focus-visible:opacity-100 sm:grid">
        <span className="min-w-0 overflow-hidden whitespace-nowrap pr-5 font-body text-[11px] font-semibold uppercase leading-none tracking-[0.2em]">
          Back to top
        </span>
      </span>
    </button>
  );
};

export default BackToTop;