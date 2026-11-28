import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Backpack, Cast, Compass, Flag, Hammer, Hourglass, LoaderPinwheel,
  MessagesSquare, Mountain, MoveRight, MoveUpRight, Package, PencilRuler, Route, Shapes, Sprout, Stamp,
  Sunrise,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import SEO, { SITE_URL } from "@/components/SEO";
import Breadcrumbs, { breadcrumbSchema, type Crumb } from "@/components/detail/Breadcrumbs";
import FaqAccordion, { faqSchema, type FaqItem } from "@/components/detail/FaqAccordion";
import { asList, formatUsd, resolveIcon, toNumber, truncate } from "@/lib/detail";
import { applicableOffer, formatPrice, quotePrice, useOffers } from "@/lib/servicePricing";

interface CourseRow {
  id: string;
  name: string;
  category?: string | null;
  icon?: string | null;
  description?: string | null;
  long_description?: string | null;
  banner_url?: string | null;
  gallery_urls?: unknown;
  audience?: string | null;
  level?: string | null;
  format?: string | null;
  duration?: string | null;
  start_date?: string | null;
  price?: number | string | null;
  status?: string | null;
  highlights?: unknown;
  curriculum?: unknown;
  tools?: unknown;
  requirements?: unknown;
  bonuses?: unknown;
  faqs?: unknown;
  certificate?: boolean | null;
  live_support?: boolean | null;
  project_count?: number | string | null;
}

type CourseTeaser = Pick<
  CourseRow,
  "id" | "name" | "category" | "icon" | "description" | "duration" | "price"
>;

const STATUS: Record<string, { label: string; cta: string; dot: string; availability: string }> = {
  enrolling: {
    label: "Enrolling now",
    cta: "Enroll now",
    dot: "bg-emerald-400",
    availability: "https://schema.org/InStock",
  },
  waitlist: {
    label: "Waitlist open",
    cta: "Join the waitlist",
    dot: "bg-amber-400",
    availability: "https://schema.org/PreOrder",
  },
  update: {
    label: "Opening soon",
    cta: "Notify me",
    dot: "bg-sky-400",
    availability: "https://schema.org/PreOrder",
  },
};

/** Course icon from the admin value. Sparkle and wand icons are always swapped out. */
const courseIcon = (name?: string | null) => {
  const resolved = resolveIcon(name);
  const label = `${name ?? ""} ${(resolved as { displayName?: string }).displayName ?? ""}`;
  return /sparkle|wand|✨/i.test(label) ? PencilRuler : resolved;
};

// "Week 1: Title. Rest of text" -> bold label + normal text
const LABEL = /^((?:week|module|step|phase|day|part|stage)\s+\d+\s*:[^.\n]*\.?)\s*([\s\S]*)$/i;
const BULLET = /^\s*(?:[-•*✓✔]\s+)/;

const splitParagraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** Luggage-tag shaped price badge (takes pre-formatted strings, so it works with USD). */
function PriceTag({
  original,
  price,
  text,
  label = "Course fee",
}: {
  original?: string | null;
  price?: string | null;
  text?: string;
  label?: string;
}) {
  const hasPrice = Boolean(price);
  return (
    <div
      className="relative inline-block"
      aria-label={hasPrice ? `${label}: ${price}` : text || "Price on request"}
    >
      <div className="bg-ember py-3 pl-9 pr-6 text-white [clip-path:polygon(20px_0,100%_0,100%_100%,20px_100%,0_50%)]">
        <span className="block font-body text-[11px] font-bold uppercase leading-none tracking-[0.18em] text-white/85">
          {hasPrice ? label : "Pricing"}
        </span>
        {original ? (
          <span className="mt-1.5 block font-body text-sm leading-none text-white/75 line-through">
            {original}
          </span>
        ) : null}
        <span className="mt-1.5 block whitespace-nowrap font-display text-3xl leading-none">
          {hasPrice ? price : text || "On request"}
        </span>
      </div>
      <span
        className="absolute left-[9px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-forest"
        aria-hidden="true"
      />
    </div>
  );
}

/**
 * Renders a long description:
 * - "Week 1: Title." style openings are bolded
 * - short single-line paragraphs without a full stop become sub-headings
 * - paragraphs where every line starts with -, • or * become bullet lists
 */
function RichParagraphs({ text }: { text: string }) {
  return (
    <>
      {splitParagraphs(text).map((paragraph, index) => {
        const lines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);

        if (lines.length > 0 && lines.every((l) => BULLET.test(l))) {
          return (
            <ul key={index} className="space-y-2">
              {lines.map((line, i) => (
                <li key={i} className="flex gap-3 font-body text-base leading-relaxed text-ink/85">
                  <Sprout size={18} aria-hidden="true" className="mt-1 shrink-0 text-ember" />
                  <span className="min-w-0 break-words">{line.replace(BULLET, "")}</span>
                </li>
              ))}
            </ul>
          );
        }

        const match = paragraph.match(LABEL);
        if (match) {
          return (
            <p
              key={index}
              className="whitespace-pre-line break-words font-body text-base leading-relaxed text-ink/85"
            >
              <strong className="font-semibold text-ink">{match[1]}</strong>
              {match[2] ? ` ${match[2]}` : ""}
            </p>
          );
        }

        if (lines.length === 1 && paragraph.length <= 70 && !/[.!?]$/.test(paragraph)) {
          return (
            <h3 key={index} className="pt-2 font-display text-xl text-ink">
              {paragraph}
            </h3>
          );
        }

        return (
          <p
            key={index}
            className="whitespace-pre-line break-words font-body text-base leading-relaxed text-ink/85"
          >
            {paragraph}
          </p>
        );
      })}
    </>
  );
}

/**
 * Renders a curriculum module description, one marker per line.
 * Lines starting with "Project N:" are bold.
 */
function ModuleLines({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(BULLET, "").trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  return (
    <ul className="mt-3 space-y-2">
      {lines.map((line, i) => {
        const isProject = /^project\s*\d*\s*:/i.test(line);
        const LineIcon = isProject ? Flag : Sprout;
        return (
          <li
            key={i}
            className={`flex gap-2.5 font-body text-sm leading-relaxed sm:text-base ${
              isProject ? "font-semibold text-ink" : "text-ink/75"
            }`}
          >
            <LineIcon
              size={17}
              aria-hidden="true"
              className={`mt-0.5 shrink-0 ${isProject ? "text-forest" : "text-ember"}`}
            />
            <span className="min-w-0 break-words">{line}</span>
          </li>
        );
      })}
    </ul>
  );
}

const hasText = (text: string) => text.trim().length > 0;

const readModules = (value: unknown): { title: string; description: string }[] =>
  Array.isArray(value)
    ? value
        .map((m: any) => ({
          title: String(m?.title ?? "").trim(),
          description: String(m?.description ?? "").trim(),
        }))
        .filter((m) => m.title)
    : [];

const readFaqs = (value: unknown): FaqItem[] =>
  Array.isArray(value)
    ? (value
        .map((f: any) => ({
          question: String(f?.question ?? "").trim(),
          answer: String(f?.answer ?? "").trim(),
        }))
        .filter((f) => f.question && f.answer) as FaqItem[])
    : [];

const CourseDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { data: offers = [], error: offersError } = useOffers();
  const [failedBanner, setFailedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (offersError) console.error("Could not load course offers:", offersError);
  }, [offersError]);

  const {
    data: course,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["course-detail", id],
    enabled: Boolean(id),
    staleTime: 60_000,
    retry: 1,
    queryFn: async (): Promise<CourseRow | null> => {
      const { data, error: fetchError } = await supabase
        .from("courses")
        .select("*")
        .eq("id", id as string)
        .eq("published", true)
        .maybeSingle();
      if (fetchError) throw fetchError;
      return (data as CourseRow | null) ?? null;
    },
  });

  const { data: related = [] } = useQuery({
    queryKey: ["course-related", id, course?.category],
    enabled: Boolean(course),
    staleTime: 60_000,
    queryFn: async (): Promise<CourseTeaser[]> => {
      const { data, error: fetchError } = await supabase
        .from("courses")
        .select("id,name,category,icon,description,duration,price")
        .eq("published", true)
        .neq("id", id as string)
        .order("sort_order", { ascending: true })
        .limit(12);
      if (fetchError) throw fetchError;
      const rows = (data ?? []) as CourseTeaser[];
      const same = rows.filter((row) => row.category === course?.category);
      const others = rows.filter((row) => row.category !== course?.category);
      return [...same, ...others].slice(0, 3);
    },
  });

  if (isLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper py-32">
        <LoaderPinwheel size={36} className="mb-4 animate-spin text-ember" aria-hidden="true" />
        <p className="font-body text-sm text-ink/60">Loading course…</p>
      </main>
    );
  }

  if (error || !course) {
    return (
      <>
        <SEO
          title="Course not found | Samuel A. Emoni"
          description="This course could not be found."
          noindex
        />
        <main className="min-h-[70vh] bg-paper px-4 py-24 text-center">
          <h1 className="font-display text-3xl text-ink sm:text-4xl">Course not found</h1>
          <p className="mx-auto mt-3 max-w-md font-body text-ink/65">
            {error
              ? "The course could not be loaded. Please try again later."
              : "This course is unavailable or has not been published yet."}
          </p>
          <Link
            to="/courses"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest px-5 font-body text-sm font-semibold text-forest transition-colors hover:bg-forest hover:text-cream"
          >
            Browse all courses
          </Link>
        </main>
      </>
    );
  }

  // ---- Derived content (all editable from the admin panel) ----
  const status = STATUS[course.status || "enrolling"] ?? STATUS.enrolling;
  const Icon = courseIcon(course.icon);
  const highlights = asList(course.highlights);
  const tools = asList(course.tools);
  const requirements = asList(course.requirements);
  const bonuses = asList(course.bonuses);
  const gallery = asList(course.gallery_urls);
  const modules = readModules(course.curriculum);
  const customFaqs = readFaqs(course.faqs);
  const priceNumber = toNumber(course.price);
  const appliedOffer = applicableOffer(offers, { type: "course", id: course.id, currency: "USD" });
  const priceQuote = priceNumber > 0 ? quotePrice(priceNumber, appliedOffer) : null;
  const priceLabel = priceQuote ? formatPrice(priceQuote.discounted, "USD") : formatUsd(course.price);
  const projectCount = toNumber(course.project_count);
  const description = (course.description || "").trim();
  const longDescription = (course.long_description || "").trim();
  const banner = (course.banner_url || "").trim();
  const showBanner = banner !== "" && failedBanner !== banner;
  const path = `/courses/${course.id}`;
  const url = `${SITE_URL}${path}`;
  const contactHref = `/contact?course=${encodeURIComponent(course.id)}`;

  const facts = [
    course.duration && { icon: Hourglass, label: "Duration", value: course.duration },
    course.level && { icon: Mountain, label: "Level", value: course.level },
    course.format && { icon: Cast, label: "Format", value: course.format },
    course.start_date && { icon: Sunrise, label: "Next start", value: course.start_date },
    projectCount > 0 && {
      icon: Shapes,
      label: "Practice",
      value: `${projectCount} hands-on project${projectCount === 1 ? "" : "s"}`,
    },
    course.certificate && { icon: Stamp, label: "Credential", value: "Certificate of completion" },
    course.live_support && { icon: MessagesSquare, label: "Support", value: "Live support & cohort sessions" },
  ].filter(Boolean) as { icon: typeof Hourglass; label: string; value: string }[];

  const crumbs: Crumb[] = [
    { label: "Home", to: "/" },
    { label: "Courses", to: "/courses" },
    { label: course.name },
  ];

  const generatedFaqs: FaqItem[] = [
    (description || longDescription) && {
      question: `What will I learn in ${course.name}?`,
      answer: highlights.length
        ? `${description || truncate(longDescription, 300)}\n\nYou get: ${highlights.join("; ")}.`
        : description || truncate(longDescription, 300),
    },
    course.duration && {
      question: `How long is ${course.name}?`,
      answer: `${course.name} runs for ${course.duration}.`,
    },
    course.audience && {
      question: `Who is ${course.name} for?`,
      answer: course.audience,
    },
    requirements.length > 0 && {
      question: `What do I need to take ${course.name}?`,
      answer: `You need:\n${requirements.map((r) => `• ${r}`).join("\n")}`,
    },
    {
      question: `How much does ${course.name} cost?`,
      answer: priceNumber > 0
        ? `${course.name} costs ${priceLabel} (USD). Contact Samuel Emoni to confirm current intake dates and payment options.`
        : "Pricing is shared on request. Contact Samuel Emoni for current rates and intake dates.",
    },
    tools.length > 0 && {
      question: `Which tools are used in ${course.name}?`,
      answer: `You will work with ${tools.join(", ")}.`,
    },
    {
      question: `Do I get a certificate or live support?`,
      answer: [
        course.certificate
          ? "Yes, you receive a certificate on completion."
          : "A certificate is not included with this course.",
        course.live_support
          ? "Live support and cohort sessions are included."
          : "Live sessions are not included; learning is self-directed with course materials.",
      ].join(" "),
    },
  ].filter(Boolean) as FaqItem[];

  // Custom FAQs from the admin come first; skip generated ones with the same question.
  const customQuestions = new Set(customFaqs.map((f) => f.question.toLowerCase()));
  const faqs: FaqItem[] = [
    ...customFaqs,
    ...generatedFaqs.filter((f) => !customQuestions.has(f.question.toLowerCase())),
  ];

  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${url}#course`,
    name: course.name,
    description: truncate(longDescription || description, 300) || course.name,
    url,
    image: banner || undefined,
    inLanguage: "en",
    educationalLevel: course.level || course.audience || undefined,
    teaches: highlights.length ? highlights : undefined,
    provider: {
      "@type": "Organization",
      name: "Emoni Digital Solutions",
      url: SITE_URL,
    },
    instructor: { "@type": "Person", name: "Samuel A. Emoni", url: SITE_URL },
    offers:
      priceNumber > 0
        ? {
            "@type": "Offer",
            price: priceQuote?.discounted ?? priceNumber,
            priceCurrency: "USD",
            availability: status.availability,
            url,
            category: "Paid",
          }
        : undefined,
  };

  return (
    <>
      <SEO
        title={`${course.name} | Course by Samuel A. Emoni`}
        description={
          truncate(description || longDescription, 155) ||
          `Learn ${course.name} with practical, project-based training from Samuel A. Emoni.`
        }
        canonical={path}
        type="website"
        keywords={[course.name, course.category, "course Kenya", "online course Africa"]
          .filter(Boolean)
          .join(", ")}
        schema={[courseSchema, breadcrumbSchema(crumbs, path), ...(faqs.length ? [faqSchema(faqs)] : [])]}
      />

      <main className="bg-paper">
        {/* ============ HERO ============ */}
        <section className="patterned-surface relative overflow-hidden bg-forest text-cream">
          <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 lg:px-8 lg:pb-10">
            <Breadcrumbs items={crumbs} dark />

            <div
              className={`mt-6 grid gap-6 lg:items-center lg:gap-10 ${
                showBanner ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]" : ""
              }`}
            >
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="min-w-0"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {course.category && (
                    <span className="rounded bg-ember px-2.5 py-1 font-body text-xs font-semibold text-cream">
                      {course.category}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-2 rounded bg-cream/10 px-2.5 py-1 font-body text-xs text-cream">
                    <span className={`h-2 w-2 rounded-full ${status.dot}`} aria-hidden="true" />
                    {status.label}
                  </span>
                </div>

                <h1 className="mt-4 break-words font-display text-3xl leading-[1.1] sm:text-4xl lg:text-[44px]">
                  {course.name}
                </h1>

                {description && (
                  <p className="mt-4 max-w-2xl whitespace-pre-line break-words font-body text-base leading-relaxed text-cream/80">
                    {description}
                  </p>
                )}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link
                    to={contactHref}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-olive px-6 py-2.5 font-body text-sm font-semibold text-ink transition-colors hover:bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
                  >
                    {status.cta} <MoveUpRight size={16} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-cream/40 px-6 py-2.5 font-body text-sm font-semibold text-cream transition-colors hover:bg-cream/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
                  >
                    Ask a question
                  </Link>
                </div>
              </motion.div>

              {showBanner && (
                <motion.img
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.1 }}
                  src={banner}
                  alt={course.name}
                  decoding="async"
                  onError={() => setFailedBanner(banner)}
                  className="aspect-[16/9] w-full rounded-2xl border border-cream/15 object-cover lg:max-h-[270px]"
                />
              )}
            </div>
          </div>
        </section>

        {/* ============ BODY ============ */}
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            {/* Summary: first on mobile, sticky right column on desktop */}
            <aside
              aria-label="Course summary"
              className="rounded-2xl border border-border bg-snow p-5 lg:sticky lg:top-24 lg:order-2 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-forest text-cream">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <PriceTag
                  original={priceQuote?.savings ? formatPrice(priceQuote.original, "USD") : null}
                  price={priceNumber > 0 ? priceLabel : null}
                  text="On request"
                />
              </div>

              {priceQuote?.savings ? (
                <p className="mt-3 font-body text-sm font-semibold text-ember">
                  {appliedOffer?.title || `${appliedOffer?.discount_value}% offer`}
                </p>
              ) : null}

              {facts.length > 0 && (
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4">
                  {facts.map(({ icon: FactIcon, label, value }) => (
                    <div key={label} className="flex min-w-0 items-start gap-2.5">
                      <FactIcon size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-ember" />
                      <div className="min-w-0">
                        <dt className="font-body text-[11px] uppercase tracking-wider text-ink/55">{label}</dt>
                        <dd className="break-words font-body text-sm font-semibold text-ink">{value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}

              <Link
                to={contactHref}
                className="mt-5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 font-body text-sm font-semibold text-cream transition-colors hover:bg-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              >
                {status.cta} <MoveUpRight size={16} aria-hidden="true" />
              </Link>
            </aside>

            <div className="min-w-0 space-y-10 lg:order-1">
              {hasText(longDescription) && (
                <section aria-labelledby="course-about">
                  <p className="font-body text-xs font-semibold uppercase tracking-[0.16em] text-ember">About this course</p>
                  <h2 id="course-about" className="mt-2 font-display text-2xl text-ink sm:text-3xl">
                    What the course covers
                  </h2>
                  <div className="mt-4 space-y-4">
                    <RichParagraphs text={longDescription} />
                  </div>
                </section>
              )}

              {highlights.length > 0 && (
                <section aria-labelledby="course-highlights">
                  <p className="font-body text-xs font-semibold uppercase tracking-[0.16em] text-ember">What you get</p>
                  <h2 id="course-highlights" className="mt-2 font-display text-2xl text-ink sm:text-3xl">
                    Everything included in this course
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {highlights.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="flex gap-3 rounded-xl border border-border bg-snow p-4 font-body text-sm text-ink/85 sm:text-base"
                      >
                        <Sprout size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-ember" />
                        <span className="min-w-0 break-words">{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {modules.length > 0 && (
                <section aria-labelledby="course-curriculum">
                  <p className="font-body text-xs font-semibold uppercase tracking-[0.16em] text-ember">Curriculum</p>
                  <h2 id="course-curriculum" className="mt-2 flex items-center gap-3 font-display text-2xl text-ink sm:text-3xl">
                    <Route size={26} aria-hidden="true" className="text-ember" />
                    {modules.length} module{modules.length === 1 ? "" : "s"}, step by step
                  </h2>
                  <ol className="mt-4 space-y-3">
                    {modules.map((module, index) => (
                      <li
                        key={`${module.title}-${index}`}
                        className="flex gap-4 rounded-2xl border border-border bg-snow p-4 sm:p-5"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest font-display text-lg text-cream">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <h3 className="break-words font-display text-lg text-ink sm:text-xl">{module.title}</h3>
                          {module.description && <ModuleLines text={module.description} />}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {(tools.length > 0 || course.audience) && (
                <div className="grid gap-6 md:grid-cols-2">
                  {tools.length > 0 && (
                    <section aria-labelledby="course-tools" className="rounded-2xl border border-border bg-snow p-5 sm:p-6">
                      <h2 id="course-tools" className="flex items-center gap-2 font-display text-xl text-ink">
                        <Hammer size={20} aria-hidden="true" className="text-ember" /> Tools you will use
                      </h2>
                      <ul className="mt-5 flex flex-wrap gap-2">
                        {tools.map((tool, index) => (
                          <li
                            key={`${tool}-${index}`}
                            className="rounded-full border border-border bg-paper px-3.5 py-1.5 font-body text-sm text-ink"
                          >
                            {tool}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {course.audience && (
                    <section aria-labelledby="course-audience" className="rounded-2xl border border-border bg-snow p-5 sm:p-6">
                      <h2 id="course-audience" className="flex items-center gap-2 font-display text-xl text-ink">
                        <Compass size={20} aria-hidden="true" className="text-ember" /> Who it is for
                      </h2>
                      <p className="mt-5 break-words font-body text-base leading-relaxed text-ink/80">
                        {course.audience}
                      </p>
                    </section>
                  )}
                </div>
              )}

              {requirements.length > 0 && (
                <section aria-labelledby="course-requirements" className="rounded-2xl border border-border bg-snow p-5 sm:p-6">
                  <h2 id="course-requirements" className="flex items-center gap-2 font-display text-xl text-ink">
                    <Backpack size={20} aria-hidden="true" className="text-ember" /> Requirements
                  </h2>
                  <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                    {requirements.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="flex gap-3 font-body text-sm text-ink/85 sm:text-base"
                      >
                        <Sprout size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-forest" />
                        <span className="min-w-0 break-words">{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {gallery.length > 0 && (
                <section aria-labelledby="course-gallery">
                  <h2 id="course-gallery" className="font-display text-2xl text-ink sm:text-3xl">
                    Course gallery
                  </h2>
                  <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                    {gallery.map((src, index) => (
                      <li key={`${src}-${index}`} className="overflow-hidden rounded-xl border border-border bg-snow">
                        <img
                          src={src}
                          alt={`${course.name} preview ${index + 1}`}
                          loading="lazy"
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {bonuses.length > 0 && (
                <section aria-labelledby="course-bonuses" className="patterned-surface rounded-2xl bg-forest p-5 text-cream sm:p-6">
                  <h2 id="course-bonuses" className="flex items-center gap-3 font-display text-2xl sm:text-3xl">
                    <Package size={26} aria-hidden="true" className="text-olive" /> Bonuses included
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {bonuses.map((bonus, index) => (
                      <li
                        key={`${bonus}-${index}`}
                        className="flex gap-3 rounded-xl border border-cream/15 bg-cream/5 p-4 font-body text-sm sm:text-base"
                      >
                        <Sprout size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-olive" />
                        <span className="min-w-0 break-words">{bonus}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <FaqAccordion items={faqs} />
            </div>
          </div>

          {related.length > 0 && (
            <section aria-labelledby="course-related">
              <h2 id="course-related" className="font-display text-2xl text-ink sm:text-3xl">
                More courses you may like
              </h2>
              <ul className="mt-4 grid gap-4 md:grid-cols-3">
                {related.map((item) => {
                  const RelatedIcon = courseIcon(item.icon);
                  const relatedNumber = toNumber(item.price);
                  const relatedOffer = applicableOffer(offers, { type: "course", id: item.id, currency: "USD" });
                  const relatedPrice = relatedNumber > 0
                    ? formatPrice(quotePrice(relatedNumber, relatedOffer).discounted, "USD")
                    : formatUsd(item.price);
                  return (
                    <li key={item.id}>
                      <Link
                        to={`/courses/${item.id}`}
                        className="group flex h-full flex-col rounded-2xl border border-border bg-snow p-6 transition-colors hover:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest text-cream">
                          <RelatedIcon size={20} aria-hidden="true" />
                        </span>
                        {item.category && (
                          <span className="mt-4 font-body text-xs font-semibold uppercase tracking-wider text-ember">
                            {item.category}
                          </span>
                        )}
                        <h3 className="mt-1 font-display text-lg text-ink transition-colors group-hover:text-ember">
                          {item.name}
                        </h3>
                        {item.description && (
                          <p className="mt-2 line-clamp-3 font-body text-sm text-ink/65">{item.description}</p>
                        )}
                        <span className="mt-auto flex items-center justify-between pt-5 font-body text-sm">
                          <span className="text-ink/55">
                            {[item.duration, relatedPrice].filter(Boolean).join(" · ")}
                          </span>
                          <MoveRight
                            size={16}
                            aria-hidden="true"
                            className="text-forest transition-transform group-hover:translate-x-1"
                          />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Final CTA */}
          <section
            aria-labelledby="course-cta"
            className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-forest px-6 py-7 text-cream sm:flex-row sm:items-center sm:px-8"
          >
            <div className="max-w-2xl">
              <p className="font-body text-xs font-semibold uppercase tracking-[0.16em] text-cream/70">
                Ready when you are
              </p>
              <h2 id="course-cta" className="mt-2 font-display text-2xl leading-tight sm:text-3xl">
                Start learning {course.name}
              </h2>
              <p className="mt-3 font-body text-sm leading-relaxed text-cream/80">
                Questions about intake dates, payment or fit? Send a message and I will reply personally.
              </p>
            </div>
            <Link
              to={contactHref}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-olive px-6 py-3 font-body text-sm font-semibold text-ink transition-colors hover:bg-cream hover:text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              {status.cta} <MoveUpRight size={16} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </main>
    </>
  );
};

export default CourseDetail;