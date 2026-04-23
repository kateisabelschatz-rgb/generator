# Textile Pattern Studio

Web app that turns a single main idea into **four seamless, tileable pattern prompts** for a textile design studio. All four share one cohesive art style but differ in composition. For each one you get:

1. **Key elements** — the motifs in the pattern
2. **Art style** — the visual/illustration approach (identical across the four)
3. **Color scheme** — palette plus background color
4. A rendered pattern image

## Stack

- **Backend:** Node.js + Express (ESM)
- **Prompt generation:** Anthropic Claude (`claude-opus-4-7`) with structured JSON outputs
- **Image generation:** Google Gemini (`gemini-2.5-flash-image`)
- **Frontend:** Plain HTML / CSS / JS

## Setup

```bash
npm install
cp .env.example .env
# fill in ANTHROPIC_API_KEY and GEMINI_API_KEY
npm start
```

Then open http://localhost:3000.

## Environment variables

| Variable            | Purpose                              |
| ------------------- | ------------------------------------ |
| `ANTHROPIC_API_KEY` | Claude API key for prompt generation |
| `GEMINI_API_KEY`    | Google Gemini key for image rendering |
| `PORT`              | Optional, defaults to `3000`         |

## API

- `POST /api/generate-prompts` — body `{ idea: string }` → `{ patterns: [{ key_elements, art_style, color_scheme, image_prompt }, ...] }` (always 4)
- `POST /api/generate-image` — body `{ prompt: string }` → `{ image: "data:image/...;base64,..." }`
