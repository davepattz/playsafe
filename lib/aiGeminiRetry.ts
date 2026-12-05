// Only retry temporary Gemini 503 failures. Internal retries do NOT reserve
// another PlaySafe diagnostic slot, but can count as additional Google requests.
export async function retryGemini503<T extends { status: number }>(
  request: () => Promise<T>,
  wait: (ms: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms))
): Promise<{ response: T; attempts: number }> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await request();
    if (response.status !== 503 || attempt === 3) return { response, attempts: attempt };
    await wait(400 * (2 ** (attempt - 1)));
  }
  throw new Error("retry_unreachable");
}
