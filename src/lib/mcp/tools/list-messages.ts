import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_messages",
  title: "List messages",
  description: "Read the most recent messages in one of the signed-in user's conversations.",
  inputSchema: {
    conversation_id: z.string().uuid().describe("Conversation id from list_chats."),
    limit: z.number().int().min(1).max(100).default(30).describe("How many recent messages to return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ conversation_id, limit }, ctx) => {
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("messages")
      .select("id, sender_id, kind, body, created_at, edited_at, deleted_at")
      .eq("conversation_id", conversation_id)
      .order("created_at", { ascending: false })
      .limit(limit ?? 30);
    if (error) throw new ToolError(error.message);

    const rows = (data ?? []).reverse();
    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { messages: rows },
    };
  },
});
