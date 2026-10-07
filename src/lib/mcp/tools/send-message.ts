import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "send_message",
  title: "Send message",
  description: "Send a text message as the signed-in user into one of their conversations.",
  inputSchema: {
    conversation_id: z.string().uuid().describe("Conversation id from list_chats."),
    body: z.string().trim().min(1).max(4000).describe("Message text to send."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async ({ conversation_id, body }, ctx) => {
    const supabase = supabaseForUser(ctx);
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("Not authenticated");

    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id, sender_id: userId, kind: "text", body })
      .select("id, created_at")
      .single();
    if (error) throw new ToolError(error.message);

    return {
      content: [{ type: "text", text: `Message sent (${data.id}).` }],
      structuredContent: { message: data },
    };
  },
});
