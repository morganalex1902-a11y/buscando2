import { useCallback, useState } from 'react';

export type CallType = 'audio' | 'video';

export interface AgoraConfig {
  appId: string;
  token: string | null;
  channelName: string;
  uid: number;
  callType: CallType;
}

export interface RemoteUser {
  uid: number;
  videoEnabled: boolean;
  audioEnabled: boolean;
}

export interface AgoraRTCState {
  isInitialized: boolean;
  isJoined: boolean;
  localUid: number | null;
  remoteUsers: RemoteUser[];
  error: string | null;
  isLoading: boolean;
}

export interface VideoCanvas {
  uid: number;
  renderMode: number;
}

export function useAgoraRTC(config: AgoraConfig | null) {
  const [state] = useState<AgoraRTCState>({
    isInitialized: false,
    isJoined: false,
    localUid: null,
    remoteUsers: [],
    error: 'Agora RTC is not supported on web',
    isLoading: false,
  });

  const toggleMute = useCallback(async (muted: boolean) => {
    console.warn('Mute not supported on web');
  }, []);

  const toggleVideo = useCallback(async (enabled: boolean) => {
    console.warn('Video toggle not supported on web');
  }, []);

  const switchCamera = useCallback(async () => {
    console.warn('Camera switch not supported on web');
  }, []);

  const cleanup = useCallback(async () => {
    console.warn('Cleanup not supported on web');
  }, []);

  return {
    ...state,
    toggleMute,
    toggleVideo,
    switchCamera,
    cleanup,
    rtcEngine: null,
  };
}

export function useAgoraVideoCanvas(
  uid: number | null,
  isLocal: boolean = false
): VideoCanvas | null {
  if (!uid) return null;

  return {
    uid,
    renderMode: 1,
  };
}
