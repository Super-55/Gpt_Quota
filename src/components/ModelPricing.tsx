import { useEffect, useState } from 'react';
import { RefreshCw, Tag } from 'lucide-react';
import bundledPricing from '../../shared/model-pricing.json';
import { api } from '../api';
import type { ModelPricing as Pricing } from '../types';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 8
});
const updatedDate = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function modelLabel(id: string) {
  const [, version, ...variants] = id.split('-');
  return [`GPT-${version}`, ...variants.map(word => word[0].toUpperCase() + word.slice(1))].join(' ');
}

export function ModelPricing() {
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const rows = pricing?.rows ?? bundledPricing.rows;
  const refreshPrices = api.refreshModelPrices;

  useEffect(() => {
    let active = true;
    api.getModelPrices?.().then(cached => {
      if (active && cached) setPricing(current => current ?? cached);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function refresh() {
    if (!refreshPrices || refreshing) return;
    setRefreshing(true);
    setFailed(false);
    try {
      setPricing(await refreshPrices());
    } catch {
      setFailed(true);
    } finally {
      setRefreshing(false);
    }
  }

  return <section className="panel pricing-panel" aria-labelledby="pricing-title">
    <header className="panel-head">
      <h2 id="pricing-title"><Tag size={17} aria-hidden="true"/>模型价格</h2>
      {refreshPrices ? <button type="button" className="pricing-refresh" onClick={refresh} disabled={refreshing}>
        <RefreshCw size={13} className={refreshing ? 'spin' : undefined} aria-hidden="true"/>
        {refreshing ? '刷新中…' : '刷新价格'}
      </button> : <span className="panel-aside">桌面版可刷新</span>}
    </header>
    <p id="pricing-basis" className="pricing-basis">OpenAI API · 标准短上下文 · 美元 / 百万 Token</p>
    <table className="pricing-table" aria-labelledby="pricing-title" aria-describedby="pricing-basis" aria-busy={refreshing}>
      <thead><tr>
        <th scope="col">模型</th><th scope="col">输入</th><th scope="col">输出</th><th scope="col">缓存输入</th>
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.model}>
        <th scope="row">{modelLabel(row.model)}</th>
        <td>{usd.format(row.input)}</td>
        <td>{usd.format(row.output)}</td>
        <td>{row.cachedInput === null ? '—' : usd.format(row.cachedInput)}</td>
      </tr>)}</tbody>
    </table>
    <div className="pricing-status" role="status">
      {pricing ? <>更新于 <time dateTime={pricing.updatedAt}>{updatedDate.format(new Date(pricing.updatedAt))}</time></>
        : <>内置价格 · <time dateTime={bundledPricing.verifiedOn}>{bundledPricing.verifiedOn}</time></>}
      {failed && <p className="error">刷新失败，已保留原价格。请重试。</p>}
    </div>
  </section>;
}
