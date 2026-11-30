import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eraser, Eye, EyeOff, LoaderPinwheel, PenLine } from "lucide-react";
import { supabase } from "@/lib/supabase";

type AdminComment = {
  id: string;
  insight_slug: string;
  name: string;
  body: string;
  approved: boolean;
  is_read: boolean;
  created_at: string;
};
type Draft = { id?: string; insight_slug: string; name: string; body: string; approved: boolean };
type Filter = "all" | "visible" | "hidden";
type Action =
  | { type: "save"; draft: Draft }
  | { type: "visibility"; id: string; approved: boolean }
  | { type: "delete"; id: string }
  | { type: "read-all" };

const PAGE_SIZE = 25;
const emptyDraft: Draft = { insight_slug: "", name: "Samuel A. Emoni", body: "", approved: true };
const buttonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 font-body text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:opacity-60";
const plainButton = `${buttonClass} border-border bg-snow text-ink`;
const mainButton = `${buttonClass} border-forest bg-forest text-cream`;
const fieldClass =
  "mt-1 w-full rounded border border-border bg-snow p-3 font-body text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember";

const validate = (draft: Draft): string => {
  if (!draft.insight_slug) return "Choose an article.";
  const name = draft.name.trim();
  const body = draft.body.trim();
  if (name.length < 2 || name.length > 60) return "Name must be 2 to 60 characters.";
  if (body.length < 3 || body.length > 2000) return "Comment must be 3 to 2000 characters.";
  return "";
};

const AdminComments = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Characters with a special meaning in search filters are removed.
      setSearch(searchInput.replace(/[,()%*_\\"]/g, " ").trim());
      setLimit(PAGE_SIZE);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const articles = useQuery({
    queryKey: ["admin-comment-articles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("insights").select("slug,title").order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as { slug: string; title: string }[];
    },
  });

  const comments = useQuery({
    queryKey: ["admin-comments", filter, search, limit],
    queryFn: async () => {
      let query = supabase
        .from("insight_comments")
        .select("id,insight_slug,name,body,approved,is_read,created_at", { count: "exact" });
      if (filter !== "all") query = query.eq("approved", filter === "visible");
      if (search) query = query.or(`name.ilike.%${search}%,body.ilike.%${search}%,insight_slug.ilike.%${search}%`);
      const { data, error, count } = await query.order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      return { rows: (data || []) as AdminComment[], total: count ?? 0 };
    },
    placeholderData: (previous) => previous,
    gcTime: 0,
    refetchInterval: 60_000,
  });

  const mutation = useMutation({
    mutationFn: async (action: Action) => {
      const table = supabase.from("insight_comments");
      let result;
      if (action.type === "save") {
        const { id, ...fields } = action.draft;
        const values = { ...fields, name: fields.name.trim(), body: fields.body.trim() };
        result = id
          ? await table.update(values).eq("id", id).select("id")
          : await table.insert(values).select("id");
      } else if (action.type === "visibility") {
        result = await table.update({ approved: action.approved, is_read: true }).eq("id", action.id).select("id");
      } else if (action.type === "delete") {
        result = await table.delete().eq("id", action.id).select("id");
      } else {
        result = await table.update({ is_read: true }).eq("is_read", false).select("id");
      }
      if (result.error) throw result.error;
      if (action.type !== "read-all" && !result.data?.length) throw new Error("No comment was changed.");
    },
    onSuccess: (_data, action) => {
      if (action.type === "save" || (action.type === "delete" && draft?.id === action.id)) setDraft(null);
    },
    onSettled: () =>
      Promise.all(
        [["admin-comments"], ["insight-comments"], ["dashboard-count", "insight_comments"], ["admin-partner-applications", "new-bell"]].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey })
        )
      ),
  });

  const openForm = (next: Draft) => {
    mutation.reset();
    setFormError("");
    setDraft(next);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || mutation.isPending) return;
    const problem = validate(draft);
    setFormError(problem);
    if (!problem) mutation.mutate({ type: "save", draft });
  };

  const handleDelete = (comment: AdminComment) => {
    if (window.confirm(`Delete the comment by ${comment.name} permanently?`)) {
      mutation.mutate({ type: "delete", id: comment.id });
    }
  };

  const slugs = articles.data ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Comments</h1>
        <button type="button" onClick={() => openForm({ ...emptyDraft })} className={mainButton}>Add comment</button>
      </div>

      {draft && (
        <form
          ref={(node) => node?.scrollIntoView({ block: "nearest" })}
          onSubmit={handleSave}
          noValidate
          className="mt-5 space-y-4 rounded-lg border border-forest bg-snow p-4"
        >
          <h2 className="font-display text-lg text-ink">{draft.id ? "Edit comment" : "New comment"}</h2>
          <label className="block font-body text-sm text-ink">
            Article
            <select value={draft.insight_slug} onChange={(e) => setDraft({ ...draft, insight_slug: e.target.value })} className={fieldClass}>
              <option value="">Choose an article</option>
              {draft.insight_slug && !slugs.some((a) => a.slug === draft.insight_slug) && (
                <option value={draft.insight_slug}>{draft.insight_slug}</option>
              )}
              {slugs.map((a) => (
                <option key={a.slug} value={a.slug}>{a.title}</option>
              ))}
            </select>
          </label>
          {articles.error && <p role="alert" className="font-body text-sm text-red-700">Articles could not be loaded.</p>}
          <label className="block font-body text-sm text-ink">
            Name
            <input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={fieldClass} />
          </label>
          <label className="block font-body text-sm text-ink">
            Comment
            <textarea value={draft.body} maxLength={2000} rows={5} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={fieldClass} />
          </label>
          <label className="flex items-center gap-2 font-body text-sm text-ink">
            <input type="checkbox" checked={draft.approved} onChange={(e) => setDraft({ ...draft, approved: e.target.checked })} className="h-5 w-5" />
            Visible on the website
          </label>
          {(formError || mutation.error) && (
            <p role="alert" className="font-body text-sm text-red-700">{formError || "The comment could not be saved. Please try again."}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={mutation.isPending} className={mainButton}>{mutation.isPending ? "Saving…" : "Save"}</button>
            <button type="button" onClick={() => setDraft(null)} className={plainButton}>Cancel</button>
          </div>
        </form>
      )}

      <label className="mt-5 block font-body text-sm text-ink">
        Search comments
        <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name, text or article" className={fieldClass} />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["all", "visible", "hidden"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              setLimit(PAGE_SIZE);
            }}
            className={`${filter === value ? mainButton : plainButton} capitalize`}
          >
            {value}
          </button>
        ))}
        <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: "read-all" })} className={`${plainButton} sm:ml-auto`}>
          Mark all read
        </button>
      </div>

      {mutation.error && !draft && (
        <p role="alert" className="mt-4 font-body text-sm text-red-700">That action failed. Please try again.</p>
      )}

      {comments.isLoading && (
        <p className="flex items-center gap-2 py-8 font-body text-sm text-ink/60">
          <LoaderPinwheel size={18} className="animate-spin text-ember" aria-hidden="true" /> Loading…
        </p>
      )}

      {comments.error && (
        <div role="alert" className="py-6">
          <p className="font-body text-sm text-red-700">Comments could not be loaded. Confirm the comments SQL has been run.</p>
          <button type="button" onClick={() => void comments.refetch()} className={`${plainButton} mt-3`}>Retry</button>
        </div>
      )}

      {comments.data && (
        <>
          <p className="mt-4 font-body text-sm text-ink/60">
            {comments.data.total} {comments.data.total === 1 ? "comment" : "comments"}
          </p>
          {comments.data.rows.length === 0 && <p className="py-8 font-body text-ink">No comments match this view.</p>}
          <ul className="mt-3 list-none space-y-4 p-0">
            {comments.data.rows.map((comment) => (
              <li key={comment.id} className="rounded-lg border border-border bg-snow p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 font-body">
                  <strong className="min-w-0 break-words text-sm text-ink">{comment.name}</strong>
                  <time dateTime={comment.created_at} className="text-xs text-ink/55">
                    {new Date(comment.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 font-body text-xs">
                  {!comment.is_read && <span className="rounded bg-ember px-2 py-0.5 text-white">New</span>}
                  {!comment.approved && <span className="rounded border border-border px-2 py-0.5 text-ink/70">Hidden</span>}
                  <Link to={`/insights/${comment.insight_slug}`} className="break-all text-ember underline">{comment.insight_slug}</Link>
                </div>
                <p className="mt-3 whitespace-pre-wrap font-body text-sm text-ink [overflow-wrap:anywhere]">{comment.body}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={mutation.isPending} onClick={() => openForm({ id: comment.id, insight_slug: comment.insight_slug, name: comment.name, body: comment.body, approved: comment.approved })} className={mainButton}>
                    <PenLine size={16} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: "visibility", id: comment.id, approved: !comment.approved })} className={plainButton}>
                    {comment.approved ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    {comment.approved ? "Hide" : "Show"}
                  </button>
                  <button type="button" disabled={mutation.isPending} onClick={() => handleDelete(comment)} className={`${buttonClass} border-red-700 bg-snow text-red-700`}>
                    <Eraser size={16} aria-hidden="true" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {comments.data.total > comments.data.rows.length && (
            <button type="button" disabled={comments.isFetching} onClick={() => setLimit((n) => n + PAGE_SIZE)} className={`${plainButton} mt-4`}>
              Load more
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default AdminComments;