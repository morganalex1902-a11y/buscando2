import { useRouter } from 'expo-router';

export const safeGoBack = (router: ReturnType<typeof useRouter>, fallbackRoute?: string) => {
  try {
    if (router.canGoBack?.()) {
      router.back();
    } else if (fallbackRoute) {
      router.replace(fallbackRoute as never);
    }
  } catch (error) {
    // If canGoBack is not available or back fails, try fallback
    if (fallbackRoute) {
      router.replace(fallbackRoute as never);
    }
  }
};
