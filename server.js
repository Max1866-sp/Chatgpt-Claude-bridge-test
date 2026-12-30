import "dotenv/config";
import express from "express";
import helmet from "helmet";
import { timingSafeEqual } from "node:crypto";

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(helmet());
app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

function passwordMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

function requireAppPassword(req, res, next) {
  if (!process.env.APP_PASSWORD) {
    return res.status(503).json({ error: "Server is not configured: APP_PASSWORD is missing." });
  }
  if (!passwordMatches(req.get("x-app-password"), process.env.APP_PASSWORD)) {
    return res.status(401).json({ error: "Invalid app password." });
  }
  next();
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    providers: {
      openai: Boolean(process.env.OPENAI_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY)
    }
  });
});

app.post("/api/chat", requireAppPassword, async (req, res) => {
  const { provider, message, history = [] } = req.body ?? {};
  if (!["openai", "anthropic"].includes(provider)) {
    return res.status(400).json({ error: "provider must be openai or anthropic." });
  }
  if (typeof message !== "string" || !message.trim() || message.length > 12000) {
    return res.status(400).json({ error: "message must contain 1–12000 characters." });
  }
  if (!Array.isArray(history) || history.length > 20) {
    return res.status(400).json({ error: "history must be an array with at most 20 messages." });
  }
  const cleanHistory = history
    .filter(item => item && ["user", "assistant"].includes(item.role) && typeof item.content === "string")
    .map(item => ({ role: item.role, content: item.content.slice(0, 12000) }));

  try {
    let answer;
    if (provider === "openai") {
      if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "OPENAI_API_KEY is not configured." });
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
          messages: [...cleanHistory, { role: "user", content: message }],
          temperature: 0.7
        })
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.error?.message || "OpenAI request failed." });
      answer = data.choices?.[0]?.message?.content || "";
    } else {
      if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "ANTHROPIC_API_KEY is not configured." });
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-3-7-sonnet-latest",
          max_tokens: 2048,
          messages: [...cleanHistory, { role: "user", content: message }]
        })
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({ error: data.error?.message || "Anthropic request failed." });
      answer = (data.content || []).filter(block => block.type === "text").map(block => block.text).join("\n");
    }
    res.json({ provider, answer });
  } catch (error) {
    console.error("Provider request failed:", error.message);
    res.status(502).json({ error: "The model provider could not be reached." });
  }
});

app.listen(port, () => console.log(`Bridge app listening on http://localhost:${port}`));
