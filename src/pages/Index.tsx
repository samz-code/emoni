import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Lightbulb, Layers, Monitor, Palette, CreditCard, Workflow, Plug, Wrench,
  Building2, Landmark, Stethoscope, GraduationCap, ShoppingBag, Plane,
  ArrowRight, CheckCircle2, Banknote, Signal, Cog, Heart, Store, Sprout, User, Code2, Loader2,
} from "lucide-react";
import TrustedBy from "@/components/TrustedBy";
import ProjectCard from "@/components/ProjectCard";
import OptimizedImage from "@/components/OptimizedImage";
import { fetchPublicRows } from "@/lib/publicRest";
import { useOffers } from "@/lib/servicePricing";
import {
  toStringArray,
  useHomeCarousel,
  useHomeHero,
  useHomeInsights,
  useHomePairs,
  useHomePartners,
  useHomeProcess,
  useHomeReasons,
  useHomeSectors,
  useHomeServices,
  useHomeSettings,
  type HeroPair,
} from "@/lib/homeContent";

// Only downloaded when there is at least one offer to show
const OfferCarousel = lazy(() => import("@/components/OfferCarousel"));

/* ─── Caching ───────────────────────────────────────────────────
   Two layers:
   1. React Query keeps results in memory (5 min fresh, 30 min kept).
   2. Results are also saved to localStorage, so a returning visitor
      sees content instantly while fresh data loads quietly behind it.
──────────────────────────────────────────────────────────────── */
const CACHE_PREFIX = "emoni:home:v1:";
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // ignore saved data older than 24h
const STALE_TIME = 5 * 60 * 1000;
const GC_TIME = 30 * 60 * 1000;

function readCache<T>(key: string): { at: number; data: T } | undefined {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { at?: number; data?: T };
    if (typeof parsed?.at !== "number" || parsed.data === undefined) return undefined;
    if (Date.now() - parsed.at > CACHE_MAX_AGE) return undefined;
    return { at: parsed.at, data: parsed.data };
  } catch {
    return undefined;
  }
}

function writeCache<T>(key: string, data: T) {
  try {
    window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage full or unavailable: caching is optional */
  }
}

/** True once the browser is idle (or after a short delay), so hero requests go first. */
function useIdle(delay = 1200) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout: delay });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setIdle(true), 300);
    return () => window.clearTimeout(t);
  }, [delay]);
  return idle;
}

function useCachedQuery<T>(key: string[], fetcher: () => Promise<T>, enabled = true) {
  const storageKey = key.join(":");
  const cached = useMemo(() => readCache<T>(storageKey), [storageKey]);
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const data = await fetcher();
      writeCache(storageKey, data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.at,
    enabled,
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/* ─── Icon maps ─────────────────────────────────────────────── */
const serviceIcons: Record<string, typeof Lightbulb> = {
  Lightbulb, Layers, Monitor, Palette, CreditCard, Workflow, Plug, Wrench,
};

const sectorIconMap: Record<string, typeof Landmark> = {
  Landmark, Building2, ShoppingBag, Plane, GraduationCap, Stethoscope,
  Banknote, Signal, Cog, Heart, Store, Sprout,
};

/** Skips painting sections until they are near the viewport (faster first load). */
const DEFER = "[content-visibility:auto] [contain-intrinsic-size:auto_700px]";

/* ─── Helpers ───────────────────────────────────────────────── */
const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href);

const normalizeLink = (href: string) => {
  const value = href.trim();
  if (!value || isExternal(value) || value.startsWith("/") || value.startsWith("#")) return value;
  return `/${value}`;
};

const safeWebUrl = (value?: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

function Skel({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-[4px] ${dark ? "bg-cream/10" : "bg-olive/15"} ${className}`}
    />
  );
}

function Spinner({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <Loader2 size={32} className="animate-spin text-ember" aria-hidden="true" />
      <span className="font-body text-sm text-ink/60 dark:text-cream/60">{label}…</span>
    </div>
  );
}

/** Plain wrapper (keeps layout classes; no animation). */
function Block({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

/* ─── Lightweight Static Grid Backdrop ──────────────────────── */
function BoxGridBackdrop({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px] ${className}`}
    />
  );
}

/* ─── Problem / Solution cycler ────────────────────────────── */
function useProblemSolution(pairs: HeroPair[], holdMs = 2600) {
  const [tick, setTick] = useState(0);
  const count = pairs.length;

  useEffect(() => {
    if (count < 1) return;
    const id = window.setInterval(() => setTick((t) => t + 1), holdMs);
    return () => window.clearInterval(id);
  }, [count, holdMs]);

  if (count === 0) return { pair: null as HeroPair | null, phase: "problem" as "problem" | "solution" };

  const phase: "problem" | "solution" = tick % 2 === 0 ? "problem" : "solution";
  return { pair: pairs[Math.floor(tick / 2) % count], phase };
}

/* ─── Link (internal via router, external via <a>) ─────────── */
function CtaLink({
  to,
  children,
  className,
}: {
  to?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  if (!to) return null;
  const href = normalizeLink(to);
  return (
    <div className="w-full sm:w-auto">
      {isExternal(href) ? (
        <a
          href={href}
          target={href.startsWith("http") ? "_blank" : undefined}
          rel="noopener noreferrer"
          className={className}
        >
          {children}
        </a>
      ) : (
        <Link to={href} className={className}>
          {children}
        </Link>
      )}
    </div>
  );
}

/* ─── Eyebrow ──────────────────────────────────────────────── */
function Eyebrow({
  children,
  tone = "olive",
}: {
  children: React.ReactNode;
  tone?: "olive" | "cream";
}) {
  const cls =
    tone === "cream"
      ? "border-cream/30 text-cream/80"
      : "border-olive text-olive dark:border-olive/60 dark:text-olive";
  return (
    <span
      className={`inline-block border ${cls} text-[10px] sm:text-xs uppercase tracking-widest px-2.5 py-1 rounded-[4px] font-body`}
    >
      {children}
    </span>
  );
}

/* ─── Section header (eyebrow + heading + subheading) ─────── */
function SectionHead({
  eyebrow,
  heading,
  subheading,
  loading,
  center = false,
}: {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  loading: boolean;
  center?: boolean;
}) {
  if (loading) {
    return (
      <div className={center ? "flex flex-col items-center gap-3" : "flex flex-col gap-3"}>
        <Skel className="h-6 w-28" />
        <Skel className="h-10 w-72 max-w-full" />
        <Skel className="h-5 w-96 max-w-full" />
      </div>
    );
  }
  return (
    <Block>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      {heading ? (
        <h2
          className={`font-display text-[28px] sm:text-[36px] md:text-[42px] text-ink dark:text-cream mt-3 sm:mt-4 leading-tight ${
            center ? "" : "max-w-xl"
          }`}
        >
          {heading}
          <span aria-hidden="true" className="mt-3 block h-1 w-14 rounded-full bg-ember/80" />
        </h2>
      ) : null}
      {subheading ? (
        <p
          className={`font-body text-base sm:text-lg text-[#4A4A4A] dark:text-cream/70 mt-2 sm:mt-3 ${
            center ? "" : "max-w-xl"
          }`}
        >
          {subheading}
        </p>
      ) : null}
    </Block>
  );
}

/* ─── Hero image: profile photo + carousel crossfade ───────── */
function HeroImage({
  slides,
  loading,
}: {
  slides: { url: string; alt: string }[];
  loading: boolean;
}) {
  const [active, setActive] = useState(0);
  const count = slides.length;

  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % count), 8000);
    return () => window.clearInterval(id);
  }, [count]);

  const current = count ? active % count : 0;

  return (
    <div className="relative h-64 sm:h-80 md:h-96 w-full bg-olive/10">
      {count === 0 ? (
        loading ? (
          <>
            <Skel className="absolute inset-0 !rounded-none" />
            <div className="absolute inset-0 flex items-center justify-center" role="status" aria-label="Loading image">
              <Loader2 size={32} className="animate-spin text-ember" aria-hidden="true" />
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <User size={56} className="text-olive/40" />
          </div>
        )
      ) : (
        <img
          key={slides[current].url}
          src={slides[current].url}
          alt={slides[current].alt}
          width={1200}
          height={800}
          loading="eager"
          ref={(image) => image?.setAttribute("fetchpriority", "high")}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {count > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
          {slides.map((slide, i) => (
            <button
              key={slide.url}
              type="button"
              aria-label={`Show image ${i + 1}`}
              onClick={() => setActive(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === current ? "w-5 bg-white" : "w-1.5 bg-white/60 hover:bg-white/90"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
const Index = () => {
  const heroQ = useHomeHero();
  const settingsQ = useHomeSettings();
  const pairsQ = useHomePairs();
  const carouselQ = useHomeCarousel();
  const offersQ = useOffers();
  const partnersQ = useHomePartners("home");
  const servicesQ = useHomeServices();
  const processQ = useHomeProcess();
  const sectorsQ = useHomeSectors();
  const reasonsQ = useHomeReasons();
  const insightsQ = useHomeInsights();

  const idle = useIdle();

  const featuredProjectsQ = useCachedQuery(["home-featured-projects"], () =>
    fetchPublicRows<{
      id: string | number;
      name: string | null;
      description: string | null;
      sector: string | null;
      image: string | null;
      live_url: string | null;
    }>("projects", {
      select: "id,name,description,sector,image,live_url,created_at",
      order: [{ column: "created_at", ascending: false }],
      limit: 5,
    }),
    idle,
  );

  const designMarqueeQ = useCachedQuery(["home-design-marquee"], () =>
    fetchPublicRows<{ id: string | number; title: string; category: string | null; image: string | null }>(
      "graphic_designs",
      {
        select: "id,title,category,image",
        order: [{ column: "created_at", ascending: false }],
        limit: 10,
      },
    ),
    idle,
  );

  const aboutQ = useCachedQuery(["home-about"], async () => {
    const rows = await fetchPublicRows<{
      background: string | null;
      education: string[] | null;
      soft_skills: string[] | null;
      hard_skills: string[] | null;
      software: { name: string; icon_url?: string | null }[] | null;
      profile_image_url: string | null;
    }>("homepage_about", {
      select: "background,education,soft_skills,hard_skills,software,profile_image_url",
      filters: { id: 1 },
      limit: 1,
    });
    return rows[0] ?? null;
  }, idle);

  const shoutoutsQ = useCachedQuery(["home-about-shoutouts"], () =>
    fetchPublicRows<{
      id: string | number;
      name: string;
      role: string | null;
      information: string | null;
      profile_url: string | null;
      image_url: string | null;
    }>("homepage_shoutouts", {
      select: "id,name,role,information,profile_url,image_url",
      filters: { published: true },
      order: [{ column: "sort_order" }],
      limit: 12,
    }),
    idle,
  );

  const hero = heroQ.data ?? null;
  const s = settingsQ.data ?? null;
  const pairs = pairsQ.data ?? [];
  const services = servicesQ.data ?? [];
  const processSteps = processQ.data ?? [];
  const sectors = sectorsQ.data ?? [];
  const reasons = reasonsQ.data ?? [];
  const insights = insightsQ.data ?? [];
  const offers = offersQ.data ?? [];
  const hasOffers = offers.length > 0;

  const heroLoading = heroQ.isPending;
  const settingsLoading = settingsQ.isPending;

  useEffect(() => {
    if (offersQ.error) console.error("Could not load homepage offers:", offersQ.error);
  }, [offersQ.error]);

  const { pair, phase } = useProblemSolution(pairs);
  const focusAreas = toStringArray(s?.focus_areas);

  const slides = useMemo(() => {
    const list: { url: string; alt: string }[] = [];
    if (s?.profile_image_url) list.push({ url: s.profile_image_url, alt: s.profile_title || "Profile" });
    (carouselQ.data ?? []).forEach((img) => {
      if (img.url && !list.some((x) => x.url === img.url)) {
        list.push({ url: img.url, alt: img.alt_text || "Featured work" });
      }
    });
    return list;
  }, [s?.profile_image_url, s?.profile_title, carouselQ.data]);

  const headingText = pair ? (phase === "problem" ? pair.problem : pair.solution) : hero?.heading ?? "";
  const headingLoading = heroLoading || (pairsQ.isPending && !hero);

  return (
    <main className="bg-paper text-ink dark:bg-[#0F0F0C] dark:text-cream transition-colors duration-300 overflow-hidden">
      {/* OFFERS: nothing is rendered or downloaded unless there is at least one offer */}
      {hasOffers ? (
        <Suspense
          fallback={
            <section className="bg-[#F1F1F1] px-3 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-9" aria-hidden="true">
              <div className="relative mx-auto max-w-[1232px] overflow-hidden rounded-xl bg-[#17151B] aspect-[2/1] sm:aspect-[16/5]" />
            </section>
          }
        >
          <OfferCarousel offers={offers} />
        </Suspense>
      ) : null}

      {/* HERO SECTION */}
      <section className="relative bg-paper dark:bg-[#0F0F0C] overflow-hidden">
        <BoxGridBackdrop className="opacity-35" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 md:pt-20 md:pb-28">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-14">
            {heroLoading ? (
              <Skel className="h-6 w-56" />
            ) : hero?.badge ? (
              <Eyebrow>{hero.badge}</Eyebrow>
            ) : (
              <span />
            )}

            {s?.availability_text ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-body text-xs text-[#4A4A4A] dark:text-cream/80">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {s.availability_text}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div className="min-h-[100px] sm:min-h-[140px] md:min-h-[160px] flex flex-col justify-center">
                {headingLoading ? (
                  <div className="space-y-3">
                    <Skel className="h-3 w-24" />
                    <Skel className="h-12 sm:h-16 w-full max-w-2xl" />
                  </div>
                ) : (
                  <>
                    {pair && (
                      <p
                        className={`font-body text-[10px] sm:text-[11px] uppercase tracking-[0.2em] mb-2 sm:mb-3 transition-colors duration-300 ${
                          phase === "problem" ? "text-ember" : "text-forest dark:text-olive"
                        }`}
                      >
                        <span aria-hidden="true" className="mr-2 inline-block h-px w-6 -translate-y-0.5 bg-current align-middle" />
                        {phase === "problem" ? "The Problem" : "The Solution"}
                      </p>
                    )}
                    <h1
                      className={`font-display text-[32px] sm:text-[48px] md:text-[60px] leading-[1.08] sm:leading-[1.05] tracking-tight max-w-2xl transition-colors duration-300 ${
                        pair && phase === "solution"
                          ? "text-forest dark:text-olive"
                          : "text-ink dark:text-cream"
                      }`}
                    >
                      {headingText}
                    </h1>
                  </>
                )}
              </div>

              {heroLoading ? (
                <div className="mt-6 sm:mt-8 space-y-2 max-w-xl">
                  <Skel className="h-4 w-full" />
                  <Skel className="h-4 w-full" />
                  <Skel className="h-4 w-2/3" />
                </div>
              ) : hero?.subheading ? (
                <p className="font-body text-base sm:text-lg md:text-xl text-[#4A4A4A] dark:text-cream/70 max-w-xl mt-6 sm:mt-8 leading-relaxed">
                  {hero.subheading}
                </p>
              ) : null}

              {hero && (hero.primary_cta_text || hero.secondary_cta_text) && (
                <div className="flex flex-col sm:flex-row gap-3 mt-8 sm:mt-10">
                  {hero.primary_cta_text && (
                    <CtaLink
                      to={hero.primary_cta_link}
                      className="group w-full sm:w-auto text-center bg-forest text-cream px-7 py-3.5 text-sm font-body rounded-[4px] hover:opacity-90 transition-all hover:-translate-y-0.5 hover:shadow-lg inline-block"
                    >
                      {hero.primary_cta_text}
                    </CtaLink>
                  )}
                  {hero.secondary_cta_text && (
                    <CtaLink
                      to={hero.secondary_cta_link}
                      className="w-full sm:w-auto text-center border border-forest/80 text-forest dark:border-olive dark:text-olive px-7 py-3.5 text-sm font-body rounded-[4px] hover:bg-forest hover:text-cream dark:hover:bg-olive dark:hover:text-ink transition-colors inline-block"
                    >
                      {hero.secondary_cta_text}
                    </CtaLink>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 max-w-md mx-auto lg:max-w-none w-full">
              <div className="relative">
                {/* offset frame behind the card */}
                <div
                  aria-hidden="true"
                  className="absolute -bottom-3 -right-3 hidden h-full w-full rounded-[8px] border-2 border-ember/40 sm:block"
                />
                <div className="relative bg-snow dark:bg-[#1A1A16] border border-[#E0DAD0] dark:border-olive/20 rounded-[6px] overflow-hidden shadow-lg sm:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.25)] hover:-translate-y-1 transition-transform duration-300">
                  <HeroImage slides={slides} loading={settingsLoading || carouselQ.isPending} />

                  <div className="p-5 sm:p-6 relative bg-snow dark:bg-[#1A1A16]">
                    {settingsLoading ? (
                      <div className="flex flex-col items-center gap-2">
                        <Skel className="h-6 w-40" />
                        <Skel className="h-4 w-56" />
                        <Skel className="h-10 w-full mt-4" />
                      </div>
                    ) : (
                      <>
                        {s?.profile_title ? (
                          <h2 className="font-display text-lg sm:text-xl text-ink dark:text-cream text-center">
                            {s.profile_title}
                          </h2>
                        ) : null}
                        {s?.profile_subtitle ? (
                          <p className="font-body text-xs sm:text-[13px] text-olive text-center mt-0.5">
                            {s.profile_subtitle}
                          </p>
                        ) : null}

                        {focusAreas.length > 0 && (
                          <div className="mt-4 sm:mt-5 pt-4 sm:pt-5 border-t border-[#E0DAD0] dark:border-olive/20">
                            <p className="font-body text-[10px] uppercase tracking-widest text-[#9A9A9A] mb-2.5 text-center">
                              Focus areas
                            </p>
                            <div className="flex flex-wrap justify-center gap-1.5">
                              {focusAreas.map((cap) => (
                                <span
                                  key={cap}
                                  className="border border-olive/60 text-forest dark:text-olive text-[10px] sm:text-[11px] rounded-[3px] px-2 py-0.5 font-body"
                                >
                                  {cap}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {s?.profile_cta_text ? (
                          <CtaLink
                            to={s.profile_cta_link}
                            className="block mt-4 sm:mt-5 bg-ember text-snow text-sm text-center rounded-[4px] py-3 font-body font-medium hover:opacity-90 transition-opacity w-full"
                          >
                            {s.profile_cta_text}
                          </CtaLink>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {s?.profile_footer_note ? (
                <p className="font-body text-[11px] sm:text-[12px] text-[#9A9A9A] text-center mt-4 sm:mt-5 leading-relaxed">
                  {s.profile_footer_note}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      {(aboutQ.isPending || aboutQ.isError || Boolean(aboutQ.data) || shoutoutsQ.isPending || shoutoutsQ.isError || (shoutoutsQ.data?.length ?? 0) > 0) && (
        <section className={`overflow-hidden bg-snow py-10 dark:bg-[#141410] sm:py-16 lg:py-20 ${DEFER}`} aria-labelledby="home-about-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid min-w-0 grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Profile card */}
              <div className="min-w-0 lg:col-span-5">
                <Block className="h-full">
                  <div className="h-full rounded-2xl border border-[#E0DAD0] bg-paper p-4 shadow-sm dark:border-olive/20 dark:bg-[#1A1A16] sm:p-6">
                    <Eyebrow>About</Eyebrow>
                    {aboutQ.data?.profile_image_url && (
                      <OptimizedImage
                        src={aboutQ.data.profile_image_url}
                        transformWidth={640}
                        alt="Samuel A. Emoni"
                        width={640}
                        height={896}
                        sizes="(min-width: 1024px) 560px, calc(100vw - 2rem)"
                        loading="lazy"
                        decoding="async"
                        className="mt-4 h-56 w-full rounded-2xl border border-[#E0DAD0] object-cover object-top shadow-md dark:border-olive/20 sm:mt-5 sm:h-72 lg:h-64 xl:h-72"
                      />
                    )}
                    <h2 id="home-about-heading" className="mt-5 break-words font-display text-xl leading-tight tracking-tight text-ink dark:text-cream sm:text-2xl">
                      A little about my journey
                    </h2>
                    {aboutQ.isPending ? (
                      <Spinner label="Loading" className="mt-4 min-h-24" />
                    ) : aboutQ.isError ? (
                      <p className="mt-4 font-body text-sm text-red-700" role="alert">About information could not be loaded.</p>
                    ) : aboutQ.data?.background ? (
                      <p className="mt-4 whitespace-pre-line break-words font-body text-sm leading-relaxed text-[#4A4A4A] dark:text-cream/70 sm:text-base">{aboutQ.data.background}</p>
                    ) : (
                      <p className="mt-4 font-body text-sm text-[#4A4A4A] dark:text-cream/65">Background information will be added soon.</p>
                    )}
                  </div>
                </Block>
              </div>

              {/* Content cards */}
              <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
                <Block>
                  <div className="rounded-2xl border border-[#E0DAD0] border-t-4 border-t-olive bg-paper p-4 shadow-sm dark:border-olive/20 dark:border-t-olive dark:bg-[#1A1A16] sm:p-6">
                    <h3 className="flex items-center gap-2 font-display text-base text-ink dark:text-cream sm:text-lg"><GraduationCap size={19} className="shrink-0 text-forest dark:text-olive" aria-hidden="true" />Education</h3>
                    {aboutQ.data?.education?.length ? (
                      <ul className="mt-3 space-y-1.5">
                        {aboutQ.data.education.map((education: string, index: number) => (
                          <li key={`${education}-${index}`} className="break-words font-body text-sm leading-relaxed text-[#4A4A4A] dark:text-cream/70">— {education}</li>
                        ))}
                      </ul>
                    ) : <p className="mt-3 font-body text-sm text-ink/55 dark:text-cream/55">Education details coming soon.</p>}
                  </div>
                </Block>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  <Block className="min-w-0">
                    <div className="h-full min-w-0 rounded-2xl border border-[#E0DAD0] border-t-4 border-t-ember bg-paper p-4 shadow-sm dark:border-olive/20 dark:border-t-ember dark:bg-[#1A1A16] sm:p-6">
                      <h3 className="flex items-center gap-2 font-display text-base text-ink dark:text-cream sm:text-lg"><Heart size={18} className="shrink-0 text-ember" aria-hidden="true" />Soft skills</h3>
                      {aboutQ.data?.soft_skills?.length ? (
                        <ul className="mt-3 space-y-1.5">
                          {aboutQ.data.soft_skills.map((skill: string) => (
                            <li key={skill} className="break-words font-body text-sm leading-relaxed text-[#4A4A4A] dark:text-cream/70">— {skill}</li>
                          ))}
                        </ul>
                      ) : <p className="mt-3 font-body text-sm text-ink/55 dark:text-cream/55">Skills will be listed soon.</p>}
                    </div>
                  </Block>

                  <Block className="min-w-0">
                    <div className="h-full min-w-0 rounded-2xl border border-[#E0DAD0] border-t-4 border-t-forest bg-paper p-4 shadow-sm dark:border-olive/20 dark:border-t-olive dark:bg-[#1A1A16] sm:p-6">
                      <h3 className="flex items-center gap-2 font-display text-base text-ink dark:text-cream sm:text-lg"><Wrench size={18} className="shrink-0 text-forest dark:text-olive" aria-hidden="true" />Hard skills</h3>
                      {aboutQ.data?.hard_skills?.length ? (
                        <ul className="mt-3 space-y-1.5">
                          {aboutQ.data.hard_skills.map((skill: string) => (
                            <li key={skill} className="break-words font-body text-sm leading-relaxed text-[#4A4A4A] dark:text-cream/70">— {skill}</li>
                          ))}
                        </ul>
                      ) : <p className="mt-3 font-body text-sm text-ink/55 dark:text-cream/55">Hard skills will be listed soon.</p>}
                    </div>
                  </Block>

                  <Block className="min-w-0 sm:col-span-2">
                    <div className="min-w-0 rounded-2xl border border-[#E0DAD0] border-t-4 border-t-forest bg-paper p-4 shadow-sm dark:border-olive/20 dark:border-t-olive dark:bg-[#1A1A16] sm:p-6">
                      <h3 id="home-software-heading" className="flex items-center gap-2 font-display text-base text-ink dark:text-cream sm:text-lg"><Monitor size={18} className="shrink-0 text-forest dark:text-olive" aria-hidden="true" />Software & tools</h3>
                      {Array.isArray(aboutQ.data?.software) && aboutQ.data.software.length > 0 ? (
                        <>
                          <style>{`
                            @keyframes homepage-software-marquee {
                              from { transform: translateX(0); }
                              to { transform: translateX(-50%); }
                            }
                            .homepage-software-marquee-track {
                              animation: homepage-software-marquee 24s linear infinite;
                            }
                            .homepage-software-marquee:hover .homepage-software-marquee-track {
                              animation-play-state: paused;
                            }
                            @media (prefers-reduced-motion: reduce) {
                              .homepage-software-marquee-track { animation: none; }
                              .homepage-software-marquee-duplicate { display: none; }
                              .homepage-software-marquee { overflow-x: auto; }
                            }
                          `}</style>
                          <div className="homepage-software-marquee mt-3 overflow-hidden" aria-labelledby="home-software-heading">
                            <div className="homepage-software-marquee-track flex w-max">
                              {[0, 1].map((copy) => (
                                <ul key={copy} className={`flex shrink-0 gap-3 pr-3 sm:gap-4 sm:pr-4 ${copy === 1 ? "homepage-software-marquee-duplicate" : ""}`} aria-hidden={copy === 1}>
                                  {aboutQ.data.software.map((tool: { id?: string; icon_url?: string }, index: number) => (
                                    <li key={tool.id || `software-${index}`} className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E0DAD0] bg-snow dark:border-olive/20 dark:bg-[#141410] sm:h-14 sm:w-14">
                                      {tool.icon_url ? <OptimizedImage src={tool.icon_url} transformWidth={96} alt="" title="Software tool" width={36} height={36} sizes="36px" loading="lazy" decoding="async" className="h-8 w-8 object-contain sm:h-9 sm:w-9" /> : <Code2 size={22} aria-hidden="true" />}
                                    </li>
                                  ))}
                                </ul>
                              ))}
                            </div>
                          </div>
                        </>
                      ) : <p className="mt-3 font-body text-sm text-ink/55 dark:text-cream/55">Software and tools will be listed soon.</p>}
                    </div>
                  </Block>
                </div>
              </div>
            </div>

            <Block className="mt-6 sm:mt-10">
              <div className="patterned-surface flex flex-col items-stretch justify-between gap-4 rounded-2xl bg-forest p-5 text-cream dark:bg-[#20251D] sm:flex-row sm:items-center sm:gap-5 sm:p-8">
                <div className="min-w-0">
                  <p className="font-body text-xs uppercase tracking-[0.18em] text-olive">Have a project in mind?</p>
                  <p className="mt-2 font-display text-xl sm:text-3xl">Let’s make it happen.</p>
                </div>
                <Link to="/contact" className="group inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-olive px-5 py-3 font-body text-sm font-semibold text-ink transition-colors hover:bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream sm:min-h-14 sm:w-auto sm:gap-3 sm:px-7 sm:py-4 sm:text-lg">
                  Discuss a project <ArrowRight size={19} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </Block>

            {shoutoutsQ.isError ? (
              <p className="mt-8 font-body text-sm text-red-700" role="alert">Acknowledgements could not be loaded.</p>
            ) : (shoutoutsQ.data?.length ?? 0) > 0 ? (
              <div className="mt-10 border-t border-[#E0DAD0] pt-6 dark:border-olive/20 sm:mt-12 sm:pt-8">
                <h3 className="font-display text-xl text-ink dark:text-cream sm:text-2xl">People I appreciate</h3>
                <p className="mt-2 font-body text-sm text-[#4A4A4A] dark:text-cream/65">A shout-out to people who have shared knowledge, encouragement, or collaboration along the way.</p>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3">
                  {shoutoutsQ.data.map((person, index) => {
                    const profileUrl = safeWebUrl(person.profile_url);
                    return (
                      <Block key={person.id} className="min-w-0">
                        <article className="flex h-full min-w-0 gap-3 rounded-2xl border border-[#E0DAD0] bg-paper p-3 shadow-sm transition-transform duration-200 hover:-translate-y-0.5 dark:border-olive/20 dark:bg-[#1A1A16] sm:gap-4 sm:p-4">
                          {person.image_url ? (
                            <OptimizedImage src={person.image_url} transformWidth={160} alt="" width={80} height={64} sizes="80px" loading="lazy" decoding="async" className="h-16 w-20 shrink-0 rounded-xl object-cover" />
                          ) : (
                            <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-olive/15 font-display text-lg text-forest dark:text-olive">{person.name.slice(0, 1)}</div>
                          )}
                          <div className="min-w-0">
                            <h4 className="break-words font-display text-base text-ink dark:text-cream">{person.name}</h4>
                            {person.role && <p className="mt-0.5 break-words font-body text-xs text-ember">{person.role}</p>}
                            {person.information && <p className="mt-2 line-clamp-3 break-words font-body text-xs leading-relaxed text-[#4A4A4A] dark:text-cream/65">{person.information}</p>}
                            {profileUrl && <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center font-body text-xs font-medium text-forest underline dark:text-olive">Website / social profile <ArrowRight size={12} className="ml-1 shrink-0" aria-hidden="true" /></a>}
                          </div>
                        </article>
                      </Block>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* TRUSTED BY — managed in Admin → Manage Content → Partners */}
      <TrustedBy
        eyebrow={s?.trusted_eyebrow}
        heading={s?.trusted_heading}
        partners={partnersQ.data ?? []}
        loading={partnersQ.isPending}
      />

      {/* BANNER */}
      {settingsLoading ? (
        <section className="patterned-surface bg-forest py-8 sm:py-10 border-y border-olive/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <Skel dark className="h-8 w-full max-w-xl" />
          </div>
        </section>
      ) : s?.banner_text ? (
        <section className="patterned-surface bg-forest py-8 sm:py-10 border-y border-olive/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
              <p className="font-display text-cream text-lg sm:text-xl md:text-2xl max-w-xl leading-snug">
                {s.banner_text}
              </p>
              {s.banner_cta_text ? (
                <CtaLink
                  to={s.banner_cta_link}
                  className="w-full sm:w-auto text-center shrink-0 inline-flex items-center justify-center gap-2 border border-olive text-cream px-5 py-2.5 text-sm font-body rounded-[4px] hover:bg-olive hover:text-ink transition-colors"
                >
                  {s.banner_cta_text} <ArrowRight size={14} />
                </CtaLink>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* FEATURED PROJECTS */}
      <section className={`bg-snow dark:bg-[#141410] py-16 sm:py-20 border-y border-[#E0DAD0] dark:border-olive/15 ${DEFER}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Block>
            <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Eyebrow>Featured Projects</Eyebrow>
                <h2 className="mt-3 font-display text-3xl leading-tight text-ink dark:text-cream sm:text-4xl">
                  Projects built to make a difference
                  <span aria-hidden="true" className="mt-3 block h-1 w-14 rounded-full bg-ember/80" />
                </h2>
                <p className="mt-3 max-w-2xl font-body text-sm leading-relaxed text-[#4A4A4A] dark:text-cream/65 sm:text-base">
                  Explore a selection of web applications and digital systems delivered for real-world needs.
                </p>
              </div>
              <Link
                to="/projects"
                className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[4px] bg-forest px-5 py-3 font-body text-sm font-medium text-cream transition-colors hover:bg-olive hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              >
                Explore all projects <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </Block>

          {featuredProjectsQ.isPending ? (
            <Spinner label="Loading projects" className="min-h-[320px]" />
          ) : featuredProjectsQ.isError ? (
            <div className="border border-[#E0DAD0] bg-paper p-6 text-center dark:border-olive/20 dark:bg-[#1A1A16]" role="alert">
              <p className="font-body text-sm text-ink dark:text-cream">Featured projects could not be loaded.</p>
              <button
                type="button"
                onClick={() => void featuredProjectsQ.refetch()}
                className="mt-3 min-h-11 rounded-[4px] border border-forest px-4 py-2 font-body text-sm text-forest hover:bg-forest hover:text-cream dark:border-olive dark:text-olive"
              >
                Try again
              </button>
            </div>
          ) : featuredProjectsQ.data.length === 0 ? (
            <div className="border border-dashed border-[#D6D0C5] p-8 text-center dark:border-olive/20">
              <p className="font-body text-sm text-[#4A4A4A] dark:text-cream/65">Project highlights are being added. Visit the portfolio to explore more work.</p>
              <Link to="/projects" className="mt-4 inline-flex min-h-11 items-center gap-2 font-body text-sm font-medium text-ember hover:underline">
                Browse the portfolio <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProjectsQ.data.map((project, index) => (
                <Block key={project.id} className="h-full">
                  <ProjectCard
                    project={{
                      id: project.id,
                      name: project.name || "Untitled project",
                      description: project.description || "",
                      sector: project.sector || "Web Development",
                      image: project.image || undefined,
                      liveUrl: project.live_url || undefined,
                      landscapePreview: true,
                      detailUrl: `/projects/web/${project.id}`,
                    }}
                  />
                </Block>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* GRAPHIC DESIGN MARQUEE */}
      <section className={`overflow-hidden bg-paper py-14 dark:bg-[#0F0F0C] ${DEFER}`} aria-labelledby="design-marquee-heading">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Block>
            <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Eyebrow>Graphic Design</Eyebrow>
                <h2 id="design-marquee-heading" className="mt-3 font-display text-2xl text-ink dark:text-cream sm:text-3xl">
                  Creative work, made for real-world use
                  <span aria-hidden="true" className="mt-3 block h-1 w-14 rounded-full bg-ember/80" />
                </h2>
              </div>
              <Link
                to="/projects?tab=design"
                className="group inline-flex min-h-11 items-center gap-2 font-body text-sm font-medium text-forest transition-colors hover:text-olive dark:text-olive dark:hover:text-cream"
              >
                Explore graphic design <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </Block>
        </div>

        {designMarqueeQ.isPending ? (
          <Spinner label="Loading designs" className="min-h-[220px]" />
        ) : designMarqueeQ.isError ? (
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8" role="alert">
            <p className="font-body text-sm text-ink/70 dark:text-cream/70">Graphic design work could not be loaded.</p>
            <button type="button" onClick={() => void designMarqueeQ.refetch()} className="mt-2 min-h-10 font-body text-sm text-forest underline dark:text-olive">
              Try again
            </button>
          </div>
        ) : designMarqueeQ.data.length > 0 ? (
          <>
            <style>{`
              @keyframes homepage-design-marquee {
                from { transform: translateX(0); }
                to { transform: translateX(-50%); }
              }
              .homepage-design-marquee-track {
                animation: homepage-design-marquee 42s linear infinite;
              }
              .homepage-design-marquee:hover .homepage-design-marquee-track,
              .homepage-design-marquee:focus-within .homepage-design-marquee-track {
                animation-play-state: paused;
              }
              @media (prefers-reduced-motion: reduce) {
                .homepage-design-marquee-track { animation: none; }
                .homepage-design-marquee { overflow-x: auto; }
              }
            `}</style>
            <div className="homepage-design-marquee overflow-hidden" aria-label="Graphic design portfolio highlights">
              <div className="homepage-design-marquee-track flex w-max px-4">
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex gap-4 pr-4" aria-hidden={copy === 1}>
                    {designMarqueeQ.data.map((design) => (
                      <Link
                        key={`${copy}-${design.id}`}
                        to={`/projects/design/${design.id}`}
                        tabIndex={copy === 1 ? -1 : undefined}
                        className="group w-56 shrink-0 overflow-hidden border border-[#E0DAD0] bg-snow transition-colors hover:border-ember dark:border-olive/20 dark:bg-[#1A1A16] sm:w-64"
                      >
                        <div className="aspect-square overflow-hidden bg-[#eee9df] p-4">
                          {design.image ? (
                            <OptimizedImage src={design.image} transformWidth={512} alt="" width={512} height={512} sizes="(min-width: 640px) 256px, 224px" loading="lazy" decoding="async" className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]" />
                          ) : (
                            <div className="flex h-full items-center justify-center font-body text-xs text-ink/50">Preview unavailable</div>
                          )}
                        </div>
                        <div className="p-4">
                          <p className="font-body text-[10px] uppercase tracking-wider text-ember">{design.category || "Graphic Design"}</p>
                          <h3 className="mt-1 truncate font-display text-base text-ink dark:text-cream">{design.title}</h3>
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
            <p className="font-body text-sm text-ink/65 dark:text-cream/65">Design highlights are being added. Explore the portfolio or get in touch about a design service.</p>
            <Link to="/projects" className="mt-3 inline-flex min-h-11 items-center gap-2 font-body text-sm font-medium text-forest underline dark:text-olive">
              Browse projects <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* SERVICES */}
      {(servicesQ.isPending || services.length > 0) && (
        <section
          className={`bg-paper dark:bg-[#0F0F0C] py-16 sm:py-24 border-t border-[#E0DAD0] dark:border-olive/15 ${DEFER}`}
          aria-labelledby="services-heading"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 sm:gap-6">
              <SectionHead
                loading={settingsLoading}
                eyebrow={s?.services_eyebrow}
                heading={s?.services_heading}
                subheading={s?.services_subheading}
              />
              <Link
                to="/what-i-do"
                className="group font-body text-sm text-ember font-medium inline-flex items-center gap-2 hover:underline shrink-0 mt-2 md:mt-0"
              >
                View all services <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mt-8 sm:mt-12">
              {servicesQ.isPending
                ? <Spinner label="Loading services" className="min-h-[180px] md:col-span-3" />
                : services.slice(0, 3).map((service, idx) => {
                    const Icon = (service.icon && serviceIcons[service.icon]) || Lightbulb;
                    return (
                      <Block key={service.id ?? service.title ?? service.name ?? idx} className="h-full">
                        <div className="h-full hover:-translate-y-1 transition-transform duration-200">
                          <Link
                            to={`/what-i-do#${service.id ?? ""}`}
                            className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[4px] border border-[#E0DAD0] bg-snow p-5 transition-colors duration-200 hover:border-ember dark:border-olive/20 dark:bg-[#1A1A16]"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-ember transition-transform duration-300 group-hover:scale-x-100"
                            />
                            <div>
                              <Icon
                                size={22}
                                className="text-olive group-hover:text-ember transition-colors duration-200"
                              />
                              <h3 className="font-display text-[17px] sm:text-[18px] text-ink dark:text-cream group-hover:text-ember mt-3 leading-snug transition-colors duration-200">
                                {service.title || service.name}
                              </h3>
                              <p className="font-body text-[13px] text-[#4A4A4A] dark:text-cream/60 mt-2 leading-relaxed line-clamp-3">
                                {service.description || service.problem || service.summary}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 mt-4 text-[12px] font-body text-ember opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
                              View service <ArrowRight size={11} />
                            </span>
                          </Link>
                        </div>
                      </Block>
                    );
                  })}
            </div>
          </div>
        </section>
      )}

      {/* PROCESS STEPS */}
      {(processQ.isPending || processSteps.length > 0) && (
        <section className={`patterned-surface bg-forest py-16 sm:py-24 ${DEFER}`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
              <div className="lg:col-span-5">
                {settingsLoading ? (
                  <div className="space-y-3">
                    <Skel dark className="h-6 w-28" />
                    <Skel dark className="h-10 w-72 max-w-full" />
                    <Skel dark className="h-4 w-full" />
                    <Skel dark className="h-4 w-full" />
                  </div>
                ) : (
                  <Block>
                    {s?.process_eyebrow ? <Eyebrow tone="cream">{s.process_eyebrow}</Eyebrow> : null}
                    {s?.process_heading ? (
                      <h2 className="font-display text-[28px] sm:text-[36px] md:text-[42px] text-cream mt-3 sm:mt-4 leading-tight">
                        {s.process_heading}
                        <span aria-hidden="true" className="mt-3 block h-1 w-14 rounded-full bg-ember" />
                      </h2>
                    ) : null}
                    {s?.process_description1 ? (
                      <p className="font-body text-sm sm:text-base text-cream/70 mt-3 sm:mt-4 leading-relaxed">
                        {s.process_description1}
                      </p>
                    ) : null}
                    {s?.process_description2 ? (
                      <p className="font-body text-sm sm:text-base text-cream/70 mt-3 sm:mt-4 leading-relaxed">
                        {s.process_description2}
                      </p>
                    ) : null}
                    {s?.process_cta_text ? (
                      <CtaLink
                        to="/what-i-do"
                        className="w-full sm:w-auto text-center justify-center inline-flex items-center gap-2 mt-6 sm:mt-8 border border-ember text-ember px-5 py-3 text-sm font-body rounded-[4px] hover:bg-ember hover:text-snow transition-colors"
                      >
                        {s.process_cta_text} <ArrowRight size={14} />
                      </CtaLink>
                    ) : null}
                  </Block>
                )}
              </div>

              <div className="lg:col-span-7">
                {processQ.isPending ? (
                  <div role="status" className="flex min-h-[200px] items-center justify-center">
                    <Loader2 size={32} className="animate-spin text-ember" aria-hidden="true" />
                    <span className="sr-only">Loading process</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-olive/20 border border-olive/20 rounded-[4px] overflow-hidden">
                    {processSteps.map((step, idx) => (
                      <div
                        key={step.id ?? idx}
                        className="group relative bg-forest p-5 sm:p-6 hover:bg-white/5 transition-colors duration-200"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-0 h-full w-0.5 origin-top scale-y-0 bg-ember transition-transform duration-300 group-hover:scale-y-100"
                        />
                        <p className="font-display text-[28px] sm:text-[36px] text-olive/50 leading-none transition-colors group-hover:text-ember/80">
                          {step.step_number || `0${idx + 1}`}
                        </p>
                        <h3 className="font-display text-[18px] sm:text-[20px] text-cream mt-2">
                          {step.title}
                        </h3>
                        <p className="font-body text-[13px] text-cream/60 mt-2 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTORS */}
      {(sectorsQ.isPending || sectors.length > 0) && (
        <section className={`bg-snow dark:bg-[#141410] py-16 sm:py-24 border-t border-[#E0DAD0] dark:border-olive/15 ${DEFER}`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <SectionHead
                center
                loading={settingsLoading}
                eyebrow={s?.sectors_eyebrow}
                heading={s?.sectors_heading}
                subheading={s?.sectors_subheading}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mt-8 sm:mt-12">
              {sectorsQ.isPending
                ? <Spinner label="Loading sectors" className="col-span-full min-h-[140px]" />
                : sectors.map((sec, idx) => {
                    const Icon = sectorIconMap[sec.icon] || Landmark;
                    return (
                      <Block key={sec.id ?? `${sec.label}-${idx}`} className="h-full">
                        <div className="h-full hover:-translate-y-1 transition-transform duration-200">
                          <div className="group relative h-full overflow-hidden bg-paper dark:bg-[#1A1A16] border border-[#E0DAD0] dark:border-olive/20 rounded-[4px] p-4 sm:p-6 text-center hover:border-olive transition-colors duration-200">
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-0.5 origin-center scale-x-0 bg-ember transition-transform duration-300 group-hover:scale-x-100"
                            />
                            <Icon
                              size={24}
                              className="text-forest dark:text-olive mx-auto sm:w-[26px] sm:h-[26px] group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-200"
                            />
                            <p className="font-body text-[12px] sm:text-[13px] text-ink dark:text-cream mt-2 sm:mt-3 font-medium">
                              {sec.label}
                            </p>
                          </div>
                        </div>
                      </Block>
                    );
                  })}
            </div>
            <div className="mt-8 text-center">
              <Link to="/industries" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/30 px-5 text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-forest hover:text-white dark:border-cream/30 dark:text-cream dark:hover:bg-cream dark:hover:text-forest">
                Explore industries <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* WHY WORK WITH ME */}
      {(reasonsQ.isPending || reasons.length > 0) && (
        <section className={`bg-paper dark:bg-[#0F0F0C] py-16 sm:py-24 ${DEFER}`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-28">
                <SectionHead
                  loading={settingsLoading}
                  eyebrow={s?.reasons_eyebrow}
                  heading={s?.reasons_heading}
                  subheading={s?.reasons_subheading}
                />
              </div>
              <div className="lg:col-span-7 space-y-3 sm:space-y-4">
                {reasonsQ.isPending
                  ? <Spinner label="Loading" className="min-h-[180px]" />
                  : reasons.map((item, idx) => (
                      <Block key={item.id ?? idx}>
                        <div className="bg-snow dark:bg-[#1A1A16] border border-[#E0DAD0] dark:border-olive/20 rounded-[4px] p-4 sm:p-5 flex gap-3.5 sm:gap-4 hover:translate-x-1 hover:border-ember/50 transition-all duration-200">
                          <CheckCircle2
                            size={18}
                            className="text-ember shrink-0 mt-0.5 sm:w-[20px] sm:h-[20px]"
                          />
                          <div>
                            <h3 className="font-display text-[17px] sm:text-[20px] text-ink dark:text-cream leading-snug">
                              {item.t}
                            </h3>
                            <p className="font-body text-[13px] sm:text-[14px] text-[#4A4A4A] dark:text-cream/60 mt-1.5 leading-relaxed">
                              {item.d}
                            </p>
                          </div>
                        </div>
                      </Block>
                    ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* INSIGHTS */}
      {(insightsQ.isPending || insights.length > 0) && (
        <section className={`bg-snow dark:bg-[#141410] py-16 sm:py-24 border-t border-[#E0DAD0] dark:border-olive/15 ${DEFER}`}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 sm:gap-6">
              <SectionHead
                loading={settingsLoading}
                eyebrow={s?.insights_eyebrow}
                heading={s?.insights_heading}
                subheading={s?.insights_subheading}
              />
              <Link
                to="/insights"
                className="group font-body text-sm text-ember font-medium inline-flex items-center gap-2 hover:underline shrink-0 mt-2 md:mt-0"
              >
                All insights <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mt-8 sm:mt-12">
              {insightsQ.isPending
                ? <Spinner label="Loading insights" className="min-h-[200px] md:col-span-3" />
                : insights.slice(0, 3).map((post, idx) => (
                    <Block key={post.slug ?? post.id ?? idx} className="h-full">
                      <div className="h-full hover:-translate-y-1 transition-transform duration-200">
                        <Link
                          to={`/insights/${post.slug || post.id}`}
                          className="flex h-full flex-col justify-between bg-paper dark:bg-[#1A1A16] border border-[#E0DAD0] dark:border-olive/20 rounded-[4px] p-5 hover:border-olive transition-colors duration-200"
                        >
                          <div>
                            <span className="inline-block bg-forest text-cream text-xs rounded-[4px] px-2 py-0.5 font-body">
                              {post.category || "General"}
                            </span>
                            <h3 className="font-display text-[18px] sm:text-[20px] text-ink dark:text-cream mt-3 leading-snug">
                              {post.title}
                            </h3>
                            <p className="font-body text-[13px] text-[#4A4A4A] dark:text-cream/60 mt-2 leading-relaxed line-clamp-3">
                              {post.excerpt || post.description || post.summary}
                            </p>
                          </div>
                          <p className="font-body text-[11px] sm:text-[12px] text-[#9A9A9A] mt-4">
                            {post.created_at
                              ? new Date(post.created_at).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })
                              : ""}{" "}
                            {post.read_time ? `· ${post.read_time}` : ""}
                          </p>
                        </Link>
                      </div>
                    </Block>
                  ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      {settingsLoading ? (
        <section className="relative bg-[#F7F4ED] dark:bg-[#0F0F0C] py-16 sm:py-20 md:py-28 overflow-hidden">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center gap-4">
            <Skel className="h-12 w-full max-w-xl" />
            <Skel className="h-5 w-full max-w-lg" />
          </div>
        </section>
      ) : s?.cta_heading ? (
        <section className={`relative bg-[#F7F4ED] dark:bg-[#0F0F0C] py-16 sm:py-20 md:py-28 overflow-hidden ${DEFER}`}>
          <BoxGridBackdrop className="opacity-40" />
          <Block className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-display text-[30px] sm:text-[42px] md:text-[54px] text-forest dark:text-olive leading-tight">
              {s.cta_heading}
            </h2>
            {s.cta_subtext ? (
              <p className="font-body text-base sm:text-lg text-black/70 dark:text-cream/70 mt-4 sm:mt-5 max-w-2xl mx-auto">
                {s.cta_subtext}
              </p>
            ) : null}
            {s.cta_button_text ? (
              <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8 sm:mt-10">
                <CtaLink
                  to={s.cta_button_link}
                  className="w-full sm:w-auto text-center bg-ember text-snow px-8 py-3.5 text-sm font-body font-bold rounded-[4px] hover:opacity-90 transition-all hover:-translate-y-0.5 hover:shadow-lg inline-block"
                >
                  {s.cta_button_text}
                </CtaLink>
              </div>
            ) : null}
          </Block>
        </section>
      ) : null}
    </main>
  );
};

export default Index;