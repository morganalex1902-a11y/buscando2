const DEFAULT_MODEL = 'home-page';
const DEFAULT_BASE_URL = 'https://cdn.builder.io/api/v1/content';

function getBuilderConfig(env = process.env) {
  const apiKey = env.EXPO_PUBLIC_BUILDER_API_KEY || env.NEXT_PUBLIC_BUILDER_API_KEY || '';
  const model = env.EXPO_PUBLIC_BUILDER_MODEL || env.NEXT_PUBLIC_BUILDER_MODEL || DEFAULT_MODEL;
  const entry = env.EXPO_PUBLIC_BUILDER_ENTRY || env.NEXT_PUBLIC_BUILDER_ENTRY || '';
  const baseUrl = env.EXPO_PUBLIC_BUILDER_BASE_URL || env.NEXT_PUBLIC_BUILDER_BASE_URL || DEFAULT_BASE_URL;

  const contentUrl = entry
    ? `${baseUrl}/${encodeURIComponent(model)}/${encodeURIComponent(entry)}?apiKey=${encodeURIComponent(apiKey)}`
    : `${baseUrl}/${encodeURIComponent(model)}?apiKey=${encodeURIComponent(apiKey)}&limit=1`;

  return {
    apiKey,
    model,
    entry,
    baseUrl,
    contentUrl,
  };
}

async function fetchBuilderContent(options = {}) {
  const config = getBuilderConfig(options.env);

  if (!config.apiKey) {
    return {
      data: null,
      error: 'Missing Builder API key. Set EXPO_PUBLIC_BUILDER_API_KEY in your environment.',
      config,
    };
  }

  try {
    const response = await fetch(config.contentUrl, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Builder request failed (${response.status}): ${message}`);
    }

    const payload = await response.json();
    const items = Array.isArray(payload) ? payload : payload.results || [payload];
    const content = items[0] || null;
    const normalized = content && typeof content === 'object' && content.data && typeof content.data === 'object'
      ? { ...content, ...content.data }
      : content;

    return {
      data: normalized,
      error: null,
      config,
    };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Unknown Builder error',
      config,
    };
  }
}

module.exports = {
  getBuilderConfig,
  fetchBuilderContent,
};
