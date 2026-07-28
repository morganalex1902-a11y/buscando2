// Supabase Edge Function: send-fcm-call
//
// Sends a DATA-ONLY FCM v1 push to a user's android-fcm token.
// Data-only (no `notification` block) is required so the killed-state
// background handler registered in index.js fires and shows the
// full-screen Notifee call UI even when the app process is dead.
//
// Required env vars (set via `supabase secrets set`):
//   FCM_PROJECT_ID                = Firebase project id
//   FCM_SERVICE_ACCOUNT_JSON      = full JSON string of the service account
//
// Request body:
//   {
//     recipientId: string,
//     callInvitationId: string,
//     callerId: string,
//     callerName: string,
//     callType: 'voice' | 'video'
//   }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { create, getNumericDate } from 'https://deno.land/x/djwt@v3.0.1/mod.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FCM_PROJECT_ID = Deno.env.get('FCM_PROJECT_ID')!;
const FCM_SERVICE_ACCOUNT_JSON = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON')!;

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri: string;
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const der = Uint8Array.from(atob(cleaned), (c) => c.charCodeAt(0));
  return await crypto.subtle.importKey(
    'pkcs8',
    der.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const sa: ServiceAccount = JSON.parse(FCM_SERVICE_ACCOUNT_JSON);
  const key = await importPrivateKey(sa.private_key);

  const jwt = await create(
    { alg: 'RS256', typ: 'JWT' },
    {
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri,
      iat: getNumericDate(0),
      exp: getNumericDate(60 * 60),
    },
    key
  );

  const res = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to get FCM access token: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  cachedAccessToken = {
    token: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return cachedAccessToken.token;
}

async function sendDataOnlyPush(fcmToken: string, data: Record<string, string>) {
  const accessToken = await getAccessToken();

  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: fcmToken,
          // NOTE: no `notification` block — data-only is what wakes the
          // killed-state background handler.
          data,
          android: {
            priority: 'HIGH',
            ttl: '60s',
          },
        },
      }),
    }
  );

  return { ok: res.ok, status: res.status, body: await res.text() };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const body = await req.json();
    const {
      recipientId,
      callInvitationId,
      callerId,
      callerName,
      callType,
    } = body || {};

    if (!recipientId || !callInvitationId) {
      return new Response(
        JSON.stringify({ error: 'recipientId and callInvitationId are required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: tokens, error } = await supabase
      .from('push_notification_tokens')
      .select('token')
      .eq('user_id', recipientId)
      .eq('platform', 'android-fcm');

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, reason: 'no FCM tokens for recipient' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const data = {
      type: 'call',
      callInvitationId: String(callInvitationId),
      callerId: String(callerId || ''),
      callerName: String(callerName || 'Someone'),
      callType: String(callType || 'voice'),
    };

    const results = await Promise.all(
      tokens.map((t: { token: string }) => sendDataOnlyPush(t.token, data))
    );

    return new Response(JSON.stringify({ ok: true, results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
