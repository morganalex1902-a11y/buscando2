# Total Build Summary — What We Have Built

A React Native / Expo dating & social app for Android (and iOS-ready), backed by Supabase, with real-time chat, voice/video calls, push notifications, a lounge feed, and cross-platform sync with a companion Next.js website sharing the same database.

---

## Authentication & Session Persistence

- **Supabase Auth** with `@react-native-async-storage/async-storage` for permanent session storage
- Session survives app kills and restarts — user stays logged in until they manually log out or uninstall
- `onAuthStateChange` used as the single source of truth for auth state (no race conditions)
- Loading overlay added to `app/_layout.tsx` so the navigation stack always exists before auth redirects fire
- Splash screen fixed to skip onboarding flow if a session already exists
- Hard timeout fallback in auth context to prevent infinite loading state

---

## Onboarding & Profile Setup

- Multi-step onboarding flow: name, username, bio, photos, preferences
- `full_name` and `username` stored separately — username is taggable
- Profile completion tracked via `profile_complete` flag in Supabase
- App redirects correctly based on whether the profile is complete

---

## One-to-One Chat

- Real-time messaging via Supabase `postgres_changes` subscription
- Messages include text, images, and videos
- **Auto-scroll:** Inverted FlatList — newest message always visible at the bottom, no jumping or getting stuck
- **Keyboard safety:** Input bar always visible above keyboard on both iOS and Android
- **Fullscreen media:** Single tap on image or video opens a fullscreen modal viewer
- **Long-press context menu:** Reply, Delete (own messages), Save to Gallery
- **Reply bar:** Shows quoted message above input when replying
- **Delete message:** Removes from database and UI instantly
- Screenshot detection — system message sent to both users when a screenshot is taken
- Messages marked as read when the conversation is opened
- Push notification sent to recipient on each new message
- Media upload to Supabase Storage (`chat-media` bucket) for images and videos

---

## Push Notifications

Full dual-track push notification infrastructure:

### Expo Push (messages, matches, likes, profile views, lounge mentions)
- Expo push tokens stored in `push_notification_tokens` with platform `ios` / `android`
- `send-push-notification` Supabase Edge Function delivers notifications via Expo API
- DB-level `send_push_notification` SQL function filters only valid `ExponentPushToken[...]` tokens (raw FCM tokens excluded to prevent failures)

### FCM / Notifee (calls — killed/locked state)
- Raw FCM tokens stored with platform `android-fcm`
- `send-fcm-call` Supabase Edge Function sends a data-only FCM v1 high-priority message
- `index.js` background handler intercepts FCM call messages even when app process is dead
- Notifee creates a full-screen incoming call notification with Accept / Decline actions
- `incoming_calls` Notifee channel configured for high priority / full-screen intent

### Foreground Handling
- `use-push-notifications.ts` hook handles foreground FCM events
- Incoming call modal shown inside the app when a call arrives while app is open
- Notification taps route to correct screen (chat, match, lounge, profile)

---

## Voice & Video Calls

- **Agora RTC** for real-time audio/video
- Call invitation lifecycle: `pending → accepted / declined / expired / ended`
- Stale call protection: calls older than 60 seconds are ignored; call status re-fetched before showing notification
- Server-side call expiry migration: old pending calls auto-expire
- Call timer starts only when both users are connected (remote user joined Agora channel)
- Status text: "Ringing..." → "Connecting..." → "Call in progress"
- Camera toggle on video call screen
- `use-call.ts` hook manages all call state, polling, and realtime updates
- Cross-platform calling works between app users (call initiated from app, received on app)

---

## Lounge (Public Feed)

- Public feed where all users can post messages, mention others, and react
- Real-time sync via `postgres_changes` on `lounge_messages` and `lounge_message_reactions`
- **Cross-platform:** App and Next.js website both subscribe to the same Postgres realtime events — any post from either platform appears instantly on both
- Mention support (`@username`) with push notification to mentioned user
- Media uploads supported in lounge posts
- Insert uses `user_id` (not `sender_id`) matching website schema

---

## Likes, Matches & Profiles

- Like a profile → creates a row in `likes` table using resolved `user_id` (not raw profile row ID)
- Like state checked against resolved `user_id` to avoid false "not liked" reads
- Mutual like → match created
- Profile viewer screen with photos, bio, location
- "Failed to like profile" error resolved by correctly resolving the target user's `user_id`

---

## Notifications Routing

Notification taps route correctly to:
- `/chat/[id]` for message notifications
- Match screen for match notifications
- Profile screen for like / profile view notifications
- Lounge screen for mention notifications
- Incoming call modal for call notifications

---

## Build Infrastructure

- **EAS Build** for Android APK and AAB
- `production-apk` profile → APK for direct install / testing
- `production` profile → AAB for Google Play Store submission
- `plugins/with-fcm-meta-fix.js` — custom Expo config plugin resolving Android manifest merge conflict between `expo-notifications` and `@react-native-firebase/messaging`
- `google-services.json` wired via `app.json`
- `eas.json` with `autoIncrement: true` for version management

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React Native / Expo / Expo Router |
| Language | TypeScript |
| Backend | Supabase (Auth, Database, Storage, Realtime, Edge Functions) |
| Push (standard) | Expo Push Notifications |
| Push (calls) | Firebase Cloud Messaging (FCM v1) + Notifee |
| Voice/Video | Agora RTC |
| Session storage | AsyncStorage |
| Media | expo-image, expo-video, expo-media-library |
| Build | EAS Build |
| Website | Next.js (shared Supabase database) |
