# Messaging and social upgrade

## Build
- Replace the horizontal sidebar tabs with a compact vertical navigation rail for Chats, Reels, Stories, Channels, Calls, Contacts, Saved, and AI.
- Add a Reels panel where signed-in users can upload photos or videos, write captions, browse posts, like, and comment.
- Expand the profile editor with photo, display name, About, phone, username, follower and following counts.
- Expand direct-chat information to show the contact profile plus separate Media, Links, and Docs views from that conversation.
- Show “online” or a formatted last-seen time in direct-chat headers and profile information.
- Add a country-code selector to phone signup, including +250 and other common international codes.
- Add an attractive sign-out confirmation instead of immediately signing out.
- Add an app-wide language selector for English, French, and Kinyarwanda, translating the main navigation, authentication, profile, Reels, and chat labels.

## Technical details
- Reuse the existing Lovable Cloud tables for profiles, follows, reels, likes, comments, messages, and presence.
- Store Reel media in the existing private media storage and resolve secure viewing links.
- Keep the current WhatsApp-inspired visual tokens and responsive chat behavior.
- Verify signup controls, navigation, Reels publishing/engagement, profile details, presence, shared content, language switching, and logout on desktop and mobile.
