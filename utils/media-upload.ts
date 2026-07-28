import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { supabase } from '@/utils/supabase';

export type MediaKind = 'image' | 'video';

export interface UploadedMedia {
  url: string;
  kind: MediaKind;
}

export async function pickMedia(kind: 'image' | 'video' | 'any' = 'any'): Promise<{
  uri: string;
  kind: MediaKind;
  ext: string;
} | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;

  const mediaTypes =
    kind === 'image'
      ? ImagePicker.MediaTypeOptions.Images
      : kind === 'video'
        ? ImagePicker.MediaTypeOptions.Videos
        : ImagePicker.MediaTypeOptions.All;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes,
    quality: 0.6,
    allowsEditing: false,
    videoMaxDuration: 60,
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const isVideo = asset.type === 'video';
  const ext = (asset.uri.split('.').pop() || (isVideo ? 'mp4' : 'jpg')).toLowerCase();
  return {
    uri: asset.uri,
    kind: isVideo ? 'video' : 'image',
    ext,
  };
}

// Hard cap to keep large uploads from OOM-ing the JS engine
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export async function uploadMedia(
  bucket: string,
  userId: string,
  file: { uri: string; kind: MediaKind; ext: string }
): Promise<UploadedMedia> {
  const filename = `${userId}/${Date.now()}.${file.ext}`;

  const contentType =
    file.kind === 'video'
      ? `video/${file.ext === 'mov' ? 'quicktime' : file.ext}`
      : `image/${file.ext === 'jpg' ? 'jpeg' : file.ext}`;

  // Size check — avoid OOM on large videos
  try {
    const info = await FileSystem.getInfoAsync(file.uri, { size: true } as any);
    const size = (info as any)?.size ?? 0;
    if (size && size > MAX_UPLOAD_BYTES) {
      throw new Error(
        `File is ${Math.round(size / (1024 * 1024))}MB. Max upload size is ${Math.round(
          MAX_UPLOAD_BYTES / (1024 * 1024)
        )}MB.`
      );
    }
  } catch (sizeErr: any) {
    if (sizeErr?.message?.startsWith('File is')) throw sizeErr;
    // ignore inability to read size, fall through to upload
  }

  // On web, FileSystem.uploadAsync isn't available — fall back to ArrayBuffer.
  if (Platform.OS === 'web') {
    const response = await fetch(file.uri);
    const arrayBuffer = await response.arrayBuffer();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(filename, arrayBuffer, { contentType, upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from(bucket).getPublicUrl(filename);
    return { url: data.publicUrl, kind: file.kind };
  }

  // On native, stream the file directly to Supabase Storage via REST.
  // This avoids loading the whole file into the JS heap.
  const session = await supabase.auth.getSession();
  const accessToken = session.data?.session?.access_token;
  const supabaseUrl =
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    '';
  const anonKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${filename}`;

  const result = await FileSystem.uploadAsync(uploadUrl, file.uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      'Content-Type': contentType,
      Authorization: `Bearer ${accessToken || anonKey}`,
      apikey: anonKey,
      'x-upsert': 'false',
      'cache-control': '3600',
    },
  });

  if (result.status < 200 || result.status >= 300) {
    let msg = `Upload failed (${result.status})`;
    try {
      const parsed = JSON.parse(result.body);
      msg = parsed?.message || parsed?.error || msg;
    } catch {}
    throw new Error(msg);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filename);
  return { url: data.publicUrl, kind: file.kind };
}

/**
 * Save a remote image/video URL to the device's photo gallery.
 */
export async function saveMediaToGallery(url: string, kind: MediaKind): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      // On web, just open in a new tab
      if (typeof window !== 'undefined') window.open(url, '_blank');
      return;
    }

    const perm = await MediaLibrary.requestPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to save media to your gallery.');
      return;
    }

    const ext = url.split('?')[0].split('.').pop() || (kind === 'video' ? 'mp4' : 'jpg');
    const localUri = `${FileSystem.cacheDirectory}download_${Date.now()}.${ext}`;
    const { uri } = await FileSystem.downloadAsync(url, localUri);
    await MediaLibrary.saveToLibraryAsync(uri);
    Alert.alert('Saved', `${kind === 'video' ? 'Video' : 'Image'} saved to your gallery.`);
  } catch (err: any) {
    console.error('Save media failed:', err);
    Alert.alert('Save failed', err?.message || 'Try again.');
  }
}
