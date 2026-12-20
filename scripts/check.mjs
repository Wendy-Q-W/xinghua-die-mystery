import { spawnSync } from 'node:child_process';

const commands = [
  ['类型检查', 'node_modules/typescript/bin/tsc', '--noEmit'],
  ['单元测试', 'node_modules/vitest/vitest.mjs', 'run'],
  ['生产构建', 'node_modules/vite/bin/vite.js', 'build'],
];

for (const [label, entry, ...args] of commands) {
  console.log(`\n${label}`);
  const result = spawnSync(process.execPath, [entry, ...args], { stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
