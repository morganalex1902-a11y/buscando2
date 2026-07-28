import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

let Notifications: any = null;
let notificationHandlerConfigured = false;

// Lazy load notifications to avoid SDK 53 Expo Go issues
function getNotifications() {
  if (Notifications) return Notifications;

  // Don't try to load on Expo Go (non-physical devices)
  if (!Device.isDevice) {
    return null;
  }

  try {
    Notifications = require('expo-notifications');
    return Notifications;
  } catch (error) {
    console.warn('⚠️ Push notifications not available:', error instanceof Error ? error.message : error);
    return null;
  }
}

// Configure notification handler only if we're on a device
function configureNotificationHandler() {
  if (notificationHandlerConfigured) return;
  try {
    const NotificationsModule = getNotifications();
    if (!NotificationsModule) return;

    NotificationsModule.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    notificationHandlerConfigured = true;
  } catch (error) {
    console.warn('⚠️ Could not configure push notifications:', error instanceof Error ? error.message : error);
  }
}

export async function registerForPushNotifications(userId: string): Promise<string | null> {
  console.log('🔔 registerForPushNotifications started for user:', userId);

  // Check if on physical device - Expo Go doesn't support push notifications on SDK 53+
  if (!Device.isDevice) {
    console.log('⚠️ Not a physical device - skipping push registration');
    return null;
  }

  try {
    const NotificationsModule = getNotifications();
    if (!NotificationsModule) {
      console.warn('⚠️ Push notifications module not available');
      return null;
    }

    console.log('✅ Notifications module available');

    // Configure handler if not already done
    configureNotificationHandler();

    let token: string | null = null;

    try {
      console.log('📋 Checking notification permissions...');
      const { status: existingStatus } = await NotificationsModule.getPermissionsAsync();
      console.log('Permission status:', existingStatus);
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        console.log('📢 Requesting notification permissions...');
        const { status } = await NotificationsModule.requestPermissionsAsync();
        finalStatus = status;
        console.log('New permission status:', finalStatus);
      }

      if (finalStatus !== 'granted') {
        console.log('⛔ Permission to get push notifications was denied');
        return null;
      }

      console.log('🎫 Getting push token...');
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;

      console.log('Project ID:', projectId);

      const tokenResponse = projectId
        ? await NotificationsModule.getExpoPushTokenAsync({ projectId })
        : await NotificationsModule.getExpoPushTokenAsync();
      token = tokenResponse?.data || null;

      console.log('Token response:', tokenResponse);

      if (!token) {
        console.warn('⚠️ Could not get push token');
        return null;
      }

      console.log('✅ Got token:', token.substring(0, 20) + '...');
    } catch (tokenError) {
      if (tokenError instanceof Error && tokenError.message?.includes('Expo Go')) {
        console.warn('⚠️ Push notifications not supported on Expo Go with SDK 53+. Use a development build instead.');
        return null;
      }

      if (
        tokenError instanceof Error &&
        (tokenError.message?.includes('Default FirebaseApp is not initialized') ||
          tokenError.message?.includes('fcm-credentials'))
      ) {
        console.warn('⚠️ Android push notifications are not configured in this build yet. Skipping push token registration.');
        return null;
      }

      throw tokenError;
    }

    // Determine platform
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    console.log('Platform:', platform);

    // Save token to database
    console.log('💾 Saving token to database for user:', userId);
    const { error } = await supabase
      .from('push_notification_tokens')
      .upsert({
        user_id: userId,
        token: token,
        platform: platform,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,platform',
      });

    if (error) {
      console.error('❌ Error saving push token to database:', error);
      return null;
    }

    console.log('✅ Token saved successfully to database');
    return token;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error('❌ Unexpected error in registerForPushNotifications:', errorMessage);

    if (
      errorMessage.includes('Expo Go') ||
      errorMessage.includes('expo-notifications') ||
      errorMessage.includes('Default FirebaseApp is not initialized') ||
      errorMessage.includes('fcm-credentials')
    ) {
      console.warn('⚠️ Push notifications not available (known issue):', errorMessage);
    } else {
      console.error('❌ Unknown error during push notification registration');
    }

    return null;
  }
}

export async function removePushToken(userId: string): Promise<void> {
  try {
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    
    await supabase
      .from('push_notification_tokens')
      .delete()
      .match({ user_id: userId, platform });
  } catch (error) {
    console.error('Error removing push token:', error);
  }
}

export async function sendPushNotification(
  recipientId: string,
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<void> {
  try {
    console.log('📤 Sending push notification:', { recipientId, title, body });

    const session = await supabase.auth.getSession();
    const token = session.data?.session?.access_token;

    if (!token) {
      console.error('❌ No auth token available');
      return;
    }

    // Call the Edge Function to send push notifications via Expo
    const response = await fetch(
      `${supabase.supabaseUrl}/functions/v1/send-push-notification`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId,
          title,
          body,
          data: data || {},
        }),
      }
    );

    console.log('📥 Edge Function response status:', response.status);

    if (!response.ok) {
      const error = await response.json();
      console.error('❌ Edge Function error:', error);
      return;
    }

    const result = await response.json();
    console.log('✅ Push notification sent successfully:', result);
  } catch (error) {
    console.error('❌ Error sending push notification:', error);
  }
}

export async function sendCallNotification(
  recipientId: string,
  callerName: string,
  callType: 'audio' | 'video',
  callInvitationId: string,
  callerId?: string
): Promise<void> {
  const title = callType === 'video' ? 'Incoming Video Call' : 'Incoming Call';
  const body = `${callerName} is calling...`;

  // Fire the standard Expo push (used for tray + foreground listener).
  await sendPushNotification(recipientId, title, body, {
    type: 'call',
    callInvitationId,
    callType,
    callerName,
    callerId: callerId || '',
  });

  // Also fire a DATA-ONLY FCM v1 push so the killed-state background
  // handler in index.js can show the full-screen ringer even when the
  // app process has been swiped away.
  try {
    const session = await supabase.auth.getSession();
    const token = session.data?.session?.access_token;
    if (!token) return;

    await fetch(`${supabase.supabaseUrl}/functions/v1/send-fcm-call`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipientId,
        callInvitationId,
        callerId: callerId || '',
        callerName,
        callType,
      }),
    });
  } catch (err) {
    console.warn('⚠️ send-fcm-call edge function failed:', err);
  }
}

export async function sendMessageNotification(
  recipientId: string,
  senderName: string,
  messagePreview: string,
  conversationId: string
): Promise<void> {
  const title = `Message from ${senderName}`;
  const body = messagePreview.length > 80 ? messagePreview.substring(0, 77) + '...' : messagePreview;

  await sendPushNotification(recipientId, title, body, {
    type: 'message',
    conversationId,
    senderName,
  });
}

export async function sendMatchNotification(
  recipientId: string,
  matchName: string,
  matchImageUrl?: string
): Promise<void> {
  const title = '🎉 New Match!';
  const body = `You matched with ${matchName}! Start chatting now.`;

  await sendPushNotification(recipientId, title, body, {
    type: 'match',
    matchName,
    matchImageUrl: matchImageUrl || '',
  });
}

export async function sendLikeNotification(
  recipientId: string,
  senderName: string,
  senderId: string
): Promise<void> {
  const title = '❤️ You Got a Like!';
  const body = `${senderName} likes your profile!`;

  await sendPushNotification(recipientId, title, body, {
    type: 'like',
    senderId,
    senderName,
  });
}

export async function sendProfileViewNotification(
  recipientId: string,
  viewerName: string,
  viewerId: string
): Promise<void> {
  const title = '👀 Profile View';
  const body = `${viewerName} viewed your profile!`;

  await sendPushNotification(recipientId, title, body, {
    type: 'profileView',
    viewerId,
    viewerName,
  });
}
