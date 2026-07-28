import { Platform } from 'react-native';
import * as Device from 'expo-device';
import { supabase } from './supabase';

/**
 * Registers the device's native FCM token with Supabase.
 *
 * This is separate from the Expo push token. We need the raw FCM token to
 * send data-only FCM v1 pushes that wake the killed-state background
 * handler in `index.js` (used for incoming calls).
 *
 * Stored in `push_notification_tokens` with platform = 'android-fcm'.
 */
export async function registerFcmToken(userId: string): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  if (!Device.isDevice) return null;

  let messaging: any;
  try {
    messaging = require('@react-native-firebase/messaging').default;
  } catch (err) {
    console.warn('⚠️ FCM messaging module not available:', err instanceof Error ? err.message : err);
    return null;
  }

  try {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === 1 /* AUTHORIZED */ ||
      authStatus === 2 /* PROVISIONAL */;

    if (!enabled) {
      console.log('⚠️ FCM permission not granted');
      return null;
    }

    // Make sure the device is registered for remote messages
    if (!messaging().isDeviceRegisteredForRemoteMessages) {
      try {
        await messaging().registerDeviceForRemoteMessages();
      } catch {}
    }

    const token = await messaging().getToken();
    if (!token) {
      console.warn('⚠️ FCM token was empty');
      return null;
    }

    console.log('✅ Got FCM token:', token.substring(0, 20) + '...');

    const { error } = await supabase
      .from('push_notification_tokens')
      .upsert(
        {
          user_id: userId,
          token,
          platform: 'android-fcm',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,platform' }
      );

    if (error) {
      console.error('❌ Error saving FCM token:', error);
      return null;
    }

    // Refresh on token rotation
    try {
      messaging().onTokenRefresh(async (newToken: string) => {
        try {
          await supabase
            .from('push_notification_tokens')
            .upsert(
              {
                user_id: userId,
                token: newToken,
                platform: 'android-fcm',
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,platform' }
            );
        } catch (e) {
          console.warn('⚠️ FCM token refresh save failed:', e);
        }
      });
    } catch {}

    return token;
  } catch (err) {
    console.warn('⚠️ FCM token registration failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function removeFcmToken(userId: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await supabase
      .from('push_notification_tokens')
      .delete()
      .match({ user_id: userId, platform: 'android-fcm' });
  } catch (err) {
    console.warn('⚠️ Failed to remove FCM token:', err);
  }
}
