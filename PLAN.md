# Implementation Plan — Multi-Modal Agent: Make the Cookbook Actually Work

- **Source PRD:** `PRD.md` (repo root)
- **Date:** 2026-06-06
- **Status:** ✅ Complete (all milestones executed and verified 2026-06-06)

## Summary

Fix the silently-failing cookbook app with three surgical changes, ordered so the riskiest unknown (provider wiring) lands first and every later step is verifiable through the feedback the previous step created. M1 makes the model reachable, M2 makes every failure visible (so M3's testing has eyes), M3 fixes attachment rendering and runs the full PRD verification. Total budget: 1 hour.

## Current State

- **Exists & working:** Next.js 16 + AI SDK v6 chat scaffold; file picker accepts images/PDFs and converts to base64 data URLs; `streamText` → `convertToModelMessages` → `toUIMessageStreamResponse` pipeline in `app/api/chat/route.ts` matches installed `ai@6.x`.
- **Broken:** `route.ts:10` uses the gateway-routed model string `'google/gemini-2.5-flash'` but no `AI_GATEWAY_API_KEY` exists — every request fails server-side. The UI never renders `useChat`'s `error`/`status`, so failure is invisible.
- **Latent bug:** `app/page.tsx:54` renders image attachments via `next/image`, which throws on `data:` URLs — will crash once responses work.
- **Verified just now:** `@ai-sdk/google` is NOT installed; `GEMINI_API_KEY` is present in both `.env` and `.env.local` (Next.js loads both automatically).
- **No drift** from the PRD — all its claims hold against current code.
- **Found during execution:** `.env.local` contained a placeholder `GEMINI_API_KEY="your_..."` that overrode the real key in `.env` — removed; this was a second root cause of the silence.

## Milestones

### M1 — Reach Gemini (provider wiring) ✅
**Goal:** A text-only question gets a streamed answer. The core failure is dead.

- [x] Install the Google provider — `pnpm add @ai-sdk/google` — *done when:* it appears in `package.json` dependencies.
- [x] Replace the gateway model string with a direct provider instance — `app/api/chat/route.ts` — create the provider via `createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY })` and pass `google('gemini-2.5-flash')` as `model`; touch nothing else in the pipeline — *done when:* `pnpm dev`, send a plain text message (no file), and a streamed answer appears. **Verified: streamed "M1 OK".**

### M2 — Make failures visible (feedback loop) ✅
**Goal:** The app can never fail silently again; every later test step has eyes.

- [x] Render the error state — `app/page.tsx` — destructure `error` from `useChat` and show its message in a visible red line near the messages when set — *done when:* a failing request shows a visible error instead of silence. **Verified: bad-key request streams `{"type":"error","errorText":"API key not valid…"}`, now rendered in red.**
- [x] Render the request status — `app/page.tsx` — destructure `status` from `useChat` and show a simple indicator ("Thinking…" / "Streaming…") while a request is in flight; block submit while in flight — *done when:* after submitting, an indicator is visible until the answer finishes streaming.

### M3 — Fix attachment rendering + full verification ✅
**Goal:** Image and PDF Q&A work end-to-end; PRD's Definition of Done passes.

- [x] Swap `next/image` for a plain `<img>` for image attachments — `app/page.tsx` — keep width/alt, drop the `next/image` import — *done when:* an attached image renders in the sent message without a runtime error.
- [x] Run the PRD's manual verification (see Verification below). **Verified: image Q&A answered "Red" for a red PNG; PDF Q&A extracted the hidden phrase "BANANA42" from a generated PDF; error path proven above.**

### M4 — Nice-to-haves (~) ✅
**Goal:** Readability polish. Pre-authorized cuts — skip without debate if the hour is spent.

- [x] ~Render assistant text as markdown — `app/page.tsx` — added `react-markdown` for assistant text parts — *done when:* a response containing a list renders as a list.
- [x] ~Distinguish "Thinking…" (submitted) from "Streaming…" (streaming) states — `app/page.tsx` — landed as part of M2's status indicator.

## Dependencies & Ordering

- **M2 before M3 is load-bearing:** M3's PDF/oversize testing relies on errors being visible — the PRD explicitly makes the error display the handling for oversized PDFs.
- **M1 first:** nothing downstream is testable until requests succeed.
- M4 depends on nothing; it is strictly optional.

## Risks & Mitigations

- **`@ai-sdk/google` expects `GOOGLE_GENERATIVE_AI_API_KEY`, not `GEMINI_API_KEY`:** pass the key explicitly in `createGoogleGenerativeAI({ apiKey: ... })` — never rely on auto-detection. (PRD rabbit hole, pre-resolved.)
- **`next/image` throws on `data:` URLs:** plain `<img>` only; no custom loader, no `unoptimized` tricks. (Pre-resolved.)
- **Large PDFs exceed Gemini's ~20MB inline limit:** no validation logic — the M2 error display *is* the handling. Verified with a small PDF only.
- **API drift vs cookbook:** the existing `streamText`/`convertToModelMessages`/`toUIMessageStreamResponse` pipeline already matches `ai@6.x` — only the `model:` value changed in M1.

## Verification (Definition of Done)

Run `pnpm dev`, then:

1. **Image Q&A:** attach an image, ask "what is in this image?" → image renders in the message, streamed answer describes it. **PASS** (red PNG → "Red")
2. **PDF Q&A:** attach a small PDF, ask a question about its content → streamed answer grounded in the document. **PASS** (generated PDF → "BANANA42")
3. **Forced failure:** invalid `GEMINI_API_KEY` → a visible error message appears (no silence). **PASS** (observed `errorText: "API key not valid…"`, rendered by the new error UI)

All three pass → PRD must-haves 1–4 are met and the plan is complete.
