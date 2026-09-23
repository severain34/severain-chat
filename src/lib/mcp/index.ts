import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listChats from "./tools/list-chats";
import listMessages from "./tools/list-messages";
import sendMessage from "./tools/send-message";
import searchMessages from "./tools/search-messages";
import findPeople from "./tools/find-people";

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "global-messenger",
  title: "Global Messenger",
  version: "0.1.0",
  instructions:
    "Tools for the Global Messenger chat app. Use `list_chats` to find conversations, `list_messages` to read one, `send_message` to reply, `search_messages` to find past messages, and `find_people` to look up members. All calls act as the signed-in user.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  // Cast works around exactOptionalPropertyTypes rejecting `outputSchema: undefined`.
  tools: [listChats, listMessages, sendMessage, searchMessages, findPeople] as unknown as Parameters<
    typeof defineMcp
  >[0]["tools"],
});
