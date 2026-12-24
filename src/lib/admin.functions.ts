import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const resources = ["profiles", "reels", "reel_comments", "stories", "conversations", "messages", "communities", "broadcast_lists", "calls", "follows", "reel_likes", "story_reactions", "message_reactions", "activity_notifications", "admin_audit_logs"] as const;
export type AdminValue = string | number | boolean | null | AdminValue[] | { [key: string]: AdminValue };
export type AdminRow = { [key: string]: AdminValue };
const resourceSchema = z.enum(resources);
const editable: Record<string, string[]> = {
  profiles: ["username", "display_name", "bio", "phone"], reels: ["caption"], reel_comments: ["body"], stories: ["caption"],
  conversations: ["name", "description"], messages: ["body"], communities: ["name", "description"], broadcast_lists: ["name"],
  calls: ["status"], activity_notifications: ["read_at"],
};

export const listAdminRecords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ resource: resourceSchema, page: z.number().int().min(0).max(10000).default(0) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !allowed) throw new Error("Administrator access required");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.from(data.resource).select("*", { count: "exact" }).order("created_at", { ascending: false }).range(data.page * 30, data.page * 30 + 29);
    if (result.error) throw new Error("Could not load records");
    return { rows: result.data as unknown as AdminRow[], count: result.count ?? 0, editable: editable[data.resource] ?? [] };
  });

export const mutateAdminRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    resource: resourceSchema, action: z.enum(["create", "update", "delete", "invite"]),
    id: z.string().uuid().optional(), reelId: z.string().uuid().optional(), userId: z.string().uuid().optional(),
    values: z.record(z.string(), z.union([z.string().max(5000), z.number(), z.boolean(), z.null()])).default({}),
    email: z.string().email().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw new Error("Administrator access required");
    if (data.resource === "admin_audit_logs") throw new Error("Audit records cannot be modified");
    if (data.resource === "profiles" && data.action === "delete") {
      if (data.id === context.userId) throw new Error("You cannot delete your own administrator account");
      if (!data.id) throw new Error("Choose a user");
      const { data: protectedUser } = await context.supabase.rpc("has_role", { _user_id: data.id, _role: "admin" });
      if (protectedUser) throw new Error("Administrator accounts are protected");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const audit = await supabaseAdmin.from("admin_audit_logs").insert({ actor_id: context.userId, action: data.action, target_table: data.resource, target_id: data.id ?? data.reelId ?? null }).select("id").single();
    if (audit.error) throw new Error("Could not record this operation");
    try {
      if (data.action === "invite") {
        if (data.resource !== "profiles" || !data.email) throw new Error("Provide an email address");
        const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email);
        if (error) throw new Error("Could not invite this user");
      } else if (data.resource === "profiles" && data.action === "delete" && data.id) {
        const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id, true);
        if (error) throw new Error("Could not deactivate this account");
      } else {
        let values: Record<string, string | number | boolean | null> = {};
        for (const [key, value] of Object.entries(data.values)) {
          if (!(editable[data.resource] ?? []).includes(key)) throw new Error("This field cannot be edited");
          values[key] = value;
        }
        if (data.action === "create") {
          if (data.resource === "communities") values = { ...values, created_by: context.userId };
          else if (data.resource === "broadcast_lists") values = { ...values, owner_id: context.userId };
          else if (data.resource === "conversations") values = { ...values, created_by: context.userId, type: "channel" };
          else throw new Error("Create this activity through its normal publishing screen");
        }
        // Table-specific constraints still validate administrator writes.
        let result;
        if (data.action === "create") result = await supabaseAdmin.from(data.resource).insert(values as never);
        else {
          let query = data.action === "delete" ? supabaseAdmin.from(data.resource).delete() : supabaseAdmin.from(data.resource).update(values as never);
          if (data.id) query = query.filter("id", "eq", data.id);
          else if (data.resource === "reel_likes" && data.reelId && data.userId) query = query.filter("reel_id", "eq", data.reelId).filter("user_id", "eq", data.userId);
          else throw new Error("Choose a record");
          result = await query.select();
          if (!result.error && !result.data?.length) throw new Error("Record no longer exists");
        }
        if (result.error) throw new Error("Could not save this record. Check the required fields.");
      }
      await supabaseAdmin.from("admin_audit_logs").update({ outcome: "completed" }).eq("id", audit.data.id);
      return { ok: true };
    } catch (error) {
      await supabaseAdmin.from("admin_audit_logs").update({ outcome: "failed" }).eq("id", audit.data.id);
      throw error;
    }
  });