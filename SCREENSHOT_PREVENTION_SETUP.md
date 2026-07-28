# Screenshot Prevention Setup

## Overview
Screenshot prevention has been integrated into your chat screens to prevent users from taking screenshots or screen recordings of sensitive chat content.

## Files Modified

### 1. **hooks/use-screenshot-prevention.ts** (NEW)
- Custom React hook that manages screenshot prevention
- Automatically enables screenshot prevention when the hook is used
- Automatically disables it when the component unmounts
- Works on both iOS and Android
- Gracefully handles missing module in development

### 2. **app/(tabs)/chat/[id].tsx**
- Integrated `useScreenshotPrevention(true)` hook
- Prevents screenshots/recordings while user is in a chat conversation
- Automatically disabled when user leaves the chat

### 3. **app.json**
- Added `react-native-prevent-screenshot` plugin
- Plugin ensures native code is built into the app

### 4. **package.json**
- Added `react-native-prevent-screenshot` dependency

## Building for Production

Since screenshot prevention requires native modules, you CANNOT use Expo Go. You must build with EAS Build.

### Step 1: Install Dependencies
```bash
npm install
# or
yarn install
```

### Step 2: Build for iOS
```bash
eas build --platform ios
```

### Step 3: Build for Android
```bash
eas build --platform android
```

### Step 4: Build Both at Once
```bash
eas build --platform all
```

## Testing

### In Development (Expo Go)
- The screenshot prevention module won't be available in Expo Go
- The app will still work, but screenshots won't be prevented
- You'll see a console warning (this is expected and normal)

### In Production Builds
After building with EAS and installing the app on a device:

**iOS:**
- Try taking a screenshot - you should get a notification/error that screenshots are not allowed
- Try screen recording - it should be blocked

**Android:**
- Try taking a screenshot - the capture will be blocked or show an error
- Try screen recording - it should be blocked

## How It Works

When a user opens a chat:
1. The `useScreenshotPrevention` hook activates
2. The native module is called to prevent screenshots
3. Any attempt to screenshot is blocked by the OS
4. When the user leaves the chat, protection is disabled

## Extending to Other Screens

To add screenshot prevention to other sensitive screens (like video calls):

```tsx
import { useScreenshotPrevention } from '@/hooks/use-screenshot-prevention';

export default function VoiceCallScreen() {
  // Enable screenshot prevention
  useScreenshotPrevention(true);
  
  // Rest of your component...
}
```

Or disable it temporarily:
```tsx
useScreenshotPrevention(false); // Disabled
```

## Notes

- Screenshot prevention works at the OS level (not JavaScript)
- It requires native compilation - Expo Go cannot support this
- Build time with EAS is typically 10-20 minutes
- You must have an EAS account linked to your Expo project (already configured)

## Troubleshooting

### Build fails with screenshot prevention
- Clear EAS cache: `eas build --clear-cache --platform all`
- Check that `react-native-prevent-screenshot` is in `package.json`
- Verify the plugin is listed in `app.json` plugins array

### Screenshots still work in production build
- Ensure you're using a production/release build (not a debug build)
- Some devices may have security limitations that allow screenshots regardless
- This varies by device manufacturer and OS version

## Next Steps
After testing screenshot prevention, you can:
1. Deploy to App Stores
2. Implement enhanced push notifications (next feature)
