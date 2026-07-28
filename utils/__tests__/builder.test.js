const test = require('node:test');
const assert = require('node:assert/strict');
const { getBuilderConfig } = require('../builder');

test('getBuilderConfig uses Expo env and sensible defaults', () => {
  const config = getBuilderConfig({
    EXPO_PUBLIC_BUILDER_API_KEY: 'builder-key',
    EXPO_PUBLIC_BUILDER_MODEL: 'home-page',
  });

  assert.equal(config.apiKey, 'builder-key');
  assert.equal(config.model, 'home-page');
  assert.equal(config.baseUrl, 'https://cdn.builder.io/api/v1/content');
  assert.match(config.contentUrl, /home-page/);
});
