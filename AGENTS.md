<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep Reels, Calls, AI Ask, Settings, and Notifications as central views selected from persistent chat navigation so social tools have full working space.
- Administrative mutations use authenticated server functions with a database role check before privileged access and append-only audit records; never derive permissions from usernames.
- Call negotiation uses validated, serially processed participant-only persisted signals with HTTPS polling; Realtime is only an incoming-call optimization, so late joins and websocket outages do not lose offers.
- Computer installation uses manifest-only browser installation and a shared install-prompt provider; do not add offline caching without an explicit offline requirement.
