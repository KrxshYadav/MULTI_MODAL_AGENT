# PRD: Multi-Modal Agent — Make the Cookbook Actually Work

## Problem

I followed the ai-sdk.dev cookbook to build a multi-modal chat that understands images and PDFs. The code is in place: I can attach a file, type a question, and hit submit. Then — nothing. No answer, no error, no spinner. Pure silence.

The root cause (verified against the code): `app/api/chat/route.ts` passes the model as the plain string `'google/gemini-2.5-flash'`, which AI SDK v6 routes through the Vercel AI Gateway and requires an `AI_GATEWAY_API_KEY`. The only key configured is `GEMINI_API_KEY` — a name nothing in the stack reads. Every request fails server-side, and because the UI never renders `useChat`'s `error` or `status`, the failure is invisible. A second landmine waits behind it: `app/page.tsx` renders image attachments with `next/image`, which rejects `data:` URLs at runtime — so image attachments will crash message rendering the moment responses start working.

The pain is double: the app doesn't work, **and** it gives zero feedback to debug why.

## Appetite

**Micro batch: 1 hour.** This is a learning exercise from a cookbook, not a product. One hour is what the problem is worth — enough to fix the wiring, make failures visible, and verify image + PDF Q&A end-to-end. Anything that doesn't fit gets cut, not deferred.

The appetite is the **target** for how much time this is worth — not an estimate of duration and not a delivery commitment.

## Solution

Three surgical changes, no redesign:

1. **Wire the provider directly.** Install `@ai-sdk/google` and create the model via `createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY })`, replacing the gateway-routed model string. The existing `GEMINI_API_KEY` is used as-is — no key renaming, no Vercel account.
2. **Make failures visible.** Render `useChat`'s `error` state as a visible error message, and its `status` as a simple loading/streaming indicator. The structural driver of the original pain was a missing feedback loop — silence on failure. This closes it permanently: any future misconfiguration (bad key, quota, oversized file) announces itself instead of hiding.
3. **Fix attachment rendering.** Replace `next/image` with a plain `<img>` for image attachments, since `next/image` rejects `data:` URLs.

From the user's perspective: attach an image or PDF, ask a question, watch the answer stream in — and if anything goes wrong, see exactly what.

## Rabbit Holes

- **`next/image` rejects `data:` URLs**: Use a plain `<img>` tag. Do not configure a custom loader or `unoptimized` tricks.
- **Large PDFs exceed Gemini's ~20MB inline request limit**: No validation logic in scope — the now-visible error message *is* the handling.
- **`@ai-sdk/google` doesn't auto-read `GEMINI_API_KEY`** (it expects `GOOGLE_GENERATIVE_AI_API_KEY`): Pass the key explicitly via `createGoogleGenerativeAI({ apiKey: ... })` rather than renaming env vars in two files.
- **AI SDK v6 API drift vs cookbook snippets**: `streamText` + `convertToModelMessages` + `toUIMessageStreamResponse` already match the installed `ai@6.x` — keep that pipeline untouched; only the `model:` value changes.

## No-gos

- No conversation persistence, history, or document library
- No authentication
- No deployment (localhost only)
- No RAG, chunking, embeddings, or page citations
- No UI redesign or styling work beyond the error/status line
- No client-side file validation (size/type) — the error display covers it
- No automated tests — verification is manual (one image, one PDF, one forced failure)
- No model switching or multi-provider support

## User Stories

### Must-haves

1. As the developer-learner, I want to upload an image and ask a question about it, so that I get a streamed answer from Gemini.
2. As the developer-learner, I want to upload a PDF and ask a question about it, so that I get a streamed answer grounded in the document.
3. As the developer-learner, I want to see a visible error message when the API call fails, so that I never again debug a silent failure.
4. As the developer-learner, I want to see a loading/streaming indicator after submitting, so that I know the request is in flight.

### Nice-to-haves (~)

1. ~As the developer-learner, I want assistant responses rendered as markdown, so that lists and code blocks are readable.
2. ~As the developer-learner, I want a "Thinking…" placeholder distinct from the streaming state, so that the two phases are distinguishable.

## Implementation Decisions

- **Provider**: direct `@ai-sdk/google` provider with the existing `GEMINI_API_KEY` passed explicitly — chosen over the Vercel AI Gateway (which would require a Vercel account and new key) because the existing key fits it with zero new accounts.
- **Model**: `gemini-2.5-flash` (unchanged — it natively handles images and PDFs as inline file parts).
- **Modules touched**: the chat API route (model wiring only) and the chat page component (error display, status display, `<img>` swap). No new modules.
- **Error surfacing**: client-side via `useChat`'s `error` and `status` fields — no custom error protocol on the server.
- **File transport**: keep base64 data URLs end-to-end (cookbook approach). Acceptable at this scale; revisit only if this ever becomes more than a learning project.
- **Verification**: manual — one image question, one PDF question, and one forced failure (temporarily invalid key) to confirm the error renders.

---

**Next step:** this is a 1-hour fix with three small changes — implement directly from this PRD. (The `/prd-to-issues` decomposition step is skipped: no git repo, and slicing a 1-hour task into issues would cost more than the work itself.)
