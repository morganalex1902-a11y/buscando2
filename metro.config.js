const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add react-native-reanimated to the assetExts
config.transformer.unstable_allowRequireContext = true;

module.exports = config;
