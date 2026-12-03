// Any OpenAI-compatible /chat/completions endpoint (OpenAI itself, or Muse if it is compatible).
// Same settings as the Android app: LLM_API_KEY, LLM_BASE_URL, LLM_MODEL.
import type { LlmClient, LlmEnv } from "./LlmClient.ts";

export function createLlmClient(env: LlmEnv): LlmClient | null {
  const key = env.LLM_API_KEY?.trim();
  if (!key) return null;
  const baseUrl = (env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = env.LLM_MODEL?.trim() || "gpt-4o-mini";
  return new OpenAiCompatibleClient(baseUrl, key, model);
}

class OpenAiCompatibleClient implements LlmClient {
  readonly name: string;
  private readonly baseUrl: string;
  private readonly key: string;
  private readonly model: string;

  constructor(baseUrl: string, key: string, model: string) {
    this.baseUrl = baseUrl;
    this.key = key;
    this.model = model;
    this.name = model;
  }

  async completeJson(system: string, user: string, imageDataUrl?: string): Promise<string> {
    try {
      return await this.call(system, user, imageDataUrl);
    } catch (e) {
      // A model without image support rejects the request: try again with words only.
      if (imageDataUrl && e instanceof HttpError && e.status === 400) return this.call(system, user);
      throw e;
    }
  }

  private async call(system: string, user: string, imageDataUrl?: string): Promise<string> {
    const userContent = imageDataUrl
      ? [
          { type: "text", text: user },
          { type: "image_url", image_url: { url: imageDataUrl, detail: "high" } },
        ]
      : user;
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.key}` },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: userContent },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new HttpError(res.status, `AI provider returned ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI provider returned no content");
    return content;
  }
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
