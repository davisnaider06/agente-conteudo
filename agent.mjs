// Uso pelo terminal (teste): node agent.mjs --brand opus "tema"
import 'dotenv/config';
import { generateCarousel } from './pipeline.mjs';
import { initKV, kvFlush } from './kv.mjs';

await initKV();
const args = process.argv.slice(2);
const bi = args.indexOf('--brand');
const brand = bi >= 0 ? args[bi + 1] : 'opus';
const theme = args.filter((_, i) => i !== bi && i !== bi + 1).join(' ').trim();

const post = await generateCarousel({ brand, theme });
await kvFlush();
console.log(`\nEntregue em ${post.outDir} | nota ${post.review.score}/10 ${post.review.approved ? 'aprovado' : 'NÃO aprovado na revisão'} | US$ ${post.costUsd.toFixed(2)}`);
