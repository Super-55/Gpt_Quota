import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchModelPrices, parseModelPrices, PRICING_URL } from '../electron/model-pricing.mjs';

const standardPricing = `### Standard pricing data
| Model | Short context cached input | Long context input | Short context output | Short context input |
| --- | --- | --- | --- | --- |
| gpt-5.6-sol | $0.40 | $8.00 | $20.00 | $4.00 |
| gpt-6.2-sol | $0.10 | $4.00 | $10.00 | $2.00 |
| gpt-7-astra | $0.375 | $99.00 | $35.00 | $7.00 |
| Model | Input | Output | Cached input |
| --- | --- | --- | --- |
| gpt-7-mini | $0.125 | $0.60 | - |
| gpt-5.4-mini | $0.75 | $4.50 | $0.075 |

### Batch pricing data
| Model | Input | Output | Cached input |
| --- | --- | --- | --- |
| gpt-7-astra | $3.50 | $17.50 | $0.1875 |`;

test('model pricing selects Standard short-context rates and includes new model IDs', () => {
  assert.deepEqual(parseModelPrices(standardPricing), [
    { model: 'gpt-7-astra', input: 7, output: 35, cachedInput: 0.375 },
    { model: 'gpt-7-mini', input: 0.125, output: 0.60, cachedInput: null },
    { model: 'gpt-6.2-sol', input: 2, output: 10, cachedInput: 0.10 },
    { model: 'gpt-5.6-sol', input: 4, output: 20, cachedInput: 0.40 }
  ]);
});

test('model pricing rejects missing sections, incomplete prices and duplicate rows', () => {
  assert.throws(() => parseModelPrices('### Batch pricing data'));
  assert.throws(() => parseModelPrices(standardPricing.replace('$35.00', '-')));
  assert.throws(() => parseModelPrices(standardPricing.replace('$0.375', 'Contact sales')));
  assert.throws(() => parseModelPrices(standardPricing.replace('gpt-7-mini', 'gpt-7-astra')));
});

test('manual fetch reads only the public pricing document and rejects an HTTP error', async () => {
  const controller = new AbortController();
  const snapshot = await fetchModelPrices(async (url, options) => {
    assert.equal(url, PRICING_URL);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.signal.aborted, false);
    return new Response(standardPricing);
  }, controller.signal);
  assert.ok(Number.isFinite(Date.parse(snapshot.updatedAt)));
  assert.equal(snapshot.rows.length, 4);
  await assert.rejects(fetchModelPrices(async () => new Response(null, { status: 503 }), controller.signal), /503/);
});
