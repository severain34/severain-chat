import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_chats",
  title: "List chats",
  description: "List the signed-in user's conversations (direct chats, groups and channels), most recent first.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const supabase = supabaseForUser(ctx);
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("Not authenticated");

    const { data: memberships, error: memberError } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", userId);
    if (memberError) throw new ToolError(memberError.message);

    const ids = (memberships ?? []).map((m) => m.conversation_id);
    if (!ids.length) return { content: [{ type: "text", text: "No conversations yet." }] };

    const { data, error } = await supabase
      .from("conversations")
      .select("id, type, name, description, last_message_at")
      .in("id", ids)
      .order("last_message_at", { ascending: false });
    if (error) throw new ToolError(error.message);

    const rows = data ?? [];
    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { chats: rows },
    };
  },
});
