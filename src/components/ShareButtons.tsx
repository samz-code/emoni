import { useEffect, useRef, useState } from "react";
import { AtSign, ClipboardCheck, ClipboardCopy, Forward } from "lucide-react";
import { FaFacebookF, FaLinkedinIn, FaRedditAlien, FaTelegram, FaWhatsapp, FaXTwitter } from "react-icons/fa6";

type ShareButtonsProps = { url: string; title: string };

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
};

const itemClass =
  "flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-snow px-1 py-2 font-body text-xs text-ink transition-colors hover:border-olive focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const badgeClass = "flex h-9 w-9 items-center justify-center rounded-full text-white";

const ShareButtons = ({ url, title }: ShareButtonsProps) => {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number>();
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    setStatus("idle");
    return () => window.clearTimeout(timer.current);
  }, [url]);

  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const networks = [
    { name: "WhatsApp", Icon: FaWhatsapp, color: "#128C7E", href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
    { name: "Facebook", Icon: FaFacebookF, color: "#1877F2", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "X", Icon: FaXTwitter, color: "#000000", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { name: "LinkedIn", Icon: FaLinkedinIn, color: "#0A66C2", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: "Telegram", Icon: FaTelegram, color: "#229ED9", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { name: "Reddit", Icon: FaRedditAlien, color: "#FF4500", href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
  ];

  const handleCopy = async () => {
    const ok = await copyText(url);
    setStatus(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    if (ok) timer.current = window.setTimeout(() => setStatus("idle"), 2000);
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      // AbortError means the reader closed the share sheet.
      if (error instanceof Error && error.name === "AbortError") return;
      await handleCopy();
    }
  };

  return (
    <section aria-labelledby="share-heading" className="mt-10 border-t border-border pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="share-heading" className="font-display text-xl text-ink">Share this article</h2>
        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-forest px-5 font-body text-sm text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            <Forward size={18} aria-hidden="true" /> Share
          </button>
        )}
      </div>

      <ul className="grid list-none grid-cols-4 gap-2 p-0 sm:grid-cols-8">
        {networks.map(({ name, Icon, color, href }) => (
          <li key={name} className="min-w-0">
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`} className={itemClass}>
              <span className={badgeClass} style={{ backgroundColor: color }}>
                <Icon size={18} aria-hidden="true" />
              </span>
              {name}
            </a>
          </li>
        ))}
        <li className="min-w-0">
          <a href={`mailto:?subject=${t}&body=${u}`} aria-label="Share by email" className={itemClass}>
            <span className={`${badgeClass} bg-ember`}><AtSign size={18} aria-hidden="true" /></span>
            Email
          </a>
        </li>
        <li className="min-w-0">
          <button type="button" onClick={() => void handleCopy()} className={`${itemClass} w-full`}>
            <span className={`${badgeClass} bg-forest`}>
              {status === "copied" ? <ClipboardCheck size={18} aria-hidden="true" /> : <ClipboardCopy size={18} aria-hidden="true" />}
            </span>
            <span aria-live="polite">{status === "copied" ? "Copied" : "Copy link"}</span>
          </button>
        </li>
      </ul>

      {status === "failed" && (
        <label className="mt-3 block font-body text-sm text-ink">
          Copying is blocked. Press and hold the link to copy it.
          <input
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 w-full rounded border border-border bg-snow p-2 text-base"
          />
        </label>
      )}
    </section>
  );
};

export default ShareButtons;