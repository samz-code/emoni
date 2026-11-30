import { type FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderPinwheel } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Comment = { id: string; name: string; body: string; created_at: string };

const NAME_MAX = 60;
const BODY_MAX = 2000;
const PAGE_SIZE = 20;
const fieldClass =
  "mt-1 w-full rounded border border-border bg-snow p-3 font-body text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember";
const buttonClass =
  "min-h-[44px] rounded-full px-5 font-body text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:opacity-60";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

const Comments = ({ slug }: { slug: string }) => {
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: people never see this field
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["insight-comments", slug, limit],
    queryFn: async () => {
      const { data: rows, error: queryError, count } = await supabase
        .from("insight_comments")
        .select("id,name,body,created_at", { count: "exact" })
        .eq("insight_slug", slug)
        .eq("approved", true)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (queryError) throw queryError;
      return { rows: (rows || []) as Comment[], total: count ?? 0 };
    },
    placeholderData: (previous) => previous,
    staleTime: 60_000,
    retry: 1,
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const cleanName = name.trim();
    const cleanBody = body.trim();

    if (cleanName.length < 2) return setMessage({ type: "error", text: "Enter a name with at least 2 characters." });
    if (cleanBody.length < 3) return setMessage({ type: "error", text: "Write a comment with at least 3 characters." });
    if ((cleanBody.match(/https?:\/\/|www\./gi) || []).length > 2) {
      return setMessage({ type: "error", text: "Please include no more than 2 links." });
    }
    if (website) {
      setBody("");
      return setMessage({ type: "ok", text: "Thank you. Your comment has been received." });
    }

    setSending(true);
    setMessage(null);
    try {
      const { error: insertError } = await supabase
        .from("insight_comments")
        .insert({ insight_slug: slug, name: cleanName, body: cleanBody });
      if (insertError) throw insertError;
      setBody("");
      setMessage({ type: "ok", text: "Thank you. Your comment has been posted." });
      void queryClient.invalidateQueries({ queryKey: ["insight-comments", slug] });
    } catch (submitError) {
      console.error("Error posting comment:", submitError);
      const text = (submitError as { message?: string }).message || "";
      setMessage({
        type: "error",
        text: text.includes("comment_rate_limit")
          ? "Too many comments just now. Please try again in a few minutes."
          : "Your comment could not be sent. Please check your connection and try again.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby="comments-heading" className="mt-10 border-t border-border pt-6">
      <h2 id="comments-heading" className="font-display text-xl text-ink">
        Comments{data ? ` (${data.total})` : ""}
      </h2>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-4 space-y-4">
        <label className="block font-body text-sm text-ink">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="name" required className={fieldClass} />
        </label>
        <label className="block font-body text-sm text-ink">
          Comment
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} rows={4} required className={fieldClass} />
          <span className="mt-1 block text-right text-xs text-ink/55">{body.length}/{BODY_MAX}</span>
        </label>
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {message && (
          <p role={message.type === "error" ? "alert" : "status"} className={`font-body text-sm ${message.type === "error" ? "text-red-700" : "text-forest"}`}>
            {message.text}
          </p>
        )}
        <button type="submit" disabled={sending} className={`${buttonClass} w-full bg-forest text-cream sm:w-auto`}>
          {sending ? "Sending…" : "Post comment"}
        </button>
      </form>

      <div className="mt-8">
        {isLoading && (
          <p className="flex items-center gap-2 font-body text-sm text-ink/60">
            <LoaderPinwheel size={18} className="animate-spin text-ember" aria-hidden="true" /> Loading comments…
          </p>
        )}
        {error && (
          <div role="alert">
            <p className="font-body text-sm text-red-700">Comments could not be loaded.</p>
            <button type="button" onClick={() => void refetch()} className={`${buttonClass} mt-2 border border-border bg-snow text-ink`}>Retry</button>
          </div>
        )}
        {data && data.rows.length === 0 && (
          <p className="font-body text-sm text-ink/60">No comments yet. Be the first to share your view.</p>
        )}
        {data && data.rows.length > 0 && (
          <ul className="list-none space-y-4 p-0">
            {data.rows.map((comment) => (
              <li key={comment.id} className="rounded-lg border border-border bg-snow p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="min-w-0 break-words font-body text-sm text-ink">{comment.name}</strong>
                  <time dateTime={comment.created_at} className="font-body text-xs text-ink/55">{formatDate(comment.created_at)}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap font-body text-sm leading-relaxed text-ink/90 [overflow-wrap:anywhere]">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}
        {data && data.total > data.rows.length && (
          <button type="button" disabled={isFetching} onClick={() => setLimit((n) => n + PAGE_SIZE)} className={`${buttonClass} mt-4 border border-border bg-snow text-ink`}>
            {isFetching ? "Loading…" : "Load more comments"}
          </button>
        )}
      </div>
    </section>
  );
};

export default Comments;