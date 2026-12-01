# scripts/

门禁与关键路径说明见 **[GATE.md](./GATE.md)**。  
写功能 / AI vibecoding 防屎山：**[../lib/VIBECODING.md](../lib/VIBECODING.md)**（配合 `LAYERS.md` / `DOMAINS.md`）。

- 一键 P0（拆屎山合并绿线）：`npm run test:gate:p0`（含 `check:layers` + `check:file-size` + 各域 gate）
- 体量门禁：`npm run check:file-size`（soft 800 告警 / hard 1500 失败）
- **改哪类文件必跑哪条 gate** / **合并门槛**：见 GATE.md →「改哪类文件必跑哪条 gate」「拆屎山合并门槛」
- 主 Tab 手测最短清单：见 GATE.md →「主 Tab 手测清单」
