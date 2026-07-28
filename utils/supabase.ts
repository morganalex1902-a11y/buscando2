import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

type SupabaseGlobal = typeof globalThis & {
  __supabaseClient?: any;
  __supabaseAuthCleanupRegistered?: boolean;
};

const supabaseGlobal = globalThis as SupabaseGlobal;

// On native, use AsyncStorage so the session persists across app kills.
// On web, let supabase-js fall back to its default localStorage adapter.
let nativeStorage: any = undefined;
if (Platform.OS !== 'web') {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    if (AsyncStorage) {
      nativeStorage = AsyncStorage;
      console.log('✅ AsyncStorage initialized for session persistence');
    }
  } catch (err) {
    console.warn('⚠️ AsyncStorage not available — session will not persist:', err instanceof Error ? err.message : err);
  }
}

export const supabase =
  supabaseGlobal.__supabaseClient ?? createClient<any>(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: nativeStorage,
      autoRefreshToken: true,
      persistSession: nativeStorage ? true : false,
      detectSessionInUrl: false,
    },
  });

if (!supabaseGlobal.__supabaseClient) {
  supabaseGlobal.__supabaseClient = supabase;
}

if (typeof window !== 'undefined' && window.localStorage && !supabaseGlobal.__supabaseAuthCleanupRegistered) {
  supabase.auth.onAuthStateChange((event) => {
    if (event !== 'SIGNED_OUT') {
      return;
    }

    try {
      Object.keys(window.localStorage || {}).forEach((key) => {
        if (key.includes('supabase') || key.includes('auth')) {
          window.localStorage?.removeItem(key);
        }
      });
    } catch (err) {
      console.warn('Error clearing auth storage:', err);
    }
  });

  supabaseGlobal.__supabaseAuthCleanupRegistered = true;
}

export const getPublicImageUrl = (path: any, bucket = 'avatars') => {
  if (!path || path === 'undefined' || path === 'null' || path === '') return null;

  // If it's already a full URL, return it
  if (typeof path === 'string') {
    const trimmedPath = path.trim();
    if (trimmedPath.startsWith('http') || trimmedPath.startsWith('data:')) {
      return trimmedPath;
    }
  }

  // If Supabase is not configured, we can't get a public URL
  if (!supabaseUrl || !supabase) return null;

  // Handle case where path might be an object/JSON
  let cleanPath = typeof path === 'string' ? path.trim() : path;
  if (typeof path === 'object' && path.path) {
    cleanPath = path.path;
  } else if (typeof path === 'string' && path.startsWith('{')) {
    try {
      const parsed = JSON.parse(path);
      cleanPath = parsed.path || path;
    } catch {
      // Not JSON
    }
  }

  if (!cleanPath || typeof cleanPath !== 'string' || cleanPath === 'undefined' || cleanPath === 'null') {
    return null;
  }

  try {
    // Try to detect if the bucket name is already in the path
    let bucketToUse = bucket;
    let finalPath = cleanPath;

    const possibleBuckets = ['avatars', 'profiles', 'images', 'photos', 'public', 'user-images', 'user_images'];
    for (const b of possibleBuckets) {
      if (cleanPath.startsWith(b + '/')) {
        bucketToUse = b;
        finalPath = cleanPath.substring(b.length + 1);
        break;
      }
    }

    // Try detected or default bucket first
    const { data } = supabase.storage.from(bucketToUse).getPublicUrl(finalPath);

    // A URL is only "broken" if it points to the bucket root or contains 'undefined'/'null' as the filename
    const isUrlBroken = !data?.publicUrl ||
                        data.publicUrl.endsWith('/undefined') ||
                        data.publicUrl.endsWith('/null') ||
                        data.publicUrl.split('/').pop() === bucketToUse;

    if (isUrlBroken) {
      // Try other buckets
      for (const b of possibleBuckets) {
        if (b === bucketToUse) continue;
        const { data: bData } = supabase.storage.from(b).getPublicUrl(finalPath);
        const isBUrlBroken = !bData?.publicUrl ||
                             bData.publicUrl.endsWith('/undefined') ||
                             bData.publicUrl.endsWith('/null') ||
                             bData.publicUrl.split('/').pop() === b;

        if (!isBUrlBroken) {
          return bData.publicUrl;
        }
      }
    }

    return data?.publicUrl || null;
  } catch (err) {
    console.warn('Error getting public URL:', err);
    return null;
  }
};
