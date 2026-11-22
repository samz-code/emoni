import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

const WHATSAPP_HREF = "https://wa.me/254727492545";
const IDLE_DELAY = 700; // ms without scrolling before the badge returns
const RING_TEXT = "CHAT ON WHATSAPP • CHAT ON WHATSAPP • ";
const RING_RADIUS = 38;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

// WhatsApp logo mark
const WhatsAppSVG = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6 md:h-7 md:w-7" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.5 21.5l4.487-1.374A9.953 9.953 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2Zm-1.32 5.876c-.19-.445-.388-.454-.567-.462l-.483-.008c-.168 0-.44.063-.67.314-.232.252-.885.865-.885 2.11 0 1.244.906 2.447 1.032 2.616.127.168 1.752 2.79 4.32 3.8.6.232 1.07.37 1.434.474.603.172 1.152.148 1.586.09.484-.065 1.49-.61 1.7-1.198.21-.588.21-1.092.147-1.198-.063-.105-.232-.168-.484-.294-.252-.126-1.49-.735-1.722-.819-.232-.084-.4-.126-.568.126-.168.252-.65.819-.798.987-.147.168-.294.189-.546.063-.252-.126-1.065-.392-2.028-1.25-.749-.668-1.255-1.493-1.402-1.745-.147-.252-.016-.388.11-.513.115-.112.253-.295.378-.441.126-.147.168-.252.252-.42.084-.168.042-.315-.02-.44-.063-.127-.555-1.365-.768-1.87Z"
      fill="#fff"
    />
  </svg>
);

const FloatingWidgets = () => {
  const [scrolling, setScrolling] = useState(false);
  const idleTimer = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      // Hide while the page is moving, bring it back once scrolling stops.
      setScrolling(true);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setScrolling(false), IDLE_DELAY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, x: 80, rotate: -20 }}
      animate={
        scrolling
          ? { opacity: 0, x: 80, rotate: 20 }
          : { opacity: 1, x: 0, rotate: 0 }
      }
      transition={
        reduceMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 220, damping: 20 }
      }
      style={{ pointerEvents: scrolling ? "none" : "auto" }}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[100] md:bottom-8 md:right-7"
    >
      <a
        href={WHATSAPP_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        tabIndex={scrolling ? -1 : 0}
        className="group relative flex h-[76px] w-[76px] items-center justify-center rounded-full bg-forest shadow-xl transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember md:h-[92px] md:w-[92px]"
      >
        {/* Rotating text ring (pauses on hover) */}
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 h-full w-full animate-spin text-cream [animation-duration:16s] group-hover:[animation-play-state:paused] motion-reduce:animate-none"
          aria-hidden="true"
        >
          <defs>
            <path
              id="whatsapp-ring"
              d={`M 50 50 m -${RING_RADIUS} 0 a ${RING_RADIUS} ${RING_RADIUS} 0 1 1 ${RING_RADIUS * 2} 0 a ${RING_RADIUS} ${RING_RADIUS} 0 1 1 -${RING_RADIUS * 2} 0`}
            />
          </defs>
          <text
            fill="currentColor"
            fontSize="9.5"
            fontWeight="700"
            letterSpacing="1"
            className="font-body"
          >
            <textPath
              href="#whatsapp-ring"
              textLength={RING_LENGTH - 2}
              lengthAdjust="spacing"
            >
              {RING_TEXT}
            </textPath>
          </text>
        </svg>

        {/* Centre button */}
        <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110 md:h-14 md:w-14">
          <WhatsAppSVG />
        </span>
      </a>
    </motion.div>
  );
};

export default FloatingWidgets;