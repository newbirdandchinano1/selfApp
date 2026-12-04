# 如何更换桌宠外观

## 方式一：Lottie 眨眼角色（推荐）

1. 导出透明底坐姿 Lottie JSON（约 512×512，idle 循环含眨眼）。
2. 放到 `components/agent-pet/assets/`，命名约定：
   - `pet-idle.json`（必须）
   - `pet-thinking.json` / `pet-working.json` / …（可选）
3. 在 `assets/pet-lottie-sources.ts` 里 `require` 对应文件。
4. 宿主已默认：

```tsx
<AgentPet engine="lottie" lottieSources={PET_LOTTIE_SOURCES} imageSource={PET_IMAGE_FALLBACK} />
```

缺某一态会回退 idle；Lottie 失败则回退静态图 / 液态精灵。

藏边：菜单「隐藏」或拖出屏幕边缘 → peek 露头；点按或向内拖 → 探出。

## 方式二：直接换一张静态图

传入 `imageSource` 且不用 lottie（或 Lottie 失败）时走图片主体，仍有轻微浮动。

## 方式三：默认液态精灵

`engine="native"` 且不传 `imageSource`。

## 方式四：接入 Rive（复杂状态机）

1. 安装 `rive-react-native`
2. 将 `.riv` 放到本目录
3. 在 `PetRenderer` 的 `engine === 'rive'` 分支实现状态机
4. `<AgentPet engine="rive" />`

未提供可用 `.riv` 前会回退 native。
