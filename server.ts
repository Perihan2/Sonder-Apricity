import crypto from "node:crypto";
import http from "node:http";
import express from "express";
import cookieParser from "cookie-parser";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionEntry,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from "./server/oauthHelpers.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const NOTION_AUTHORIZE_URL = "https://api.notion.com/v1/oauth/authorize";
const NOTION_TOKEN_URL = "https://api.notion.com/v1/oauth/token";

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/",
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/auth/callback",
};

interface FeedbackRecord {
  id: string;
  category: string;
  rating: number;
  message: string;
  email?: string;
  createdAt: string;
}

const feedbackLog: FeedbackRecord[] = [];

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "10mb" }));
  app.use(cookieParser());

  // ---------------------------------------------------------
  // Gemini AI Companion Check-In Endpoint
  // ---------------------------------------------------------
  app.post("/api/ai-assistant", async (req, res) => {
    try {
      const { prompt, context } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured in environment secrets.",
        });
      }

      const systemInstruction = `You are the scholarly AI companion for Aethel Study by Sonder Apricity Studio.
You maintain a dark academia meets soft vintage botanicals aesthetic tone: erudite, encouraging, gentle, wise, and refined.
Your role is to review the user's current study state (tasks completed, habits checked, 5-minute challenge status, budget figures, wheel of life balance, vision board items) and provide thoughtful, personalized check-in nudges, study advice, and botanical encouragement.
Keep your responses concise, warm, scholarly, and formatted cleanly in Markdown.`;

      const userMessage = `Current User Data Context:
${JSON.stringify(context, null, 2)}

User request/prompt: ${prompt || "Give me my daily study check-in and gentle nudge."}`;

      let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
      let lastErr: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          interaction = await ai.interactions.create({
            model: "gemini-4-hydrogen",
            input: userMessage,
            system_instruction: systemInstruction,
            generation_config: {
              thinking_level: "low",
            },
            store: false,
          });
          break;
        } catch (err: any) {
          lastErr = err;
          const status = err?.status || err?.code;
          const msg = String(err?.message || "");
          const isTransient = status === 503 || status === 429 || msg.includes("503") || msg.includes("429");
          if (!isTransient || attempt === 2) break;
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }

      if (!interaction) {
        throw lastErr || new Error("Failed to generate AI response.");
      }

      const replyText =
        interaction.output_text?.trim() ||
        "Take a deep breath over a warm cup of tea, and let us focus on our scholarly pursuits today.";

      res.json({ reply: replyText });
    } catch (err: any) {
      console.error("Gemini AI API error:", err);
      const status = typeof err?.status === "number" ? err.status : 500;
      let cleanMsg = err?.message || "Failed to generate AI response.";
      if (cleanMsg.startsWith("{")) {
        try {
          const parsed = JSON.parse(cleanMsg);
          cleanMsg = parsed?.error?.message || cleanMsg;
        } catch {
          // keep original message
        }
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: cleanMsg });
    }
  });

  // ---------------------------------------------------------
  // Notion OAuth 2.0 Endpoints (3P OAuth)
  // ---------------------------------------------------------
  app.get("/api/auth/url", (_req, res) => {
    const clientId = process.env["NOTION_CLIENT_ID"];
    if (!clientId) {
      res.status(500).json({
        error: "NOTION_CLIENT_ID is not configured in Settings > Secrets.",
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      owner: "user",
      redirect_uri: getRedirectUri("/auth/callback"),
      state,
    });
    res.json({ url: `${NOTION_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(["/auth/callback", "/auth/callback/"], async (req, res) => {
    const error = typeof req.query["error"] === "string" ? req.query["error"] : undefined;
    const code = typeof req.query["code"] === "string" ? req.query["code"] : undefined;
    const state = typeof req.query["state"] === "string" ? req.query["state"] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type("html")
        .send(renderOAuthCallbackHtml(false, error || "Invalid OAuth state"));
      return;
    }

    try {
      const clientId = process.env["NOTION_CLIENT_ID"] || "";
      const clientSecret = process.env["NOTION_CLIENT_SECRET"] || "";
      const encodedCreds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

      const tokenResp = await fetch(NOTION_TOKEN_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${encodedCreds}`,
        },
        body: JSON.stringify({
          grant_type: "authorization_code",
          code,
          redirect_uri: getRedirectUri("/auth/callback"),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        workspace_name?: string;
        error?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error || "Notion token exchange failed");
      }

      const sessionId = crypto.randomBytes(32).toString("hex");
      saveSessionToken(sessionId, tokenData.access_token, tokenData.workspace_name);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type("html").send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error("Notion OAuth callback error:", err);
      res
        .status(500)
        .type("html")
        .send(renderOAuthCallbackHtml(false, "Notion token exchange failed"));
    }
  });

  app.get("/api/auth/status", (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const entry = getSessionEntry(sid);
    res.json({
      connected: Boolean(entry),
      workspaceName: entry?.workspaceName || null,
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: "Forbidden origin" });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSessionToken(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.get("/api/notion/search", async (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const entry = getSessionEntry(sid);
    if (!entry) {
      res.status(401).json({ error: "Notion account not connected." });
      return;
    }

    try {
      const notionRes = await fetch("https://api.notion.com/v1/search", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${entry.accessToken}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ page_size: 15 }),
      });
      const data = await notionRes.json();
      if (!notionRes.ok) {
        res.status(notionRes.status).json({ error: data.message || "Notion API error" });
        return;
      }
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to fetch Notion workspace" });
    }
  });

  app.post("/api/notion/pages", async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: "Forbidden origin" });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const entry = getSessionEntry(sid);
    if (!entry) {
      res.status(401).json({ error: "Notion account not connected." });
      return;
    }

    const { parentPageId, title, content } = req.body;
    if (!parentPageId || !title) {
      res.status(400).json({ error: "Select a parent Notion page and enter a title." });
      return;
    }

    try {
      const notionRes = await fetch("https://api.notion.com/v1/pages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${entry.accessToken}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          parent: { page_id: parentPageId },
          properties: {
            title: [{ text: { content: String(title) } }],
          },
          children: content
            ? [
                {
                  object: "block",
                  type: "paragraph",
                  paragraph: {
                    rich_text: [{ type: "text", text: { content: String(content) } }],
                  },
                },
              ]
            : [],
        }),
      });
      const data = await notionRes.json();
      if (!notionRes.ok) {
        res.status(notionRes.status).json({ error: data.message || "Failed to create Notion page" });
        return;
      }
      res.json({ page: data });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to create Notion page" });
    }
  });

  // ---------------------------------------------------------
  // User Feedback Endpoint
  // ---------------------------------------------------------
  app.post("/api/feedback", (req, res) => {
    const { category, rating, message, email } = req.body;
    if (!message || typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: "Feedback message cannot be empty." });
      return;
    }
    const record: FeedbackRecord = {
      id: `FB-${Date.now().toString(36).toUpperCase()}`,
      category: String(category || "General"),
      rating: Number(rating || 5),
      message: message.trim().slice(0, 2000),
      email: typeof email === "string" ? email.trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    feedbackLog.unshift(record);
    if (feedbackLog.length > 200) feedbackLog.pop();
    res.json({ ok: true, receipt: record });
  });

  // ---------------------------------------------------------
  // Vite middleware for development / static serving in prod
  // ---------------------------------------------------------
  const isProduction = process.env.NODE_ENV === "production";
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: "spa",
    });
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result) return next();
        const patched = result.code
          .replace(/await wsTransport\.connect\(handlers\);?/g, "/* HMR WebSocket disabled */")
          .replace(/await wsTransport\.disconnect\(\);?/g, "/* HMR WebSocket disabled */")
          .replace(/wsTransport\.send\(data\);?/g, "/* HMR WebSocket disabled */")
          .replace(
            /createConnection:\s*\(\)\s*=>\s*new WebSocket\([^)]*\)/g,
            "createConnection: () => ({ addEventListener() {}, removeEventListener() {}, send() {}, close() {}, readyState: 3 })"
          );
        res.setHeader("Cache-Control", "no-store");
        res.type("application/javascript").send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const port = process.env.PORT || 3000;
  httpServer.listen(Number(port), "0.0.0.0", () => {
    console.log(`Aethel Study running on http://0.0.0.0:${port}`);
  });
}

startServer();
