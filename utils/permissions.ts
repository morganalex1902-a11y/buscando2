import { PermissionsAndroid, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export async function requestCameraPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      console.log('📷 Camera permissions handled by browser on web');
      return true;
    }

    console.log('📷 Requesting camera permission...');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    const granted = status === 'granted';
    console.log(`📷 Camera permission ${granted ? '✅ granted' : '❌ denied'}`);
    return granted;
  } catch (error) {
    console.error('❌ Error requesting camera permission:', error);
    return false;
  }
}

export async function requestMicrophonePermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      console.log('🎤 Microphone permissions handled by browser on web');
      return true;
    }

    console.log('🎤 Requesting microphone permission...');

    if (Platform.OS === 'android') {
      const status = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
      );
      const granted = status === PermissionsAndroid.RESULTS.GRANTED;
      console.log(`🎤 Microphone permission ${granted ? '✅ granted' : '❌ denied'}`);
      return granted;
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    const granted = status === 'granted';
    console.log(`🎤 Microphone permission ${granted ? '✅ granted' : '❌ denied'}`);
    return granted;
  } catch (error) {
    console.error('❌ Error requesting microphone permission:', error);
    return false;
  }
}

export async function requestCallPermissions(): Promise<{
  camera: boolean;
  microphone: boolean;
}> {
  try {
    console.log('📞 Requesting call permissions (camera + microphone)...');

    if (Platform.OS === 'web') {
      console.log('📞 Call permissions handled by browser on web');
      return {
        camera: true,
        microphone: true,
      };
    }

    if (Platform.OS === 'android') {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.CAMERA,
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      ]);

      const camera = result[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED;
      const microphone = result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;

      console.log(`📞 Camera permission ${camera ? '✅ granted' : '❌ denied'}`);
      console.log(`📞 Microphone permission ${microphone ? '✅ granted' : '❌ denied'}`);

      return {
        camera,
        microphone,
      };
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    const granted = status === 'granted';

    console.log(`📞 Call permissions ${granted ? '✅ granted' : '❌ denied'}`);

    return {
      camera: granted,
      microphone: granted,
    };
  } catch (error) {
    console.error('❌ Error requesting call permissions:', error);
    return {
      camera: false,
      microphone: false,
    };
  }
}
