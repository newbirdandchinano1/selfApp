// https://docs.expo.dev/guides/using-eslint/
//
// 分层依赖（UI / Domain / Data / Shared）不在此用 eslint-plugin-import 的
// no-restricted-paths 表达（Expo flat + 路径别名成本高），改由等价脚本守门：
//   npm run check:layers  →  scripts/check-layer-imports.mjs
//   npm run check:domains →  scripts/check-domain-imports.mjs（6.A.2 跨域深挖）
//   npm run lint          →  expo lint && check:layers && check:domains
// 映射表：lib/LAYERS.md、lib/DOMAINS.md；
// allowlist：scripts/layer-import-allowlist.json（5.C.2 禁止 kind=must）
//            scripts/domain-import-allowlist.json（6.A.2 仅 kind=temp + 6.B plan）
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
]);
