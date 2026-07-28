/**
 * Expo config plugin that resolves the AndroidManifest merge conflict
 * between expo-notifications and @react-native-firebase/messaging.
 *
 * Both libraries inject:
 *   <meta-data android:name="com.google.firebase.messaging.default_notification_icon" .../>
 *   <meta-data android:name="com.google.firebase.messaging.default_notification_color" .../>
 *
 * This plugin adds tools:replace to those tags in the app manifest so the
 * expo-notifications values win and the merge succeeds.
 */
const { withAndroidManifest } = require('@expo/config-plugins');

const TARGET_META = [
  'com.google.firebase.messaging.default_notification_icon',
  'com.google.firebase.messaging.default_notification_color',
  'com.google.firebase.messaging.default_notification_channel_id',
];

function withFcmMetaFix(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    // Ensure tools namespace is declared
    manifest.$ = manifest.$ || {};
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    const application = manifest.application?.[0];
    if (!application) return cfg;

    application['meta-data'] = application['meta-data'] || [];

    for (const meta of application['meta-data']) {
      const name = meta?.$?.['android:name'];
      if (TARGET_META.includes(name)) {
        meta.$['tools:replace'] = 'android:resource';
      }
    }

    return cfg;
  });
}

module.exports = withFcmMetaFix;
