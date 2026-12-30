import { EvaluationResult } from "../types";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse errors on error responses
  }
  return fallback;
}

export const generateTask = async (): Promise<string> => {
  const res = await fetch("/api/generate-task", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const message = await parseErrorMessage(res, "Failed to generate prompt. Please try again.");
    throw new Error(message);
  }

  const data = (await res.json()) as { prompt?: string };
  return data.prompt?.trim() || "Failed to generate prompt. Please try again.";
};

export const evaluateResponse = async (
  prompt: string,
  response: string,
  rubric: string
): Promise<EvaluationResult> => {
  const res = await fetch("/api/evaluate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, response, rubric }),
  });

  if (!res.ok) {
    const message = await parseErrorMessage(res, "Failed to evaluate. Please try again.");
    throw new Error(message);
  }

  return (await res.json()) as EvaluationResult;
};
