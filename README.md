# XIVAA-AI

Lovable-style app builder with multi-agent AI generation and a sandboxed live preview.

## Deploy to Vercel

Import this repository into Vercel. The Vite frontend and `/api` functions deploy
together so provider keys remain on the server. Add at least one provider key in
Vercel → Project Settings → Environment Variables:

| Provider | Required variable | Default model |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `gpt-4.1-mini` |
| Claude | `ANTHROPIC_API_KEY` | `claude-sonnet-4-20250514` |
| Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` |

Optional model overrides: `OPENAI_MODEL`, `ANTHROPIC_MODEL`, and `GEMINI_MODEL`.
Never put provider keys in frontend code or commit them to this repository.

The generation pipeline uses planner, builder, and reviewer roles with the
selected provider. Generated projects can be previewed in an isolated iframe or
downloaded as a ZIP. Each generation makes three model calls and uses your
provider account's quota. The API has a per-instance request limit; add shared
authentication and rate limiting before opening generation to a large audience.

## Local development

Run `npx vercel dev` to serve both the Vite app and API functions locally. Add
provider keys to a local `.env.local` file (ignored by Git), or use `vercel env
pull`. `npm run dev` alone serves only the frontend and cannot generate apps.

Run `npm run build` and `npm run lint` to validate changes.
