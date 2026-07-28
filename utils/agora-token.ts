const AGORA_APP_ID = process.env.EXPO_PUBLIC_AGORA_APP_ID || process.env.NEXT_PUBLIC_AGORA_APP_ID || '';
const AGORA_TOKEN_URL =
  process.env.EXPO_PUBLIC_AGORA_TOKEN_URL ||
  process.env.NEXT_PUBLIC_AGORA_TOKEN_URL ||
  'https://www.buscandoamoreterno.com/api/agora/token';
const AGORA_CHANNEL_NAME_MAX_LENGTH = 64;
const AGORA_INVALID_CHANNEL_CHARACTERS = /[^a-zA-Z0-9 !#$%&()+\-:;<=>.?@[\]^_{|}~,]/g;

export interface AgoraTokenParams {
  channelName: string;
  uid: number;
  expirationTimeInSeconds?: number;
}

export interface AgoraTokenResponse {
  token: string | null;
  appId: string;
  channelName: string;
  uid: number;
}

export function sanitizeAgoraChannelName(channelName: string | null | undefined): string {
  return (channelName ?? '')
    .trim()
    .replace(AGORA_INVALID_CHANNEL_CHARACTERS, '')
    .slice(0, AGORA_CHANNEL_NAME_MAX_LENGTH);
}

export function resolveAgoraChannelName(
  channelName: string | null | undefined,
  userId1?: string | null,
  userId2?: string | null
): string {
  const sanitizedChannelName = sanitizeAgoraChannelName(channelName);

  if (!sanitizedChannelName) {
    if (userId1 && userId2) {
      return generateChannelName(userId1, userId2);
    }
    throw new Error('Agora channel name is missing or invalid');
  }

  // Normalize old formats to new format (match + 8 + 8)
  // Old formats include:
  // - call + 8 + 8 + suffix (e.g., call6999fe78cb17ffb2mnhv2t93)
  // - Full UUID format (e.g., 6999fe78-8da5-4e74-b899-9eaa44e7e078-cb17ffb2-5f16-4f8f-8ac0-ce1)
  const isOldFormat = sanitizedChannelName.startsWith('call') || sanitizedChannelName.includes('-');

  if (isOldFormat && userId1 && userId2) {
    return generateChannelName(userId1, userId2);
  }

  return sanitizedChannelName;
}

export async function generateAgoraToken({
  channelName,
  uid,
}: AgoraTokenParams): Promise<AgoraTokenResponse> {
  if (!AGORA_APP_ID) {
    throw new Error('Agora App ID not configured');
  }

  const resolvedChannelName = resolveAgoraChannelName(channelName);

  if (!AGORA_TOKEN_URL) {
    console.warn('⚠️ No Agora token endpoint configured. Falling back to joining without a token. This only works when the Agora App Certificate is disabled.');
    return {
      token: null,
      appId: AGORA_APP_ID,
      channelName: resolvedChannelName,
      uid,
    };
  }

  try {
    const params = new URLSearchParams({
      channel: resolvedChannelName,
      uid: String(uid),
    });

    const separator = AGORA_TOKEN_URL.includes('?') ? '&' : '?';
    const tokenUrl = `${AGORA_TOKEN_URL}${separator}${params.toString()}`;
    console.log('🔐 Token request URL:', tokenUrl);
    console.log('🔐 Fetching token from endpoint...');

    // Create a fetch with a timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      console.log('🔐 Fetch timeout triggered after 20 seconds');
      controller.abort();
    }, 20000); // 20 second timeout on the fetch itself

    const response = await fetch(tokenUrl, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    console.log('🔐 Token endpoint response status:', response.status);

    if (!response.ok) {
      let errorMessage = `Failed to generate Agora token (${response.status})`;

      try {
        const errorData = await response.json();
        errorMessage = errorData?.error || errorData?.message || errorMessage;
      } catch {
        const errorText = await response.text();
        if (errorText) {
          errorMessage = errorText;
        }
      }

      console.error('🔐 Token endpoint error:', errorMessage);
      throw new Error(errorMessage);
    }

    const data = (await response.json()) as Partial<AgoraTokenResponse> & { token?: string };
    console.log('🔐 Token received successfully, token length:', data.token?.length);

    return {
      token: data.token ?? null,
      appId: AGORA_APP_ID,
      channelName: resolvedChannelName,
      uid,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('❌ Token fetch aborted/timed out');
    } else {
      console.error('❌ Error generating Agora token:', error);
    }
    throw error instanceof Error
      ? error
      : new Error('Failed to generate Agora token');
  }
}

export function generateChannelName(userId1: string, userId2: string): string {
  const sorted = [userId1, userId2].sort();
  const id1 = sorted[0].replace(/-/g, '').slice(0, 8);
  const id2 = sorted[1].replace(/-/g, '').slice(0, 8);
  // Match website convention: match + 8 chars + 8 chars
  return sanitizeAgoraChannelName(`match${id1}${id2}`);
}

export function userIdToAgoraUid(userId: string): number {
  const hex = userId.replace(/-/g, '').slice(0, 8);
  const uid = parseInt(hex, 16) % 4294967295;
  return uid || 1; // Ensure we never return 0 (reserved for anonymous)
}
