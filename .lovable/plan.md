# Complete branded social messaging views

## What will change
- Use only the selected logo image across public, sign-in, chat, and account screens; remove the old Pulse and written brand labels.
- Turn Reels, AI Ask, and Settings into central app views opened from the left navigation, with chats remaining available in the same shell.
- Present Reels as an Instagram-style central feed with publishing, playback, likes, comments, and profile links.
- Build AI Ask as a proper central question-and-answer screen using the app’s existing AI integration.
- Keep logout only inside Settings, alongside account, privacy, notifications, language, theme, and blocked-contact controls.
- Strengthen public profiles with Follow/Following actions, followers/following counts, and reel likes.
- Change signup confirmation to a six-digit email code entry screen.
- Repair and verify one-to-one voice/video calling behavior.

## Technical details
- Keep the existing profile, follows, reels, likes, comments, calls, and media data already in Lovable Cloud.
- Add protected app destinations for Reels, AI Ask, and Settings under the existing signed-in layout, each with unique page metadata.
- Use the built-in email OTP verification flow and preserve email/password plus Google sign-in.
- Reuse the existing call provider and WebRTC signaling, correcting lifecycle or media issues found during verification.
- Verify signed-in desktop and mobile navigation, follow/unfollow, Reels engagement, AI Ask, Settings/logout, email-code entry, and call controls.
