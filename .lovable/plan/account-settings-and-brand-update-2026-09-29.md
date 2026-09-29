# Account settings and brand update

## What will change
- Add the selected “senganeza severain34+” logo to sign-in, the main app navigation, and browser icon.
- Add a dedicated Settings destination to the vertical navigation.
- Build account settings for editing profile photo, display name, About text, and viewing username and phone.
- Add privacy controls for last-seen visibility and read receipts, plus a blocked-contacts list with unblock actions.
- Add notification permission/status, sound preference, appearance mode, and English/French/Kinyarwanda selection.
- Keep account sign-out behind a clear confirmation step.

## Technical details
- Reuse the existing profile, blocked-user, theme, language, and authentication data already used by the messaging app.
- Store device-only notification sound and appearance preferences locally; save account privacy controls to the existing profile record.
- Use the selected generated PNG as the app logo and derive a compact browser icon from the same symbol.
- Update route metadata to the new brand name and verify signed-in desktop and mobile settings flows.
