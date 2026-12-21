import type {ReadingDocument} from '../../../../packages/projection-engine/src/reader';
import script from './reader.js?raw';
import styles from './reader.css?raw';
import license from '../../../../LICENSE?raw';

// The only project input is inert JSON. In particular, a title or note with a
// closing script tag must not be parsed as markup, even under file://.
export function readingHtml(data:ReadingDocument){
  const json=JSON.stringify(data).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>脉络</title><style>${styles}</style></head><body>
<header><strong id="title"></strong><button id="back" disabled>← 返回</button>
<select id="layers" aria-label="切换图层"></select>
<input id="search" type="search" aria-label="搜索节点" placeholder="搜索节点"></header>
<main><section id="stage" aria-label="关系图"><div id="scene"></div>
<nav><button id="out" aria-label="缩小">−</button><button id="fit">适配</button><button id="in" aria-label="放大">＋</button></nav>
</section><aside id="panel" aria-label="阅读详情"></aside></main>
<script id="data" type="application/json">${json}</script><script>${script}</script>
<!-- Mailuo reader · ${license} --></body></html>`;
}
