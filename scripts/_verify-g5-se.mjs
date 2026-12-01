import fs from 'fs';

const view = fs.readFileSync(
  'f:/project/APP/selfApp/screens/finance/scheduled-expenses-screen-view.tsx',
  'utf8',
);
const der = fs.readFileSync(
  'f:/project/APP/selfApp/hooks/finance/scheduled-expenses-derived.ts',
  'utf8',
);
const hook = fs.readFileSync(
  'f:/project/APP/selfApp/hooks/finance/use-scheduled-expenses-screen.ts',
  'utf8',
);
const samples = [
  '到点自动记账',
  '把固定支出交给账本',
  '预算预扣是怎么工作的',
  '本月预算已预扣',
  '最近触发',
  '补记入口会在过期',
  '房租',
  '删除定时支出',
];
for (const s of samples) {
  const ok = view.includes(s) || der.includes(s) || hook.includes(s);
  console.log(ok ? 'OK' : 'MISSING', s);
}
console.log('jsx in hook', /return\s*\(\s*</.test(hook) || /<[A-Z][A-Za-z]+/.test(hook));
const lines = view.split(/\r?\n/);
console.log('tail:');
console.log(lines.slice(-15).join('\n'));
