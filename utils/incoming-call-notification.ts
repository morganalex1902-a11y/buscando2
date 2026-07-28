import { Platform } from 'react-native';

let notifee: any = null;
let AndroidImportance: any = null;
let AndroidCategory: any = null;
let AndroidVisibility: any = null;
let EventType: any = null;

function getNotifee() {
  if (notifee) return notifee;
  try {
    const mod = require('@notifee/react-native');
    notifee = mod.default;
    AndroidImportance = mod.AndroidImportance;
    AndroidCategory = mod.AndroidCategory;
    AndroidVisibility = mod.AndroidVisibility;
    EventType = mod.EventType;
    return notifee;
  } catch (error) {
    console.warn('⚠️ Notifee not available:', error instanceof Error ? error.message : error);
    return null;
  }
}

export const INCOMING_CALL_CHANNEL_ID = 'incoming_calls';
const INCOMING_CALL_NOTIFICATION_ID = 'incoming-call';

export async function ensureIncomingCallChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const n = getNotifee();
  if (!n) return;

  try {
    await n.createChannel({
      id: INCOMING_CALL_CHANNEL_ID,
      name: 'Incoming Calls',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
      vibrationPattern: [300, 500, 300, 500],
      bypassDnd: true,
      visibility: AndroidVisibility.PUBLIC,
    });
  } catch (error) {
    console.warn('⚠️ Failed to create incoming call channel:', error);
  }
}

export interface IncomingCallPayload {
  callInvitationId?: string;
  callerName?: string;
  callType?: 'voice' | 'video' | string;
  callerId?: string;
}

export async function displayIncomingCallNotification(payload: IncomingCallPayload): Promise<void> {
  if (Platform.OS !== 'android') return;
  const n = getNotifee();
  if (!n) return;

  try {
    await ensureIncomingCallChannel();

    const callerName = payload.callerName || 'Someone';
    const isVideo = payload.callType === 'video';
    const title = isVideo ? `Incoming video call` : `Incoming call`;
    const body = `${callerName} is calling you...`;

    await n.displayNotification({
      id: INCOMING_CALL_NOTIFICATION_ID,
      title,
      body,
      data: {
        type: 'call',
        callInvitationId: payload.callInvitationId || '',
        callerId: payload.callerId || '',
        callType: payload.callType || 'voice',
      },
      android: {
        channelId: INCOMING_CALL_CHANNEL_ID,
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
  } catch (error) {
    console.warn('⚠️ Failed to display incoming call notification:', error);
  }
}

export async function dismissIncomingCallNotification(): Promise<void> {
  const n = getNotifee();
  if (!n) return;
  try {
    await n.cancelNotification(INCOMING_CALL_NOTIFICATION_ID);
  } catch (error) {
    // Silent
  }
}

export function getNotifeeEventType() {
  getNotifee();
  return EventType;
}
