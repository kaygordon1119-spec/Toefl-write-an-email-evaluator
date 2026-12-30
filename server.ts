import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.") as Error & {
      status?: number;
    };
    err.status = 500;
    throw err;
  }
  if (!aiClient || cachedApiKey !== apiKey) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return aiClient;
}

function extractStatusCode(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    const candidate =
      (error as { status?: unknown }).status ??
      (error as { statusCode?: unknown }).statusCode ??
      (error as { code?: unknown }).code;
    if (typeof candidate === "number" && candidate >= 400 && candidate <= 599) {
      return candidate;
    }
  }
  return 500;
}

function isRetryableError(error: unknown): boolean {
  const status = extractStatusCode(error);
  return status === 429 || status === 502 || status === 503 || status === 504;
}

async function withRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isRetryableError(error)) {
        const delayMs = 500 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function formatClientError(error: unknown, fallbackMessage: string): { status: number; message: string } {
  const status = extractStatusCode(error);
  if (status === 400 || status === 401 || status === 403) {
    return {
      status,
      message: "Gemini API request was rejected. Please verify the API key in Settings > Secrets.",
    };
  }
  if (status === 429) {
    return {
      status,
      message: "Gemini API rate limit or quota exceeded. Please try again shortly.",
    };
  }
  if (error instanceof Error && error.message === "GEMINI_API_KEY is not configured on the server.") {
    return {
      status: 500,
      message: "Server API key is not configured. Please check Settings > Secrets.",
    };
  }
  return { status, message: fallbackMessage };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));

  app.post("/api/generate-task", async (_req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      const result = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `
      Generate a realistic TOEFL iBT 2026 "Write an Email" writing prompt.
      The prompt should include:
      1. A short context (e.g., a university policy change, a work request, or a community notification).
      2. Clear instructions on what the student needs to address in their email response.
      
      The scenario should be academic or professional in nature. Output ONLY the prompt text, no headers or extra commentary.
    `,
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        })
      );

      const prompt = result.text?.trim() || "Failed to generate prompt. Please try again.";
      res.json({ prompt });
    } catch (error) {
      console.error("Error generating TOEFL task:", error instanceof Error ? error.message : error);
      const { status, message } = formatClientError(
        error,
        "Failed to generate prompt. Please try again."
      );
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/evaluate", async (req: Request, res: Response) => {
    const { prompt, response, rubric } = req.body ?? {};

    if (
      typeof prompt !== "string" ||
      typeof response !== "string" ||
      typeof rubric !== "string" ||
      !prompt.trim() ||
      !response.trim() ||
      !rubric.trim()
    ) {
      res.status(400).json({ error: "Prompt, response, and rubric must be non-empty strings." });
      return;
    }

    if (prompt.length > 20000 || response.length > 50000 || rubric.length > 50000) {
      res.status(400).json({ error: "Input exceeds maximum allowed length." });
      return;
    }

    try {
      const ai = getAiClient();
      const result = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `
      You are an AI TOEFL Writing Evaluator specializing in the iBT 2026 "Write an Email" task.
      Your task is to evaluate the provided student response strictly based on the provided rubric.

      [PROMPT]
      ${prompt}

      [STUDENT RESPONSE]
      ${response}

      [RUBRIC]
      ${rubric}

      Evaluation Rules:
      1. Score EACH criterion (Task Fulfillment, Organization, Language Use, Grammar and Mechanics) separately from 0 to 5.
      2. Calculate the FINAL SCORE as the average of the four scores.
      3. Be strict, academic, and ETS-aligned.
      4. Provide specific comments referencing the rubric.
      5. Do NOT provide corrections or a model answer.
    `,
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.MEDIUM,
            },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                finalScore: { type: Type.NUMBER },
                criterionScores: {
                  type: Type.OBJECT,
                  properties: {
                    taskFulfillment: { type: Type.NUMBER },
                    organization: { type: Type.NUMBER },
                    languageUse: { type: Type.NUMBER },
                    grammarMechanics: { type: Type.NUMBER },
                  },
                  required: [
                    "taskFulfillment",
                    "organization",
                    "languageUse",
                    "grammarMechanics",
                  ],
                },
                comments: {
                  type: Type.OBJECT,
                  properties: {
                    taskFulfillment: { type: Type.STRING },
                    organization: { type: Type.STRING },
                    languageUse: { type: Type.STRING },
                    grammarMechanics: { type: Type.STRING },
                  },
                  required: [
                    "taskFulfillment",
                    "organization",
                    "languageUse",
                    "grammarMechanics",
                  ],
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                improvements: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                descriptor: { type: Type.STRING },
              },
              required: [
                "finalScore",
                "criterionScores",
                "comments",
                "strengths",
                "improvements",
                "descriptor",
              ],
            },
          },
        })
      );

      const jsonStr = result.text?.trim() || "{}";
      const evaluation = JSON.parse(jsonStr);
      res.json(evaluation);
    } catch (error) {
      console.error("Error evaluating TOEFL response:", error instanceof Error ? error.message : error);
      const { status, message } = formatClientError(
        error,
        "Failed to evaluate. Please try again."
      );
      res.status(status).json({ error: message });
    }
  });

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET") {
        next();
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
