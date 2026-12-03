// The only place the chat server knows about AI providers. Swap the implementation to change
// provider (OpenAI, Muse, ILMU later); nothing outside functions/src/ai/ talks to a provider.

export interface LlmClient {
  readonly name: string;
  /** Sends a system + user message and returns the model's JSON text (not yet parsed). */
  completeJson(system: string, user: string, imageDataUrl?: string): Promise<string>;
}

export interface LlmEnv {
  LLM_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
}
