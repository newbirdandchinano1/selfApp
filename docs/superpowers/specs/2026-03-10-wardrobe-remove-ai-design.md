# Design: Remove wardrobe AI features (selfApp)

Date: 2026-03-10  
Scope: `selfApp` wardrobe domain only  
Approach: Surgical removal (UI + App-side call chain)

## Goal

Remove all AI-facing features from the wardrobe (衣橱) screens and forms so users cannot see or invoke wardrobe AI, while keeping manual wardrobe CRUD and assistant wardrobe commit handlers.

## Decisions

| Question | Choice |
|---|---|
| Depth | B — UI + App-side wardrobe AI call chain |
| Assistant | Keep `lib/assistant/chat-commit-handlers/wardrobe.ts` |
| Agent / backend | Out of scope (do not delete remote APIs in this change) |
| Wear notes | Keep wear logging; drop AI short-comment generation |

## In scope (remove)

User-visible wardrobe AI:

- 「今天穿什么」AI recommend
- 「AI 组一套」
- 相似单品 / 闲置洞察 sheets
- 穿着 AI 短评
- 单品表单「AI 填属性」「AI 填入」(image / one-liner parse)

App call chain:

- `components/wardrobe/ai-*-sheet.tsx` (5 sheets)
- Wiring in `use-wardrobe-screen`, `WardrobeScreen`, `screen-layout`, `closet-view`, `outfits-view`, overlays, `item-form`, `use-wardrobe-item-form`
- `lib/ai-api-client/wardrobe.ts` (+ barrel export)
- `lib/wardrobe/wardrobe-ai-context.ts` + `hooks/bridges/wardrobe-ai-context.ts`
- Wardrobe-only functions/types inside `lib/zhipu-image-parse/recipe-wardrobe.ts` (recipe AI stays)

## Out of scope (keep)

- Wardrobe CRUD, collage editor, categories / occasions / closets
- Manual wear logging (optional hand-written note or confirm without note)
- Assistant wardrobe commit handlers
- Other domains’ AI (finance, tasks, review, recipe, etc.)
- Agent / Spring wardrobe AI endpoints

## File plan

### Delete

- `components/wardrobe/ai-suggest-today-sheet.tsx`
- `components/wardrobe/ai-suggest-outfit-sheet.tsx`
- `components/wardrobe/ai-similar-items-sheet.tsx`
- `components/wardrobe/ai-idle-insights-sheet.tsx`
- `components/wardrobe/ai-wear-comment-sheet.tsx`
- `lib/ai-api-client/wardrobe.ts`
- `lib/wardrobe/wardrobe-ai-context.ts`
- `hooks/bridges/wardrobe-ai-context.ts`

### Edit

- `lib/ai-api-client/index.ts` — drop wardrobe re-export
- `lib/zhipu-image-parse/recipe-wardrobe.ts` — remove wardrobe section only
- `hooks/wardrobe/use-wardrobe-screen.tsx` — remove AI sheet state / openers
- `components/wardrobe/wardrobe-screen/WardrobeScreen.tsx`
- `components/wardrobe/wardrobe-screen/screen-layout.tsx`
- `components/wardrobe/closet-view.tsx` — remove AI CTA; no dead button
- `components/wardrobe/outfits-view.tsx` — remove「AI 组一套」pill
- `components/wardrobe/overlays/*` — remove AI entry points from item/stats sheets
- `components/wardrobe/wardrobe-editors/item-form.tsx`
- `hooks/wardrobe/use-wardrobe-item-form.ts` — remove parse calls; keep manual save

### Do not touch

- `lib/assistant/chat-commit-handlers/wardrobe.ts`
- `lib/repositories/wardrobe/**`
- `lib/api/endpoints/wardrobe.ts`

## UX after removal

- Closet / outfits / mine remain usable without AI copy or sheets
- Hero「今天穿什么」must not remain as a fake AI button; replace with non-AI browse/wear affordance or remove the CTA cleanly
- Item create/edit: photo upload for display may stay if non-AI; no auto-fill from Agent
- Wear confirm: existing write path; no AI polish step

## Acceptance

1. Wardrobe three tabs + item/outfit editors show no AI labels, pills, or sheets
2. `rg` under `components/wardrobe` and `hooks/wardrobe` finds no `aiWardrobe` / `parseWardrobe` / `AiSuggest` / `AiIdle` / `AiSimilar` / `AiWear` leftovers
3. Typecheck clean after barrel cleanup
4. Assistant wardrobe writes still work (no regression in commit handlers)
5. Recipe AI in the same `recipe-wardrobe.ts` file still exports and compiles

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Cutting recipe functions in shared file | Edit only wardrobe block; leave recipe exports intact |
| Empty hero / dead buttons | Remove CTA or wire to non-AI action in same change |
| Stale barrel exports | Delete file then sync `ai-api-client/index` and any type imports |
| Cross-domain false positives | Limit search/replace to wardrobe paths; do not strip other AI clients |

## Verification

During development: typecheck / wardrobe-focused gates per `selfApp/scripts/GATE.md`.  
Before claiming done: `npm run test:gate:p0` in `selfApp/`.

## Non-goals

- Deleting Agent wardrobe routes
- Feature-flagging AI for later re-enable
- Redesigning wardrobe information architecture beyond removing AI entry points
