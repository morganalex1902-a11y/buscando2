import { Platform } from 'react-native';

export type AudioRoute = 'speaker' | 'earpiece' | 'bluetooth';

/**
 * Audio routing helper for React Native calls
 * Handles speaker vs earpiece selection for voice calls on mobile
 * The Agora SDK handles most of the heavy lifting for audio routing
 */

let currentAudioRoute: AudioRoute = 'earpiece';
let isInitialized = false;

/**
 * Initialize audio routing based on platform
 * On iOS: defaults to earpiece for voice calls (Agora SDK manages this)
 * On Android: defaults to speaker (user preference)
 */
export function initializeAudioRouting(): void {
  if (isInitialized) {
    console.log('🔊 Audio routing already initialized');
    return;
  }

  if (Platform.OS === 'ios') {
    currentAudioRoute = 'earpiece';
    console.log('🔊 Audio routing initialized for iOS: earpiece (managed by Agora SDK)');
  } else if (Platform.OS === 'android') {
    currentAudioRoute = 'speaker';
    console.log('🔊 Audio routing initialized for Android: speaker');
  } else if (Platform.OS === 'web') {
    console.log('🔊 Audio routing not applicable on web (browser handles it)');
  }

  isInitialized = true;
}

/**
 * Get current audio route
 */
export function getCurrentAudioRoute(): AudioRoute {
  return currentAudioRoute;
}

/**
 * Set audio route (speaker/earpiece)
 * Note: The Agora SDK controls actual audio routing on iOS
 * This tracks the user preference for Android and provides logging
 */
export function setAudioRoute(route: AudioRoute): void {
  if (Platform.OS === 'web') {
    console.warn('⚠️ Audio routing not supported on web');
    return;
  }

  currentAudioRoute = route;
  console.log(`🔊 Audio route preference set to: ${route}`);

  // Ensure initialization
  if (!isInitialized) {
    initializeAudioRouting();
  }

  // On iOS, Agora SDK handles audio routing automatically based on headphone/speaker state
  // On Android, the routing preference may be used by Agora SDK
  if (Platform.OS === 'ios') {
    console.log('🔊 iOS: Audio routing managed by Agora SDK and OS audio session');
  } else if (Platform.OS === 'android') {
    console.log(`🔊 Android: Audio will route to ${route}`);
  }
}

/**
 * Toggle between speaker and earpiece
 * On iOS: Agora handles this automatically based on device state
 * On Android: Request the preference change
 */
export function toggleSpeaker(enabled: boolean): void {
  if (Platform.OS === 'web') {
    console.warn('⚠️ Speaker toggle not supported on web');
    return;
  }

  const newRoute = enabled ? 'speaker' : 'earpiece';
  setAudioRoute(newRoute);

  console.log(`🔊 Speaker toggle: ${enabled ? 'ON (speaker)' : 'OFF (earpiece)'}`);
}

/**
 * Check if speaker is currently enabled
 */
export function isSpeakerEnabled(): boolean {
  return currentAudioRoute === 'speaker';
}

/**
 * Reset audio routing to defaults
 */
export function resetAudioRouting(): void {
  if (Platform.OS === 'ios') {
    currentAudioRoute = 'earpiece';
  } else if (Platform.OS === 'android') {
    currentAudioRoute = 'speaker';
  }
  console.log(`🔊 Audio routing reset to: ${currentAudioRoute}`);
}
