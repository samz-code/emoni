import { useEffect, useState, type ElementType } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { FaWhatsapp } from "react-icons/fa";
import { Compass, Headset, Hourglass, Inbox, MoveRight, MoveUpRight } from "lucide-react";
import ContactForm from "@/components/ContactForm";
import FaqAccordion, { faqSchema, type FaqItem } from "@/components/detail/FaqAccordion";

// ─── Contact details ─────────────────────────────────────────────────────────
const PHONE_DISPLAY = "+254 727 492 545";
const PHONE_TEL = "+254727492545";
const WHATSAPP_NUMBER = "254727492545";
const EMAIL = "emonisamuel54@gmail.com";
const WHATSAPP_HREF = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hello Samuel, I'd like to talk about a project."
)}`;

// Working hours in EAT (UTC+3) — used for the online/offline badge and the hours list
const workingHours: Record<number, { open: number; close: number }> = {
  0: { open: 14, close: 20 }, // Sunday
  1: { open: 8, close: 22 },
  2: { open: 8, close: 22 },
  3: { open: 8, close: 22 },
  4: { open: 8, close: 22 },
  5: { open: 8, close: 22 },
  6: { open: 8, close: 22 },
};
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const pad = (n: number) => String(n).padStart(2, "0");

// ─── Rotating "What I can do" ────────────────────────────────────────────────
const SKILLS = [
  { title: "Web Development", text: "Fast, secure websites and web apps built to convert." },
  { title: "Graphic Design", text: "Logos, brand identities and print that people remember." },
  { title: "Video Editing", text: "Edits with pace and polish that hold attention." },
  { title: "Digital Marketing", text: "Campaigns that reach the right audience and grow." },
  { title: "Digital Consultancy", text: "Clear strategy to take your business online." },
  { title: "SEO Optimization", text: "Get found on Google with technical and content SEO that lasts." },
  { title: "Tutoring & Training", text: "Hands-on lessons in design, code and marketing, one-on-one or in groups." },
  { title: "UI/UX Design", text: "Clean, intuitive interfaces people enjoy using." },
  { title: "Social Media Management", text: "Consistent content and community care that builds your brand." },
  { title: "Website Care & Support", text: "Hosting, updates and quick fixes so your site stays fast and safe." },
];
const SKILL_INTERVAL = 3200; // ms

const WhatICanDo = () => {
  const [skill, setSkill] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => setSkill((s) => (s + 1) % SKILLS.length), SKILL_INTERVAL);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-forest p-8 text-cream shadow-xl sm:p-10">
      {/* Offset frame */}
      <div
        className="pointer-events-none absolute inset-3 rounded-xl border border-cream/20"
        aria-hidden="true"
      />

      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">What I can do for you</p>

        <div className="relative mt-5 h-[10.5rem] sm:h-[9.5rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={skill}
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -24 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <span className="font-display text-sm font-bold tabular-nums tracking-widest text-cream/60">
                {pad(skill + 1)} / {pad(SKILLS.length)}
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl">
                {SKILLS[skill].title}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-cream/80">{SKILLS[skill].text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1" role="tablist" aria-label="Services">
          {SKILLS.map((item, i) => (
            <button
              key={item.title}
              type="button"
              role="tab"
              aria-selected={i === skill}
              aria-label={item.title}
              onClick={() => setSkill(i)}
              className="group py-2 focus-visible:outline-none"
            >
              <span
                className={`block h-1 rounded-full transition-all duration-500 group-focus-visible:ring-2 group-focus-visible:ring-cream ${
                  i === skill ? "w-8 bg-ember" : "w-4 bg-cream/30 group-hover:bg-cream/60"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── Contact method card ─────────────────────────────────────────────────────
type MethodProps = {
  icon: ElementType; // accepts lucide-react and react-icons components
  title: string;
  text: string;
  hint: string;
  href?: string;
  external?: boolean;
};

const MethodCard = ({ icon: Icon, title, text, hint, href, external }: MethodProps) => {
  const body = (
    <>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest text-cream transition-colors group-hover:bg-ember group-hover:text-ink">
        <Icon size={22} aria-hidden="true" />
      </span>
      <h3 className="mt-5 font-display text-lg text-ink">{title}</h3>
      <p className="mt-1 break-words font-body text-sm font-semibold text-ink/85">{text}</p>
      <p className="mt-2 font-body text-[13px] leading-relaxed text-ink/60">{hint}</p>
      {href && (
        <span className="mt-auto flex items-center gap-1.5 pt-5 font-body text-xs font-bold uppercase tracking-wider text-olive transition-colors group-hover:text-ember">
          {title === "Email" ? "Write to me" : title === "Call" ? "Call now" : "Chat now"}
          <MoveUpRight size={14} aria-hidden="true" />
        </span>
      )}
    </>
  );

  const cls =
    "group flex h-full flex-col rounded-2xl border border-border bg-snow p-6 transition-all duration-300 motion-reduce:transition-none";

  return href ? (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${cls} hover:-translate-y-1 hover:border-ember hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember`}
    >
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
};

// ─── How it works ────────────────────────────────────────────────────────────
const STEPS = [
  { title: "Say hello", text: "Message me on WhatsApp, call, or send the form below. Tell me what you need." },
  { title: "We talk it through", text: "A short, friendly chat to understand your goals, timeline and budget." },
  { title: "You get a clear plan", text: "A simple proposal with the scope, timeline and price, with no surprises." },
  { title: "We build it together", text: "You get regular updates until it is live and you are happy with it." },
];

// ─── FAQ ─────────────────────────────────────────────────────────────────────
const FAQS: FaqItem[] = [
  {
    question: "How quickly will you reply?",
    answer:
      "WhatsApp messages and calls get the fastest response during my working hours. Emails and form messages get a reply within one working day.",
  },
  {
    question: "How does the contact form work?",
    answer:
      "The form prepares an email draft for you. It opens in your email app, you check it and press send. If you prefer, message me on WhatsApp instead.",
  },
  {
    question: "Do you work with clients outside Kenya?",
    answer:
      "Yes. I am based in Nairobi and work remotely with clients worldwide, using East Africa Time (UTC+3) as my working timezone.",
  },
  {
    question: "What should I prepare before reaching out?",
    answer:
      "A short description of what you want to achieve, your ideal timeline and a rough budget if you have one. If you are not sure yet, that is fine. We can work it out together.",
  },
  {
    question: "How much does a project cost?",
    answer:
      "It depends on the scope. Share your idea and I will send a clear quote. There is no pressure to commit.",
  },
  {
    question: "Do you offer tutoring or training?",
    answer:
      "Yes. I teach design, web development and digital marketing, one-on-one or in groups. Mention it in your message or browse the Courses page.",
  },
];

// ─── Page ────────────────────────────────────────────────────────────────────
const Contact = () => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Compute EAT (UTC+3) day & hour regardless of viewer's timezone
  const eatNow = new Date(now.getTime() + (now.getTimezoneOffset() + 180) * 60_000);
  const day = eatNow.getDay();
  const hour = eatNow.getHours() + eatNow.getMinutes() / 60;
  const todayHours = workingHours[day];
  const isOnline = hour >= todayHours.open && hour < todayHours.close;
  const eatTimeLabel = eatNow.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const viewerDiffers = now.getTimezoneOffset() !== -180;
  const viewerTimeLabel = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const canonicalUrl = "https://www.emonisamuel.co.ke/contact";
  const pageTitle = "Contact & Hire | Samuel A. Emoni — Full-Stack Developer";
  const pageDescription =
    "Get in touch with Samuel A. Emoni for software engineering, full-stack web development, dynamic web applications, or digital consulting. Available remotely worldwide.";

  // Dynamic Schema markup for Contact Page
  const contactSchema = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: pageTitle,
    description: pageDescription,
    url: canonicalUrl,
    mainEntity: {
      "@type": "Person",
      name: "Samuel A. Emoni",
      jobTitle: "Full-Stack Software Engineer",
      email: `mailto:${EMAIL}`,
      telephone: PHONE_TEL,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Nairobi",
        addressCountry: "KE",
      },
      url: "https://www.emonisamuel.co.ke",
    },
  };

  return (
    <>
      <Helmet>
        {/* Core Meta Tags */}
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <link rel="canonical" href={canonicalUrl} />

        {/* Open Graph Tags */}
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content="https://www.emonisamuel.co.ke/og-image.jpg" />

        {/* Twitter Card Tags */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={pageDescription} />
        <meta name="twitter:image" content="https://www.emonisamuel.co.ke/og-image.jpg" />

        {/* Structured Data / Schema */}
        <script type="application/ld+json">{JSON.stringify(contactSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema(FAQS))}</script>
      </Helmet>

      <main className="relative isolate overflow-hidden bg-paper">
        {/* Brand pattern at 5% opacity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[url('/pattern.webp')] bg-[length:360px_360px] bg-repeat opacity-5"
        />

        {/* ============ HERO ============ */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-14 lg:px-8">
            <div className="lg:col-span-7">
              {/* Status badge */}
              <div
                className={`mb-6 inline-flex flex-wrap items-center gap-2 rounded-full border px-4 py-1.5 ${
                  isOnline ? "border-olive bg-olive/10" : "border-border bg-snow"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {isOnline && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-olive opacity-60 motion-reduce:animate-none" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${isOnline ? "bg-olive" : "bg-[#9A9A9A]"}`}
                  />
                </span>
                <span className="font-body text-[12px] font-semibold uppercase tracking-widest text-ink">
                  {isOnline ? "Online now" : "Offline"}
                </span>
                <span className="font-body text-[12px] text-ink/55">· {eatTimeLabel} EAT</span>
              </div>

              <h1 className="max-w-3xl font-display text-[40px] leading-[1.05] text-ink md:text-[56px]">
                Let's build something great together
              </h1>
              <p className="mt-5 max-w-2xl font-body text-lg leading-relaxed text-ink/75">
                Got a project in mind, a broken system to fix, or just need some advice? Pick the way that suits you
                best. {isOnline ? "I'm online right now, so you'll hear back soon." : "I'll reply as soon as I'm back online."}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={WHATSAPP_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 font-body text-sm font-bold text-white transition-colors hover:bg-[#1FB855] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  <FaWhatsapp size={18} aria-hidden="true" /> Chat on WhatsApp
                </a>
                <a
                  href={`tel:${PHONE_TEL}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-ink px-6 font-body text-sm font-bold text-ink transition-colors hover:bg-ink hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                >
                  <Headset size={18} aria-hidden="true" /> Call me
                </a>
                <a
                  href="#send-message"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ember px-6 font-body text-sm font-bold text-ink transition-colors hover:bg-[hsl(var(--tan-dark))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Send a message
                  <MoveRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </a>
              </div>

              <p className="mt-6 font-body text-sm text-ink/60">
                6+ years of real client work · Based in Nairobi · Available remotely worldwide
              </p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-5"
            >
              <WhatICanDo />
            </motion.div>
          </div>
        </section>

        {/* ============ WAYS TO REACH ME ============ */}
        <section aria-labelledby="reach-me" className="pb-20 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-body text-[11px] font-semibold uppercase tracking-widest text-ember">Reach me directly</p>
            <h2 id="reach-me" className="mt-2 font-display text-[30px] leading-tight text-ink">
              A few ways to say hello
            </h2>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <MethodCard
                icon={FaWhatsapp}
                title="WhatsApp"
                text={PHONE_DISPLAY}
                hint="Fastest way to reach me during working hours."
                href={WHATSAPP_HREF}
                external
              />
              <MethodCard
                icon={Headset}
                title="Call"
                text={PHONE_DISPLAY}
                hint="Prefer to talk? Call me during working hours."
                href={`tel:${PHONE_TEL}`}
              />
              <MethodCard
                icon={Inbox}
                title="Email"
                text={EMAIL}
                hint="Best for detailed briefs and files."
                href={`mailto:${EMAIL}`}
              />
              <MethodCard
                icon={Compass}
                title="Location"
                text="Nairobi, Kenya"
                hint="Available remotely worldwide, working in EAT (UTC+3)."
              />
            </div>
          </div>
        </section>

        {/* ============ FORM + HOURS ============ */}
        <section id="send-message" aria-labelledby="send-message-title" className="scroll-mt-24 pb-20 sm:pb-24">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-5"
            >
              <div className="lg:sticky lg:top-28">
                <p className="font-body text-[11px] font-semibold uppercase tracking-widest text-ember">
                  Prefer to write?
                </p>
                <h2 id="send-message-title" className="mt-2 font-display text-[30px] leading-tight text-ink">
                  Tell me about your project
                </h2>
                <p className="mt-3 font-body text-base leading-relaxed text-ink/70">
                  Fill in the form and it prepares an email draft. Check it, then send it from your email app. The more
                  detail you share, the better I can help.
                </p>

                {/* Working hours */}
                <div className="mt-8 rounded-2xl border border-border bg-snow p-6">
                  <h3 className="flex items-center gap-2 font-display text-lg text-ink">
                    <Hourglass size={18} aria-hidden="true" className="text-ember" />
                    Working hours (EAT)
                  </h3>
                  <ul className="mt-4 divide-y divide-border font-body text-sm">
                    {DAY_ORDER.map((d) => {
                      const h = workingHours[d];
                      const today = d === day;
                      return (
                        <li
                          key={d}
                          className={`flex items-center justify-between py-2.5 ${
                            today ? "font-bold text-ink" : "text-ink/70"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {DAY_NAMES[d]}
                            {today && (
                              <span className="rounded-full bg-ember px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink">
                                Today
                              </span>
                            )}
                          </span>
                          <span className="tabular-nums">
                            {pad(h.open)}:00 – {pad(h.close)}:00
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-4 font-body text-xs text-ink/55">
                    Now in Nairobi: {eatTimeLabel}
                    {viewerDiffers ? ` · Your time: ${viewerTimeLabel}` : ""}
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="lg:col-span-7"
            >
              <ContactForm />
            </motion.div>
          </div>
        </section>

        {/* ============ HOW IT WORKS ============ */}
        <section aria-labelledby="how-it-works" className="pb-20 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-body text-[11px] font-semibold uppercase tracking-widest text-ember">Simple process</p>
            <h2 id="how-it-works" className="mt-2 font-display text-[30px] leading-tight text-ink">
              What happens after you reach out
            </h2>

            <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="relative rounded-2xl border border-border bg-snow p-6 pt-8">
                  <span className="absolute -top-4 left-6 flex h-9 min-w-9 items-center justify-center rounded-full bg-forest px-3 font-display text-sm font-bold text-cream">
                    {pad(i + 1)}
                  </span>
                  <h3 className="font-display text-lg text-ink">{step.title}</h3>
                  <p className="mt-2 font-body text-sm leading-relaxed text-ink/70">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section className="pb-20 sm:pb-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <FaqAccordion items={FAQS} />
          </div>
        </section>

        {/* ============ FINAL CTA ============ */}
        <section aria-labelledby="contact-cta" className="pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-forest px-6 py-10 text-cream sm:flex-row sm:items-center sm:px-10 sm:py-12">
              <div className="max-w-xl">
                <p className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-ember">
                  Ready when you are
                </p>
                <h2 id="contact-cta" className="mt-2 font-display text-2xl leading-tight sm:text-3xl">
                  Have an idea? Let's talk about it.
                </h2>
                <p className="mt-3 font-body text-sm leading-relaxed text-cream/80">
                  No pressure and no jargon. Just a friendly conversation about what you need.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto">
                <a
                  href={WHATSAPP_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 font-body text-sm font-bold text-white transition-colors hover:bg-[#1FB855] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
                >
                  <FaWhatsapp size={18} aria-hidden="true" /> Chat on WhatsApp
                </a>
                <a
                  href={`mailto:${EMAIL}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cream/40 px-6 font-body text-sm font-bold text-cream transition-colors hover:bg-cream/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
                >
                  <Inbox size={18} aria-hidden="true" /> Send an email
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
};

export default Contact;