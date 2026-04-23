import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const anthropic = new Anthropic();

const SYSTEM_PROMPT = `You design seamless, tileable pattern prompts for a textile design studio.

Given a main idea, produce exactly FOUR distinct pattern variations that SHARE a single cohesive art style but differ in composition, motif arrangement, and focal elements. The four variations should feel like a matched collection from one designer.

For EACH of the four patterns, return:
1. key_elements — 4-7 concrete motifs that appear in the pattern (comma-separated phrase, e.g. "trailing jasmine vines, scattered moths, crescent moons, delicate dot clusters")
2. art_style — the SAME art style across all four patterns. Be specific about technique, line quality, and rendering (e.g. "hand-painted gouache with visible brush texture, loose confident strokes, flat color fills with subtle tonal variation")
3. color_scheme — a palette of 4-6 named colors PLUS an explicit background color (e.g. "muted sage, terracotta, dusty cream, burnt sienna, deep indigo; background: warm oatmeal")
4. image_prompt — a single-paragraph prompt ready for an image generator. MUST start with "Seamless tileable textile pattern," and MUST include the art style, key elements, color palette, background color, and end with "even distribution across the canvas, no text, no watermarks, high resolution, perfectly repeating edges."

The art_style string must be IDENTICAL across all four patterns. The color_scheme should be the same palette across all four, though you may shift which color dominates.`;

const PATTERN_SCHEMA = {
  type: "object",
  properties: {
    patterns: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          key_elements: { type: "string" },
          art_style: { type: "string" },
          color_scheme: { type: "string" },
          image_prompt: { type: "string" },
        },
        required: ["key_elements", "art_style", "color_scheme", "image_prompt"],
        additionalProperties: false,
      },
    },
  },
  required: ["patterns"],
  additionalProperties: false,
};

app.post("/api/generate-prompts", async (req, res) => {
  const idea = (req.body?.idea ?? "").trim();
  if (!idea) {
    return res.status(400).json({ error: "Missing 'idea'." });
  }

  try {
    const response = await anthropic.messages.create({
      model: "claude-opus-4-7",
      max_tokens: 4096,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      output_config: {
        format: { type: "json_schema", schema: PATTERN_SCHEMA },
      },
      messages: [{ role: "user", content: `Main idea: ${idea}` }],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(502).json({ error: "No text in model response." });
    }
    const parsed = JSON.parse(textBlock.text);
    res.json(parsed);
  } catch (err) {
    console.error("generate-prompts error:", err);
    const status = err?.status ?? 500;
    res.status(status).json({ error: err?.message ?? "Unknown error" });
  }
});

app.post("/api/generate-image", async (req, res) => {
  const prompt = (req.body?.prompt ?? "").trim();
  if (!prompt) {
    return res.status(400).json({ error: "Missing 'prompt'." });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY not configured." });
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!geminiRes.ok) {
      const text = await geminiRes.text();
      console.error("Gemini error:", geminiRes.status, text);
      return res.status(502).json({
        error: `Image API error (${geminiRes.status})`,
        detail: text.slice(0, 500),
      });
    }

    const data = await geminiRes.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.data);
    if (!imagePart) {
      return res.status(502).json({
        error: "No image returned by model.",
        detail: JSON.stringify(data).slice(0, 500),
      });
    }

    const mimeType = imagePart.inlineData.mimeType ?? "image/png";
    const dataUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`;
    res.json({ image: dataUrl });
  } catch (err) {
    console.error("generate-image error:", err);
    res.status(500).json({ error: err?.message ?? "Unknown error" });
  }
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Pattern generator running on http://localhost:${port}`);
});
