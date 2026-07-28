# Enhanced Push Notifications for All Events

## Overview
Push notifications have been expanded to support all major app events: messages, matches, likes, profile views, and calls.

## New Notification Functions

All functions are in `utils/push-notifications.ts`:

### 1. Message Notifications
```typescript
await sendMessageNotification(
  recipientId: string,      // User ID of recipient
  senderName: string,       // Name of message sender
  messagePreview: string,   // Message text (auto-truncated to 80 chars)
  conversationId: string    // Chat conversation ID
);
```

**Use case:** When a user sends a message in chat
**Navigation:** Tapping opens the chat conversation

---

### 2. Match Notifications
```typescript
await sendMatchNotification(
  recipientId: string,      // User ID of match
  matchName: string,        // Name of matched user
  matchImageUrl?: string    // Optional profile image URL
);
```

**Use case:** When two users match
**Navigation:** Tapping opens the matches tab

---

### 3. Like Notifications
```typescript
await sendLikeNotification(
  recipientId: string,      // User ID of person being liked
  senderName: string,       // Name of person who liked
  senderId: string          // User ID of person who liked
);
```

**Use case:** When a user likes another user's profile
**Navigation:** Tapping opens the liker's profile

---

### 4. Profile View Notifications
```typescript
await sendProfileViewNotification(
  recipientId: string,      // User ID whose profile was viewed
  viewerName: string,       // Name of person viewing
  viewerId: string          // User ID of person viewing
);
```

**Use case:** When a user views another user's profile
**Navigation:** Tapping opens the viewer's profile

---

### 5. Call Notifications (Existing)
```typescript
await sendCallNotification(
  recipientId: string,      // User ID of call recipient
  callerName: string,       // Name of caller
  callType: 'audio' | 'video',
  callInvitationId: string
);
```

**Navigation:** Shows incoming call modal

---

## Integration Points

### Messages
**File:** `app/(tabs)/chat/[id].tsx`

Add after user sends a message:
```typescript
import { sendMessageNotification } from '@/utils/push-notifications';

// After message is saved to database
await sendMessageNotification(
  conversationPartnerId,
  currentUser.full_name,
  messageText,
  conversationId
);
```

---

### Matches
**File:** Consider where match logic is handled (likely profile browsing)

Add when a match is created:
```typescript
import { sendMatchNotification } from '@/utils/push-notifications';

// After match is confirmed in database
await sendMatchNotification(
  otherUserId,
  currentUser.full_name,
  currentUser.profile_photo_url
);

// Also send to current user
await sendMatchNotification(
  currentUserId,
  otherUser.full_name,
  otherUser.profile_photo_url
);
```

---

### Likes
**File:** Likely in browse/profile discovery

Add when user likes a profile:
```typescript
import { sendLikeNotification } from '@/utils/push-notifications';

// After like is saved
await sendLikeNotification(
  likedUserId,
  currentUser.full_name,
  currentUser.id
);
```

---

### Profile Views
**File:** When user views another profile

Add when profile is opened:
```typescript
import { sendProfileViewNotification } from '@/utils/push-notifications';

// When user opens a profile (optional - can be on each view or periodic)
await sendProfileViewNotification(
  viewedUserId,
  currentUser.full_name,
  currentUser.id
);
```

---

## Notification Flow

1. **User Action** (e.g., sends message)
2. **Local Function Called** (e.g., `sendMessageNotification()`)
3. **Edge Function Triggered** (calls Expo Push API)
4. **Notification Sent** to recipient's device
5. **Device Shows Notification** (with title & body)
6. **User Taps** notification
7. **App Navigates** to relevant screen
8. **Navigation Listener** in `use-push-notifications.ts` handles the routing

---

## Testing Notifications

### Setup
1. Build and install your dev build
2. Log in with two test accounts on different devices
3. Allow notifications when prompted (critical!)
4. Verify tokens appear in `push_notification_tokens` table

### Test Messages
1. Send a message from Device A
2. Check Device B receives notification
3. Tap notification - should open that conversation

### Test Matches
1. Like/match from Device A
2. Check Device B receives notification
3. Tap notification - should open matches tab

### Test Likes
1. Like a profile from Device A
2. Check Device B receives notification
3. Tap notification - should open liker's profile

### Test Calls
1. Initiate a call from Device A
2. Check Device B receives notification
3. Tap notification - should show incoming call modal

---

## Customization

### Change Notification Text
Edit the title/body in any function. Example:
```typescript
// Change "Message from" to something else
const title = `📨 ${senderName} sent you a message`;
```

### Add More Data
Pass additional data in the last parameter:
```typescript
await sendMessageNotification(recipientId, senderName, messagePreview, conversationId);
// You can add custom fields by modifying the function
```

### Change Navigation Routes
Update the routes in the response listener in `hooks/use-push-notifications.ts`:
```typescript
if (data?.type === 'message' && data?.conversationId) {
  // Change this route if needed
  router?.push(`/(tabs)/chat/${data.conversationId}`);
}
```

---

## Notification Channels (Android)

By default, all notifications use the `default` channel. To customize Android notification behavior per event type:

1. In `utils/push-notifications.ts`, you can add channel information to the data
2. Backend should set Android-specific notification properties
3. See Expo docs for advanced channel configuration

---

## Best Practices

✅ **DO:**
- Check notification permissions before sending
- Truncate long message previews (already done)
- Include user context (names, images) for clarity
- Test with two real devices/accounts
- Monitor console logs for errors

❌ **DON'T:**
- Send spam/duplicate notifications
- Use ALL CAPS in notification titles
- Send notifications without checking if user enabled them
- Call notification functions outside try/catch blocks

---

## Troubleshooting

### Notifications not received
1. Check device is physical (not simulator)
2. Verify notifications are allowed in OS settings
3. Check `push_notification_tokens` table has token
4. Verify Edge Function is deployed
5. Check console logs for errors

### Wrong navigation after tap
1. Verify notification type matches data.type
2. Check route path is correct
3. Ensure router is available in context
4. Test manual navigation to confirm route works

### Duplicate notifications
1. Ensure function is only called once per action
2. Check database for duplicate records triggering multiple notifications
3. Add deduplication logic if needed

---

## Next Steps

After testing, integrate these notifications into:
1. Message sending (chat screen)
2. Match creation (browse/discovery logic)
3. Like functionality (profile interactions)
4. Profile view tracking (if desired)

All functions are ready to use - just add them where the respective actions occur in your app!
