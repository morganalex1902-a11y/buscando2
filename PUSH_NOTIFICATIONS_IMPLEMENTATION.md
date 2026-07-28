# Push Notifications Implementation - March 25, 2026

## Overview
Implemented end-to-end push notifications for call invitations in the React Native/Expo app with Supabase backend.

## Problem Statement
User was testing calling features between a web client and mobile app. Calls initiated from the website didn't trigger notifications on the mobile app, so incoming calls went undetected unless the app was already open. The app relied entirely on Supabase Realtime listeners, which only work if the recipient is actively using the app.

## Changes Made

### 1. Database - Push Notification Tokens Table ✅
**Created:** `push_notification_tokens` table

```sql
CREATE TABLE IF NOT EXISTS push_notification_tokens (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (user_id, platform)
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user_id ON push_notification_tokens(user_id);
```

**Purpose:** Stores Expo push notification tokens for each user/platform combination
**RLS Policies:**
- Users can insert/update their own tokens
- Users can read their own tokens
- Service role can query all tokens (for Edge Functions)

### 2. RLS Policies - Updated for Token Management ✅
Updated Row Level Security policies to allow authenticated users to manage their push tokens:
- `Allow authenticated users to insert own tokens`
- `Allow authenticated users to update own tokens`
- `Allow authenticated users to read own tokens`
- `Allow service role to read all tokens` (for Edge Function)

### 3. Edge Function - Push Notification Sender ✅
**Already Deployed:** `send-push-notification` Edge Function

**Location:** `/functions/v1/send-push-notification`

**Functionality:**
- Accepts POST requests with `recipientId`, `title`, `body`, and optional `data`
- Queries `push_notification_tokens` table for user's registered tokens
- Sends notifications via Expo Push Notification API
- Handles multiple tokens (iOS + Android)
- Returns success/error response with notification count

**Code:** Already in place, sends to Expo API (`https://exp.host/--/api/v2/push/send`)

### 4. App-Side Integration - Already Implemented ✅
**Files involved:**
- `hooks/use-push-notifications.ts` - Registers push tokens on app startup
- `utils/push-notifications.ts` - Functions to send notifications
- `hooks/use-call.ts` - Triggers notifications when calls are initiated

**Flow:**
1. App starts → `usePushNotifications` hook initializes
2. Requests notification permissions from OS
3. Calls `registerForPushNotifications()` → Gets Expo token
4. Token saved to `push_notification_tokens` table
5. When call initiated → `sendCallNotification()` triggered
6. Backend Edge Function called → Sends push notification to recipient
7. Notification received on device → Opens incoming call modal

## Testing Status

### What Works
✅ Database table created and ready  
✅ RLS policies configured  
✅ Edge Function deployed  
✅ App code already implements full flow  

### What Needs Testing
⏳ Push token registration on development build
- User must allow notification permissions when app prompts
- Tokens will appear in `push_notification_tokens` table
- Check database: `SELECT * FROM push_notification_tokens;`

⏳ Full call flow
- Website: Initiate call to app user
- App: Receive push notification
- App: Display incoming call modal
- Accept/decline call from app

## Current Dev Build Status
- ✅ Development build installed on device
- ✅ No new build needed for backend changes
- ⏳ Awaiting user test of notification flow

## Next Steps

1. **Launch dev build on device**
2. **Allow notification permissions** when prompted (critical!)
3. **Log in to app account**
4. **From website, call the app user**
5. **Verify push notification received on device**
6. **Check database for registered tokens:**
   ```sql
   SELECT * FROM push_notification_tokens;
   ```

## Key Files Reference

| File | Purpose |
|------|---------|
| `hooks/use-push-notifications.ts` | Registers tokens on app startup |
| `utils/push-notifications.ts` | Sends notifications via Edge Function |
| `hooks/use-call.ts` (lines 168-174) | Triggers push notification during call initiation |
| Supabase Edge Function | `send-push-notification` - Backend notification sender |

## Troubleshooting

### No tokens in database after app launch
- Check if notification permissions were allowed
- Review app console for error messages
- Ensure user is authenticated before hook runs

### Notifications not received
- Verify tokens in database: `SELECT * FROM push_notification_tokens;`
- Check Edge Function logs in Supabase dashboard
- Ensure Expo token is valid

### "No push tokens found for user" error
- User hasn't allowed notification permissions
- Token registration failed during app startup
- Database query failing (check RLS policies)

## Environment
- **Project Type:** React Native/Expo + Supabase
- **Backend Project ID:** `gqbiflesbamahbncditg`
- **Database:** Postgres 17.6.1
- **Notification Service:** Expo Push Notifications API
- **Real-time Updates:** Supabase Realtime (supplementary)

## Architecture Summary

```
User initiates call on website
    ↓
Call invitations created in DB
    ↓
useCall.ts triggers sendCallNotification()
    ↓
Edge Function: send-push-notification
    ↓
Queries push_notification_tokens for recipient
    ↓
Sends to Expo Push API
    ↓
Device receives notification
    ↓
App shows incoming call modal
```

## Deployment Notes
- Database changes: Execute SQL migrations on shared Supabase project
- Edge Function: Already deployed, no changes needed
- App code: No changes needed, dev build can use new backend immediately
- No impact to website - changes are app-specific

---
**Date:** March 25, 2026  
**Status:** Implementation complete, awaiting user testing
