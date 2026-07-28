/**
 * App entry point.
 *
 * This file MUST register the FCM background message handler BEFORE the
 * Expo Router entry runs. That's what enables true CallKit-style ringing
 * when the app process has been fully killed (swiped away from recents).
 *
 * Server-side, the call push must be sent as a DATA-ONLY FCM v1 message
 * (no `notification` block). Otherwise Android shows a regular tray
 * notification but never wakes this background handler from a killed state.
 */

// Register Firebase background handler first
try {
  const messaging = require('@react-native-firebase/messaging').default;

  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    try {
      const data = remoteMessage?.data || {};

      // Only handle our call payloads here — everything else is delivered
      // by the system tray via Expo's notification messages.
      if (data.type !== 'call' && !data.callInvitationId) {
        return;
      }

      const notifee = require('@notifee/react-native').default;
      const {
        AndroidImportance,
        AndroidCategory,
        AndroidVisibility,
      } = require('@notifee/react-native');

      // Make sure the high-priority call channel exists in this process too.
      await notifee.createChannel({
        id: 'incoming_calls',
        name: 'Incoming Calls',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
        vibrationPattern: [300, 500, 300, 500],
        bypassDnd: true,
        visibility: AndroidVisibility.PUBLIC,
      });

      const callerName = data.callerName || data.senderName || 'Someone';
      const isVideo = data.callType === 'video';
      const title = isVideo ? 'Incoming video call' : 'Incoming call';
      const body = `${callerName} is calling you...`;

      await notifee.displayNotification({
        id: 'incoming-call',
        title,
        body,
        data: {
          type: 'call',
          callInvitationId: String(data.callInvitationId || ''),
          callerId: String(data.callerId || data.senderId || ''),
          callType: String(data.callType || 'voice'),
        },
        android: {
          channelId: 'incoming_calls',
          category: AndroidCategory.CALL,
          importance: AndroidImportance.HIGH,
          visibility: AndroidVisibility.PUBLIC,
          ongoing: true,
          autoCancel: false,
          loopSound: true,
          sound: 'default',
          smallIcon: 'notification_icon',
          color: '#E91E63',
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
          fullScreenAction: {
            id: 'default',
            launchActivity: 'default',
          },
          actions: [
            {
              title: 'Decline',
              pressAction: { id: 'decline-call' },
            },
            {
              title: 'Accept',
              pressAction: {
                id: 'accept-call',
                launchActivity: 'default',
              },
            },
          ],
        },
      });
    } catch (err) {
      console.warn('[FCM bg] failed to display call notification:', err);
    }
  });
} catch (err) {
  // Firebase messaging may not be available in every environment (e.g. web/Expo Go).
  console.warn('[FCM bg] messaging not available:', err && err.message ? err.message : err);
}

// Boot the actual app
require('expo-router/entry');
