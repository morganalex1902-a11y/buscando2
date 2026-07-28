# Session Summary — 12 May 2026

## What We Did Today

### 1. Chat Auto-Scroll Fix (Inverted FlatList)
**Problem:** Chat was not scrolling to the latest message on open. When it did scroll, it got stuck halfway — especially when messages contained images or videos, because they load asynchronously and expand the content height after `scrollToEnd()` had already fired.

**Fix:** Replaced the manual `scrollToEnd()` approach with an **inverted FlatList** pattern — the industry standard used by WhatsApp, iMessage, Instagram DMs, etc.
- Set `inverted={true}` on the FlatList
- Reversed the messages array (`[...messages].reverse()`) passed as data
- Removed all manual scroll refs, timers, and `onContentSizeChange` handlers
- Newest message is now always at index 0 (visually: bottom), so no scrolling logic is needed at all

**File changed:** `app/(tabs)/chat/[id].tsx`

---

### 2. Chat UX (Carried Over from Previous Build — Now in This Build)
All of the following were implemented in the last session and are included in the current build:

- **Keyboard/input bar** — `KeyboardAvoidingView` uses `height` behavior on Android so the input bar is never hidden behind the keyboard
- **Fullscreen media** — single tap on any image or video opens a fullscreen modal viewer with a close button
- **Long-press context menu** — holding any message or media opens a modal with:
  - Reply (pre-fills a reply quote in the input bar)
  - Delete (your own messages only, with confirmation)
  - Save to Gallery (for image/video messages only)
- **Reply preview bar** — shows above the input when replying, with the quoted message and a dismiss button
- **Delete message** — removes from Supabase and from local state immediately

---

### 3. Build Guidance
- Clarified that `expo-updates` is not configured, so every code change requires a new EAS build
- Explained the difference between APK (`production-apk` profile) and AAB (`production` profile)
- AAB is for Google Play Store submission; APK is for direct install/testing
- All features work identically in both formats

---

## Build Command
```
eas build --platform android --profile production-apk   # direct install / testing
eas build --platform android --profile production        # Google Play AAB
```
