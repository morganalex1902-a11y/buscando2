// Supabase Edge Function: send-push-notification
//
// Sends push notifications via Expo's Push Notification Service.
// This function queries the push_notification_tokens table to find
// the recipient's token(s) and sends via Expo API.
//
// Required env vars:
//   EXPO_ACCESS_TOKEN     = Expo access token (set via `supabase secrets set`)
//
// Request body:
//   {
//     recipientId: string,
//     title: string,
//     body: string,
//     data?: Record<string, string>
//   }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN')!;

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  ttl?: number;
  expiration?: number;
}

async function sendViaExpoAPI(messages: ExpoPushMessage[]): Promise<any> {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${EXPO_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Expo API error: ${response.status} ${error}`);
  }

  return await response.json();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const body = await req.json();
    const { recipientId, title, body: messageBody, data } = body || {};

    if (!recipientId || !title || !messageBody) {
      return new Response(
        JSON.stringify({ error: 'recipientId, title, and body are required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Query for all tokens for this recipient (both Expo and FCM tokens)
    const { data: tokens, error } = await supabase
      .from('push_notification_tokens')
      .select('token, platform')
      .eq('user_id', recipientId);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, reason: 'no push tokens for recipient' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Filter for Expo tokens (iOS and Android with expo platform)
    const expoTokens = tokens
      .filter((t: any) => t.platform === 'ios' || t.platform === 'android')
      .map((t: any) => t.token);

    if (expoTokens.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, reason: 'no Expo tokens for recipient' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Build Expo push messages
    const messages: ExpoPushMessage[] = expoTokens.map((token: string) => ({
      to: token,
      title,
      body: messageBody,
      data: data || {},
      ttl: 60 * 60 * 24, // 24 hours
    }));

    // Send via Expo API
    const result = await sendViaExpoAPI(messages);

    return new Response(JSON.stringify({ ok: true, result }), {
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
