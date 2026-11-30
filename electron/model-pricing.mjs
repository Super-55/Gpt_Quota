export const PRICING_URL = 'https://developers.openai.com/api/docs/pricing.md';

const modelPattern = /^gpt-(\d+)(?:\.(\d+))?(?:-[a-z][a-z0-9]*(?:-[a-z0-9]+)*)?$/i;
const columns = ['input', 'output', 'cached input'];

function readPrice(cell) {
  if (/^[-–—]$/.test(cell)) return null;
  if (!/^\$\d+(?:\.\d+)?$/.test(cell)) throw new Error('无法识别 OpenAI 价格字段');
  const value = Number(cell.slice(1));
  if (!Number.isFinite(value)) throw new Error('无效的 OpenAI 价格');
  return value;
}

export function parseModelPrices(markdown) {
  const lines = markdown.split(/\r?\n/);
  // The first Standard table is under Flagship models. Later sections have their own tiers.
  const start = lines.findIndex(line => /^###\s+Standard pricing data\s*$/i.test(line));
  if (start < 0) throw new Error('找不到 OpenAI 标准定价表');

  const prices = new Map();
  let indexes = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,3}\s/.test(line)) break;
    if (!line.startsWith('|')) continue;
    const cells = line.trim().slice(1, -1).split('|').map(cell => cell.trim());
    if (cells[0].toLowerCase() === 'model') {
      const headers = cells.map(cell => cell.toLowerCase());
      const short = columns.map(name => headers.indexOf(`short context ${name}`));
      indexes = short.every(index => index > 0) ? short : columns.map(name => headers.indexOf(name));
      if (indexes.some(index => index < 1)) throw new Error('无法识别 OpenAI 标准定价表列名');
      continue;
    }

    const model = cells[0].replace(/`/g, '').toLowerCase();
    const match = model.match(modelPattern);
    if (!match) continue;
    const major = Number(match[1]);
    const minor = Number(match[2] ?? 0);
    // Keep the reference table's GPT-5.6 generation and newer, including future models.
    if (major < 5 || (major === 5 && minor < 6)) continue;

    const [input, output, cachedInput] = indexes.map(index => readPrice(cells[index] ?? ''));
    if (input == null || output == null || prices.has(model)) throw new Error('OpenAI 模型价格数据不完整');
    prices.set(model, { major, minor, row: { model, input, output, cachedInput } });
  }

  if (!prices.size) throw new Error('OpenAI 标准定价表中没有可用的模型价格');
  return [...prices.values()].sort((a, b) => b.major - a.major || b.minor - a.minor).map(entry => entry.row);
}

export async function fetchModelPrices(fetch, shutdownSignal) {
  const response = await fetch(PRICING_URL, {
    headers: { Accept: 'text/markdown' },
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.any([shutdownSignal, AbortSignal.timeout(10000)])
  });
  if (!response.ok) throw new Error(`OpenAI 定价页请求失败（HTTP ${response.status}）`);
  const rows = parseModelPrices(await response.text());
  return { updatedAt: new Date().toISOString(), rows };
}
