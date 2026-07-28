import { useCallback, useEffect, useRef, useState } from 'react';

let createAgoraRtcEngine: any = null;
let ChannelProfileType: any = null;
let ClientRoleType: any = null;
let AudioScenarioType: any = null;
let moduleNotAvailable = false;

try {
  const agoraModule = require('react-native-agora');
  createAgoraRtcEngine = agoraModule.createAgoraRtcEngine || agoraModule.default;
  ChannelProfileType = agoraModule.ChannelProfileType;
  ClientRoleType = agoraModule.ClientRoleType;
  AudioScenarioType = agoraModule.AudioScenarioType;
} catch (error) {
  console.warn('⚠️ react-native-agora is not available. Voice/video calls require a development build.');
  console.warn('Error:', error instanceof Error ? error.message : error);
  moduleNotAvailable = true;
}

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
  localVideoReady: boolean;
}

export interface VideoCanvas {
  uid: number;
  renderMode: number;
}

let rtcEngine: any = null;
let initializingPromise: Promise<any> | null = null;

function setRtcSpeakerphoneEnabled(enabled: boolean): void {
  if (!rtcEngine) {
    return;
  }

  try {
    if (typeof rtcEngine.setDefaultAudioRouteToSpeakerphone === 'function') {
      rtcEngine.setDefaultAudioRouteToSpeakerphone(enabled);
    }

    if (typeof rtcEngine.setEnableSpeakerphone === 'function') {
      rtcEngine.setEnableSpeakerphone(enabled);
    }
  } catch (error) {
    console.error('❌ Error setting speakerphone state:', error);
  }
}

async function initializeRtcEngine(appId: string, callType: CallType): Promise<any> {
  if (moduleNotAvailable) {
    throw new Error('Voice/video calling requires a development build. Expo Go is not supported.');
  }

  if (rtcEngine) {
    console.log('🎙️ RTC engine already exists, returning existing instance');
    return rtcEngine;
  }

  if (initializingPromise) {
    console.log('🎙️ RTC engine initialization in progress, waiting for promise...');
    return initializingPromise;
  }

  console.log(`🎙️ Creating new RTC engine for ${callType} call...`);

  initializingPromise = (async () => {
    try {
      if (!createAgoraRtcEngine) {
        throw new Error('createAgoraRtcEngine is not available');
      }

      console.log('🎙️ Calling createAgoraRtcEngine()...');
      const engine = createAgoraRtcEngine();
      console.log('🎙️ Engine created successfully');

      console.log('🎙️ Initializing engine with appId:', appId.substring(0, 10) + '...');
      const initializeResult = engine.initialize({
        appId,
        channelProfile:
          ChannelProfileType?.ChannelProfileCommunication ?? 0,
      });

      if (initializeResult < 0) {
        throw new Error(`Failed to initialize Agora engine (${initializeResult})`);
      }
      console.log('🎙️ Engine initialized successfully');

      const enableAudioResult = engine.enableAudio();
      if (enableAudioResult < 0) {
        throw new Error(`Failed to enable audio (${enableAudioResult})`);
      }

      const setClientRoleResult = engine.setClientRole?.(
        ClientRoleType?.ClientRoleBroadcaster ?? 1
      );
      if (typeof setClientRoleResult === 'number' && setClientRoleResult < 0) {
        throw new Error(`Failed to set client role (${setClientRoleResult})`);
      }

      const enableLocalAudioResult = engine.enableLocalAudio?.(true);
      if (typeof enableLocalAudioResult === 'number' && enableLocalAudioResult < 0) {
        throw new Error(`Failed to enable local audio (${enableLocalAudioResult})`);
      }

      if (typeof engine.muteLocalAudioStream === 'function') {
        engine.muteLocalAudioStream(false);
      }

      if (typeof engine.setAudioScenario === 'function') {
        engine.setAudioScenario(
          AudioScenarioType?.AudioScenarioDefault ?? 0
        );
      }

      if (callType === 'video') {
        console.log('📹 Enabling video for video call...');
        const enableVideoResult = engine.enableVideo();
        if (enableVideoResult < 0) {
          throw new Error(`Failed to enable video (${enableVideoResult})`);
        }
        console.log('📹 Video enabled successfully');

        console.log('📹 Setting video encoder configuration...');
        engine.setVideoEncoderConfiguration({
          dimensions: {
            width: 640,
            height: 480,
          },
          frameRate: 24,
          bitrate: 1000,
        });
        console.log('📹 Video encoder configured');

        console.log('📹 Enabling local video...');
        const enableLocalVideoResult = engine.enableLocalVideo?.(true);
        if (typeof enableLocalVideoResult === 'number' && enableLocalVideoResult < 0) {
          console.warn('⚠️ enableLocalVideo returned:', enableLocalVideoResult);
        } else {
          console.log('📹 Local video enabled');
        }
      }

      rtcEngine = engine;
      setRtcSpeakerphoneEnabled(true);
      return engine;
    } catch (error) {
      rtcEngine = null;
      throw error;
    } finally {
      initializingPromise = null;
    }
  })();

  return initializingPromise;
}

async function leaveChannel(): Promise<void> {
  if (!rtcEngine) {
    console.log('🎙️ No RTC engine to leave');
    return;
  }

  try {
    console.log('🎙️ Leaving Agora channel...');
    rtcEngine.leaveChannel();
    console.log('🎙️ Left Agora channel');
  } catch (error) {
    console.error('❌ Error leaving channel:', error);
  }
}

async function destroyRtcEngine(): Promise<void> {
  if (!rtcEngine) {
    console.log('🎙️ RTC engine already destroyed or null');
    return;
  }

  try {
    console.log('🎙️ Destroying RTC engine...');
    rtcEngine.removeAllListeners();
    console.log('🎙️ All listeners removed');

    rtcEngine.release();
    console.log('🎙️ RTC engine released');
  } catch (error) {
    console.error('❌ Error releasing RTC engine:', error);
  } finally {
    rtcEngine = null;
    initializingPromise = null;
    console.log('🎙️ RTC engine nullified, ready for next initialization');
  }
}

export function useAgoraRTC(config: AgoraConfig | null) {
  const [state, setState] = useState<AgoraRTCState>({
    isInitialized: false,
    isJoined: false,
    localUid: null,
    remoteUsers: [],
    error: null,
    isLoading: false,
    localVideoReady: false,
  });

  const eventHandlersRef = useRef<Map<string, Function>>(new Map());
  const cleanupDoneRef = useRef(false);

  useEffect(() => {
    if (!config) {
      setState({
        isInitialized: false,
        isJoined: false,
        localUid: null,
        remoteUsers: [],
        error: null,
        isLoading: false,
        localVideoReady: false,
      });
      destroyRtcEngine().catch((error) => {
        console.error('❌ Error resetting RTC engine:', error);
      });
      return;
    }

    cleanupDoneRef.current = false;
    let mounted = true;
    const eventHandlers = eventHandlersRef.current;

    const setupRTC = async () => {
      try {
        if (!mounted) return;

        // Capture the config channel name to validate handlers are for this call
        const callChannelName = config.channelName;

        console.log(`🎙️ setupRTC starting for ${config.callType} call on channel ${callChannelName}...`);

        // Clear old event handlers before setting up new engine
        console.log('🎙️ Clearing old event handlers...');
        eventHandlers.clear();
        console.log('🎙️ Old event handlers cleared');

        // Force cleanup of old engine before setting up new one
        console.log('🎙️ Cleaning up old engine before setting up new one...');
        await destroyRtcEngine();
        console.log('🎙️ Old engine cleaned up');

        console.log('📹 New call detected, resetting local video ready state...');
        setState((prev) => ({
          ...prev,
          isLoading: true,
          error: null,
          remoteUsers: [],
          localVideoReady: false,
        }));
        console.log('📹 localVideoReady reset to false');

        const engine = await initializeRtcEngine(config.appId, config.callType);
        console.log('🎙️ initializeRtcEngine returned engine:', engine ? 'valid' : 'null');

        if (!mounted || !engine) {
          throw new Error('Failed to initialize Agora RTC engine');
        }

        const handleUserJoined = (_connection: any, remoteUid: number) => {
          if (!mounted) return;

          console.log('👤 Remote Agora user joined:', remoteUid);
          console.log('📹 Call type:', config.callType);
          console.log('🎥 Current remote users:', state.remoteUsers);

          setState((prev) => {
            if (prev.remoteUsers.some((user) => user.uid === remoteUid)) {
              console.log('⚠️ Remote user already exists, skipping');
              return prev;
            }

            console.log('✅ Adding remote user to state');
            return {
              ...prev,
              remoteUsers: [
                ...prev.remoteUsers,
                { uid: remoteUid, videoEnabled: true, audioEnabled: true },
              ],
            };
          });
        };

        const handleUserOffline = (_connection: any, remoteUid: number) => {
          if (!mounted) return;

          setState((prev) => ({
            ...prev,
            remoteUsers: prev.remoteUsers.filter((user) => user.uid !== remoteUid),
          }));
        };

        const channelMediaOptions = {
          publishMicrophoneTrack: true,
          publishCameraTrack: config.callType === 'video',
          autoSubscribeAudio: true,
          autoSubscribeVideo: config.callType === 'video',
          clientRoleType: ClientRoleType?.ClientRoleBroadcaster ?? 1,
        };

        const handleJoinChannelSuccess = (connection: any, elapsed: number) => {
          if (!mounted) return;

          console.log('📹 Channel join successful, publishing options:', {
            publishMicrophone: true,
            publishCamera: config.callType === 'video',
            autoSubscribeVideo: config.callType === 'video',
          });

          const updateOptionsResult = engine.updateChannelMediaOptions?.(channelMediaOptions);
          if (typeof updateOptionsResult === 'number' && updateOptionsResult < 0) {
            console.error('❌ Failed to update channel media options after join:', updateOptionsResult);
          }

          setState((prev) => ({
            ...prev,
            isInitialized: true,
            isJoined: true,
            localUid: connection?.localUid ?? config.uid,
            isLoading: false,
            error: null,
          }));

          console.log('✅ Joined Agora channel:', config.channelName, 'elapsed:', elapsed);
        };

        const handleError = (errorCode: number, message: string) => {
          if (!mounted) return;

          // Map common error codes
          const errorMap: {[key: number]: string} = {
            '-7': 'NOT_INITIALIZED - Engine not initialized',
            '-1': 'UNKNOWN - Unknown error',
            '-2': 'INVALID_ARGUMENT - Invalid argument',
            '0': 'OK - No error',
            '19': 'NO_AUTHORIZED - User not authorized',
            '167': 'TOKEN_EXPIRED - Token expired',
            '168': 'ALREADY_IN_CHANNEL - Already in channel',
          };

          const errorDesc = errorMap[String(errorCode)] || `Unknown error code: ${errorCode}`;
          console.error('❌ Agora runtime error:', { errorCode, message, description: errorDesc });

          setState((prev) => ({
            ...prev,
            error: message || `Agora error: ${errorCode} - ${errorDesc}`,
            isLoading: false,
          }));
        };

        const handleRemoteVideoStateChanged = (
          _connection: any,
          remoteUid: number,
          stateCode: number
        ) => {
          if (!mounted) return;

          console.log('🎥 Remote video state changed:', { remoteUid, stateCode, state: stateCode === 0 ? 'OFF' : 'ON' });

          setState((prev) => ({
            ...prev,
            remoteUsers: prev.remoteUsers.map((user) =>
              user.uid === remoteUid
                ? { ...user, videoEnabled: stateCode !== 0 }
                : user
            ),
          }));
        };

        const handleConnectionStateChanged = (
          _connection: any,
          connectionState: number,
          reason: number
        ) => {
          if (!mounted) return;

          console.log('🌐 Agora connection state changed:', { connectionState, reason });

          if (connectionState === 5) {
            setState((prev) => ({
              ...prev,
              error: `Agora connection failed (${reason})`,
              isLoading: false,
            }));
          }
        };

        const handleLocalAudioStateChanged = (
          _connection: any,
          audioState: number,
          reason: number
        ) => {
          if (!mounted) return;

          console.log('🎤 Local audio state changed:', { audioState, reason });

          if (audioState === 3) {
            setState((prev) => ({
              ...prev,
              error: `Local audio failed (${reason})`,
              isLoading: false,
            }));
          }
        };

        const handleFirstLocalAudioFramePublished = (_connection: any, elapsed: number) => {
          if (!mounted) return;

          console.log('🎙️ First local audio frame published:', { elapsed });
        };

        const handleFirstRemoteAudioFrame = (
          _connection: any,
          remoteUid: number,
          elapsed: number
        ) => {
          if (!mounted) return;

          console.log('🔉 First remote audio frame received:', { remoteUid, elapsed });
        };

        const handleAudioRoutingChanged = (routing: number) => {
          if (!mounted) return;

          console.log('🔀 Agora audio route changed:', { routing });
        };

        const handleRequestToken = () => {
          if (!mounted) return;

          setState((prev) => ({
            ...prev,
            error: 'Agora token expired. Rejoin is required.',
            isLoading: false,
          }));
        };

        const handleRemoteAudioStateChanged = (
          _connection: any,
          remoteUid: number,
          stateCode: number
        ) => {
          if (!mounted) return;

          console.log('🔊 Remote audio state changed:', { remoteUid, stateCode });

          setState((prev) => ({
            ...prev,
            remoteUsers: prev.remoteUsers.map((user) =>
              user.uid === remoteUid
                ? { ...user, audioEnabled: stateCode !== 0 }
                : user
            ),
          }));
        };

        const handleFirstRemoteVideoFrame = (
          _connection: any,
          remoteUid: number,
          elapsed: number
        ) => {
          if (!mounted) return;

          console.log('📹 First remote video frame received:', { remoteUid, elapsed });
        };

        const handleFirstLocalVideoFrame = (elapsed: number) => {
          if (!mounted) return;

          // Double-check this is for the current call by verifying the channel
          // If config has changed, ignore this event
          if (!config || config.channelName !== callChannelName) {
            console.log('📹 ⚠️ Ignoring local video frame from previous call (channel mismatch)');
            return;
          }

          console.log('📹 First local video frame published for channel:', callChannelName, { elapsed });
          console.log('📹 Local video is now streaming and should be visible on uid:0 canvas');

          // Only update state if this is for the current call
          setState((prev) => {
            if (prev.localVideoReady) {
              console.log('📹 Local video already ready, skipping duplicate event');
              return prev;
            }
            console.log('📹 Setting localVideoReady to true for channel:', callChannelName);
            return {
              ...prev,
              localVideoReady: true,
            };
          });
        };

        const handleVideoFrameReceived = (uid: number, frame: any) => {
          if (!mounted) return;

          console.log('📹 Video frame received for uid:', uid);
        };

        const handleLocalVideoStateChanged = (
          _connection: any,
          videoState: number,
          reason: number
        ) => {
          if (!mounted) return;

          const stateMap = {
            0: 'STOPPED',
            1: 'CAPTURING',
            2: 'ENCODING',
            3: 'FAILED',
          };

          console.log('📹 Local video state changed:', {
            state: stateMap[videoState as keyof typeof stateMap] || videoState,
            reason,
          });
        };

        console.log('🎙️ Registering Agora RTC event listeners for', config.callType, 'call');

        engine.addListener('onUserJoined', handleUserJoined);
        engine.addListener('onUserOffline', handleUserOffline);
        engine.addListener('onJoinChannelSuccess', handleJoinChannelSuccess);
        engine.addListener('onError', handleError);
        engine.addListener('onConnectionStateChanged', handleConnectionStateChanged);
        engine.addListener('onLocalAudioStateChanged', handleLocalAudioStateChanged);
        engine.addListener('onFirstLocalAudioFramePublished', handleFirstLocalAudioFramePublished);
        engine.addListener('onFirstRemoteAudioFrame', handleFirstRemoteAudioFrame);
        engine.addListener('onAudioRoutingChanged', handleAudioRoutingChanged);
        engine.addListener('onRequestToken', handleRequestToken);
        engine.addListener('onRemoteVideoStateChanged', handleRemoteVideoStateChanged);
        engine.addListener('onRemoteAudioStateChanged', handleRemoteAudioStateChanged);

        if (config.callType === 'video') {
          engine.addListener('onFirstRemoteVideoFrame', handleFirstRemoteVideoFrame);
          engine.addListener('onFirstLocalVideoFramePublished', handleFirstLocalVideoFrame);
          engine.addListener('onLocalVideoStateChanged', handleLocalVideoStateChanged);
        }

        console.log('✅ All event listeners registered successfully');

        eventHandlers.set('onUserJoined', handleUserJoined);
        eventHandlers.set('onUserOffline', handleUserOffline);
        eventHandlers.set('onJoinChannelSuccess', handleJoinChannelSuccess);
        eventHandlers.set('onError', handleError);
        eventHandlers.set('onConnectionStateChanged', handleConnectionStateChanged);
        eventHandlers.set('onLocalAudioStateChanged', handleLocalAudioStateChanged);
        eventHandlers.set('onFirstLocalAudioFramePublished', handleFirstLocalAudioFramePublished);
        eventHandlers.set('onFirstRemoteAudioFrame', handleFirstRemoteAudioFrame);
        eventHandlers.set('onAudioRoutingChanged', handleAudioRoutingChanged);
        eventHandlers.set('onRequestToken', handleRequestToken);
        eventHandlers.set('onRemoteVideoStateChanged', handleRemoteVideoStateChanged);
        eventHandlers.set('onRemoteAudioStateChanged', handleRemoteAudioStateChanged);

        if (config.callType === 'video') {
          eventHandlers.set('onFirstRemoteVideoFrame', handleFirstRemoteVideoFrame);
          eventHandlers.set('onFirstLocalVideoFramePublished', handleFirstLocalVideoFrame);
          eventHandlers.set('onLocalVideoStateChanged', handleLocalVideoStateChanged);
        }

        const channelName = config.channelName.trim();

        if (!channelName) {
          throw new Error('Agora channel name is missing');
        }

        console.log('🎛️ Joining Agora channel:', {
          channelName,
          channelLength: channelName.length,
          uid: config.uid,
          hasToken: Boolean(config.token),
        });

        console.log('🎙️ About to call engine.joinChannel with:', {
          token: config.token ? `${config.token.substring(0, 20)}...` : 'null',
          channelName,
          uid: config.uid,
          hasToken: Boolean(config.token),
          mediaOptions: channelMediaOptions,
        });

        const joinResult = engine.joinChannel(
          config.token ?? '',
          channelName,
          config.uid,
          channelMediaOptions
        );

        console.log('🎙️ engine.joinChannel returned:', joinResult);

        if (joinResult < 0) {
          throw new Error(`Failed to join Agora channel (${joinResult})`);
        }

        console.log('✅ Join call succeeded, waiting for onJoinChannelSuccess callback...');
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to initialize RTC';

        console.error('❌ setupRTC error:', {
          message: errorMessage,
          error: error instanceof Error ? error.stack : error,
        });

        if (mounted) {
          setState((prev) => ({
            ...prev,
            error: errorMessage,
            isLoading: false,
          }));
        }
      }
    };

    setupRTC();

    return () => {
      mounted = false;

      if (!cleanupDoneRef.current && rtcEngine) {
        cleanupDoneRef.current = true;

        eventHandlers.forEach((handler, event) => {
          try {
            rtcEngine?.removeListener(event as any, handler as any);
          } catch (error) {
            console.error('Error removing listener:', event, error);
          }
        });

        eventHandlers.clear();
        leaveChannel().finally(() => {
          destroyRtcEngine().catch((error) => {
            console.error('❌ Error destroying RTC engine during cleanup:', error);
          });
        });
      }
    };
  }, [config]);

  const toggleMute = useCallback(async (muted: boolean) => {
    if (!rtcEngine) {
      return;
    }

    try {
      rtcEngine.muteLocalAudioStream(muted);
    } catch (error) {
      console.error('❌ Error toggling mute:', error);
    }
  }, []);

  const toggleVideo = useCallback(async (enabled: boolean) => {
    if (!rtcEngine) {
      console.warn('⚠️ Cannot toggle video: RTC engine not available');
      return;
    }

    try {
      console.log(`📹 Toggling local video: ${enabled ? 'ON' : 'OFF'}`);
      const enableResult = rtcEngine.enableLocalVideo(enabled);
      console.log(`📹 enableLocalVideo result: ${enableResult}`);

      const muteResult = rtcEngine.muteLocalVideoStream(!enabled);
      console.log(`📹 muteLocalVideoStream result: ${muteResult}`);

      if (!enabled) {
        setState((prev) => ({
          ...prev,
          localVideoReady: false,
        }));
      }
    } catch (error) {
      console.error('❌ Error toggling video:', error);
    }
  }, []);

  const switchCamera = useCallback(async () => {
    if (!rtcEngine) {
      return;
    }

    try {
      rtcEngine.switchCamera();
    } catch (error) {
      console.error('❌ Error switching camera:', error);
    }
  }, []);

  const setSpeakerphoneEnabled = useCallback(async (enabled: boolean) => {
    setRtcSpeakerphoneEnabled(enabled);
  }, []);

  const cleanup = useCallback(async () => {
    await leaveChannel();
    await destroyRtcEngine();
  }, []);

  const reinitializeLocalVideoRendering = useCallback(async () => {
    if (!rtcEngine) return;

    try {
      console.log('📹 Reinitializing local video rendering surface...');
      rtcEngine.muteLocalVideoStream(true);
      await new Promise(resolve => setTimeout(resolve, 50));
      rtcEngine.muteLocalVideoStream(false);
      console.log('📹 Local video rendering reinitialized');
    } catch (error) {
      console.error('❌ Error reinitializing local video rendering:', error);
    }
  }, []);

  return {
    ...state,
    toggleMute,
    toggleVideo,
    switchCamera,
    setSpeakerphoneEnabled,
    cleanup,
    rtcEngine,
    reinitializeLocalVideoRendering,
  };
}

export function useAgoraVideoCanvas(
  uid: number | null,
  isLocal: boolean = false
): VideoCanvas | null {
  if (uid === null && !isLocal) return null;

  return {
    uid: isLocal ? 0 : (uid ?? 0),
    renderMode: 1,
  };
}
