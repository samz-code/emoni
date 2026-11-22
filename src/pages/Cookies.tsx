import { Link } from "react-router-dom";
import { openCookieSettings } from "@/components/CookieConsent";

// Update this by hand whenever the policy changes.
const LAST_UPDATED = "22 November 2026";

const CATEGORIES = [
  {
    title: "Strictly necessary",
    body: "Keep the site secure and working, and remember your cookie choice. These cannot be switched off.",
  },
  {
    title: "Functional",
    body: "With your permission, remember small choices such as a popup you have dismissed.",
  },
  {
    title: "Analytics",
    body: "With your permission, give us anonymous statistics on how the site is used so we can improve it.",
  },
  {
    title: "Marketing",
    body: "With your permission, help show relevant content and measure how our campaigns perform.",
  },
];

export default function Cookies() {
  return (
    <main className="min-h-screen bg-[#FBF9F5] px-6 pb-24 pt-32">
      <div className="mx-auto max-w-2xl font-body text-[#524646]">
        <h1 className="font-display text-4xl tracking-tight text-[#1A1A16]">Cookie Policy</h1>
        <p className="mt-2 text-sm text-[#524646]/60">Last updated {LAST_UPDATED}</p>

        <p className="mt-8 text-lg leading-relaxed">
          Cookies, and similar tools such as local storage, are small files kept on your device. We use them to run the
          site, remember your preferences and understand how it is used.
        </p>

        <div className="mt-12 border-t border-[#E8E2D6]">
          {CATEGORIES.map((c) => (
            <div
              key={c.title}
              className="grid gap-1 border-b border-[#E8E2D6] py-5 sm:grid-cols-[180px_1fr] sm:gap-8"
            >
              <h2 className="font-display text-lg text-[#1A1A16]">{c.title}</h2>
              <p className="text-[15px] leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-12 leading-relaxed">
          You can change your consent at any time, or block and delete cookies in your browser settings, though parts of
          the site may then stop working properly.
        </p>
        <button
          type="button"
          onClick={openCookieSettings}
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#007979] px-5 text-sm font-medium text-[#FFE2AF] transition-colors hover:bg-[#24B1B1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007979]"
        >
          Change cookie settings
        </button>

        <p className="mt-12 text-sm leading-relaxed text-[#524646]/70">
          Questions? Read our{" "}
          <Link to="/privacy" className="text-[#007979] underline underline-offset-2">
            Privacy Policy
          </Link>{" "}
          or{" "}
          <Link to="/contact" className="text-[#007979] underline underline-offset-2">
            contact us
          </Link>
          .
        </p>
      </div>
    </main>
  );
}