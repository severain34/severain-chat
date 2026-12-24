import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Pencil, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { listAdminRecords, mutateAdminRecord } from "@/lib/admin.functions";
import type { AdminRow } from "@/lib/admin.functions";

export function useIsAdmin(userId: string | null) {
  return useQuery({ queryKey: ["is-admin", userId], enabled: !!userId, queryFn: async () => {
    if (!userId) return false;
    const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (error) throw error;
    return !!data;
  } });
}
const resources = ["profiles", "reels", "reel_comments", "stories", "conversations", "messages", "communities", "broadcast_lists", "calls", "follows", "reel_likes", "story_reactions", "message_reactions", "activity_notifications", "admin_audit_logs"] as const;
type Resource = typeof resources[number];
const labels: Record<Resource, string> = { profiles: "Users", reels: "Reels", reel_comments: "Comments", stories: "Stories", conversations: "Conversations", messages: "Messages", communities: "Communities", broadcast_lists: "Broadcast lists", calls: "Calls", follows: "Follows", reel_likes: "Reel likes", story_reactions: "Story reactions", message_reactions: "Message reactions", activity_notifications: "Notifications", admin_audit_logs: "Audit log" };

export function AdminPanel() {
  const [resource, setResource] = useState<Resource>("profiles");
  const [page, setPage] = useState(0);
  const [term, setTerm] = useState("");
  const [editor, setEditor] = useState<{ row: AdminRow | null; create: boolean } | null>(null);
  const [values, setValues] = useState<Record<string, string>>( {} );
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useServerFn(listAdminRecords);
  const mutate = useServerFn(mutateAdminRecord);
  const records = useQuery({ queryKey: ["admin-records", resource, page], queryFn: () => load({ data: { resource, page } }) });
  const canCreate = ["profiles", "communities", "broadcast_lists", "conversations"].includes(resource);
  async function remove(row: AdminRow) {
    if (!window.confirm(resource === "profiles" ? "Deactivate this account? This cannot be undone here." : "Delete this record permanently?")) return;
    setBusy(true);
    try {
      await mutate({ data: { resource, action: "delete", values: {}, ...(typeof row["id"] === "string" ? { id: row["id"] } : {}), ...(typeof row["reel_id"] === "string" && typeof row["user_id"] === "string" ? { reelId: row["reel_id"], userId: row["user_id"] } : {}) } });
      toast.success("Record removed"); void records.refetch();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Operation failed"); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto w-full max-w-5xl px-4 py-6">
    <header className="flex items-center gap-3 border-b border-border pb-5"><ShieldCheck className="text-primary" /><h1 className="font-display text-2xl font-semibold">Administration</h1></header>
    <div className="flex flex-wrap items-center gap-2 py-4">
      <select aria-label="Record type" value={resource} onChange={event => { const chosen = resources.find(value => value === event.target.value); if (chosen) { setResource(chosen); setPage(0); setTerm(""); } }} className="max-w-full rounded-md border border-border bg-surface px-3 py-2 text-sm">{resources.map(value => <option key={value} value={value}>{labels[value]}</option>)}</select>
      <input aria-label="Search current page" placeholder="Search current page" value={term} onChange={event => setTerm(event.target.value)} className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm" />
      <Button variant="outline" size="icon" title="Refresh" aria-label="Refresh" onClick={() => void records.refetch()}><RefreshCw /></Button>
      {canCreate && <Button onClick={() => { setValues({}); setEmail(""); setEditor({ row: null, create: true }); }}><Plus />{resource === "profiles" ? "Invite user" : "Create"}</Button>}
    </div>
    {records.isPending && <p className="py-10 text-muted-foreground">Loading records…</p>}
    {records.isError && <p role="alert" className="py-6 text-destructive">{records.error instanceof Error ? records.error.message : "Could not load records"}</p>}
    <div className="divide-y divide-border">{records.data?.rows.filter(row => JSON.stringify(row).toLowerCase().includes(term.toLowerCase())).map((row, index) => <article key={String(row["id"] ?? `${row["reel_id"]}-${row["user_id"]}-${index}`)} className="flex items-center gap-3 py-4">
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{String(row["display_name"] ?? row["username"] ?? row["caption"] ?? row["body"] ?? row["name"] ?? row["action"] ?? row["kind"] ?? row["id"] ?? resource)}</p><p className="mt-1 truncate text-xs text-muted-foreground">{String(row["username"] ? `@${row["username"]}` : row["status"] ?? row["outcome"] ?? row["created_at"] ?? "")}</p>
        <details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer">Details</summary><dl className="mt-2 grid gap-1">{Object.entries(row).map(([key, value]) => <div key={key} className="break-words"><dt className="inline font-semibold">{key}: </dt><dd className="inline">{typeof value === "object" ? JSON.stringify(value) : String(value ?? "—")}</dd></div>)}</dl></details>
      </div>
      {!!records.data?.editable.length && <Button variant="ghost" size="icon" aria-label="Edit record" title="Edit record" disabled={busy} onClick={() => { setValues(Object.fromEntries((records.data?.editable ?? []).map(field => [field, String(row[field] ?? "")]))); setEditor({ row, create: false }); }}><Pencil /></Button>}
      {resource !== "admin_audit_logs" && <Button variant="ghost" size="icon" aria-label="Delete record" title="Delete record" disabled={busy} onClick={() => void remove(row)}><Trash2 className="text-destructive" /></Button>}
    </article>)}</div>
    {records.data?.rows.length === 0 && <p className="py-10 text-center text-muted-foreground">No records.</p>}
    <footer className="flex items-center justify-between border-t border-border pt-4"><span className="text-xs text-muted-foreground">{records.data?.count ?? 0} records · Page {page + 1}</span><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(value => value - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Next page" disabled={(page + 1) * 30 >= (records.data?.count ?? 0)} onClick={() => setPage(value => value + 1)}><ChevronRight /></Button></div></footer>
    <Dialog open={!!editor} onOpenChange={open => { if (!open && !busy) setEditor(null); }}><DialogContent><DialogTitle>{editor?.create ? resource === "profiles" ? "Invite user" : `Create ${labels[resource]}` : `Edit ${labels[resource]}`}</DialogTitle><DialogDescription className="sr-only">Record editor</DialogDescription>
      <form className="space-y-3" onSubmit={async event => {
        event.preventDefault(); setBusy(true);
        try {
          const id = editor?.row?.["id"];
          await mutate({ data: { resource, action: editor?.create ? resource === "profiles" ? "invite" : "create" : "update", values, ...(typeof id === "string" ? { id } : {}), ...(editor?.create && resource === "profiles" ? { email } : {}) } });
          setEditor(null); toast.success("Saved"); void records.refetch();
        } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } finally { setBusy(false); }
      }}>
        {editor?.create && resource === "profiles" ? <label className="block text-sm">Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2" /></label> : (records.data?.editable ?? []).map(field => <label key={field} className="block text-sm">{field.replaceAll("_", " ")}<input value={values[field] ?? ""} maxLength={field === "body" ? 5000 : 500} onChange={event => setValues(previous => ({ ...previous, [field]: event.target.value }))} className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2" /></label>)}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Save"}</Button>
      </form>
    </DialogContent></Dialog>
  </div>;
}
