import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { loginWithEmail } from "@/lib/auth";
import { AtSign, Fingerprint, LoaderPinwheel, MoveLeft, MoveRight, OctagonX } from "lucide-react";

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

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const hello = useMemo(greeting, []);
  const [skill, setSkill] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => setSkill((s) => (s + 1) % SKILLS.length), SKILL_INTERVAL);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await loginWithEmail(email, password);
      navigate("/admin");
    } catch (err: any) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex w-full bg-paper font-['Inter',sans-serif] text-ink lg:min-h-[85vh]">
      {/* Left Branding Panel */}
      <div className="relative hidden overflow-hidden bg-ink lg:block lg:w-1/2">
        <img
          src="/laptop.jpg"
          alt="Developer workspace with a laptop and code on screen"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-ink/55" />

        {/* Inset frame */}
        <div
          className="pointer-events-none absolute inset-6 rounded-xl border border-cream/35"
          aria-hidden="true"
        />

        {/* Secure-session pill */}
        <div className="absolute left-12 top-12 inline-flex items-center gap-2.5 rounded-full border border-cream/30 bg-ink/60 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream backdrop-blur-sm">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[hsl(var(--tan))] opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[hsl(var(--tan))]" />
          </span>
          Secure portal
        </div>

        {/* Vertical label */}
        <p
          className="absolute right-12 top-1/2 -translate-y-1/2 text-[11px] font-semibold uppercase tracking-[0.5em] text-cream/60 [writing-mode:vertical-rl]"
          aria-hidden="true"
        >
          Admin access
        </p>

        {/* What I can do — rotating services */}
        <div className="absolute bottom-0 left-0 right-0 p-12 xl:p-16" aria-live="off">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[hsl(var(--tan))]">
            What I can do
          </p>

          <div className="relative mt-4 h-[7.5rem] xl:h-[8.5rem]">
            <AnimatePresence mode="wait">
              <motion.div
                key={skill}
                initial={reduceMotion ? false : { opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -28 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="absolute inset-0"
              >
                <span className="font-display text-sm font-bold tabular-nums tracking-widest text-cream/60">
                  {String(skill + 1).padStart(2, "0")} / {String(SKILLS.length).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-display text-4xl font-bold leading-none tracking-tight text-cream xl:text-5xl">
                  {SKILLS[skill].title}
                </h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-cream/80">{SKILLS[skill].text}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Progress segments */}
          <div className="mt-6 flex gap-2" role="tablist" aria-label="Services">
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
                    i === skill
                      ? "w-8 bg-[hsl(var(--tan))]"
                      : "w-4 bg-cream/30 group-hover:bg-cream/60"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="relative isolate flex w-full items-center justify-center overflow-hidden p-6 sm:p-10 lg:w-1/2 lg:p-14">
        {/* Brand pattern at 5% opacity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[url('/pattern.webp')] bg-[length:360px_360px] bg-repeat opacity-5"
        />

        <div className="relative w-full max-w-lg">
          {/* Offset tan block behind the card */}
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl bg-[hsl(var(--tan))]/30"
          />

          <div className="relative space-y-7 rounded-2xl border border-[hsl(var(--sage))]/40 border-t-4 border-t-[hsl(var(--tan))] bg-white p-8 shadow-xl sm:p-10">
            {/* Loading overlay */}
            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/90"
              >
                <LoaderPinwheel
                  className="h-10 w-10 animate-spin text-[hsl(var(--sage-dark))]"
                  aria-hidden="true"
                />
                <p className="font-display text-sm font-bold tracking-wider text-ink">AUTHENTICATING...</p>
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[hsl(var(--sage-dark))]">
                  {hello}, admin
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold text-ink">PORTAL LOGIN</h2>
                <span className="mt-3 block h-1 w-12 rounded-full bg-[hsl(var(--tan))]" aria-hidden="true" />
                <p className="mt-3 text-sm leading-relaxed text-ink/70">
                  Enter your administrative email and password.
                </p>
              </div>
              <Link
                to="/"
                title="Back to website"
                aria-label="Back to website"
                className="group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/15 text-ink/60 transition-colors hover:border-[hsl(var(--sage))] hover:bg-[hsl(var(--sage-light))]/40 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--sage-dark))]"
              >
                <MoveLeft
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <OctagonX className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold">Authentication Failed</p>
                  <p className="mt-0.5 break-words text-xs text-red-600">{error}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" aria-busy={loading}>
              <div className="space-y-2">
                <label
                  htmlFor="admin-email"
                  className="block font-display text-xs font-bold uppercase tracking-wider text-ink"
                >
                  Email Address
                </label>
                <div className="group relative">
                  <AtSign
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--sage-dark))] transition-colors group-focus-within:text-[hsl(var(--tan-dark))]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="admin@agency.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-paper py-3.5 pl-11 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-[hsl(var(--tan-dark))] focus:ring-2 focus:ring-[hsl(var(--tan))]/30"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="admin-password"
                  className="block font-display text-xs font-bold uppercase tracking-wider text-ink"
                >
                  Password
                </label>
                <div className="group relative">
                  <Fingerprint
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--sage-dark))] transition-colors group-focus-within:text-[hsl(var(--tan-dark))]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-paper py-3.5 pl-11 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-[hsl(var(--tan-dark))] focus:ring-2 focus:ring-[hsl(var(--tan))]/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[hsl(var(--tan))] px-4 py-3 font-display text-base font-bold text-ink shadow-md transition-all hover:-translate-y-0.5 hover:bg-[hsl(var(--tan-dark))] hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transition-none"
              >
                {loading ? (
                  <>
                    <LoaderPinwheel className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>AUTHENTICATING...</span>
                  </>
                ) : (
                  <>
                    <span>SIGN IN TO PORTAL</span>
                    <MoveRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>

            <p className="border-t border-ink/10 pt-5 text-center text-xs text-ink/50">
              Authorised access only
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}