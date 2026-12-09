/**
 * Thin Gemini REST API client using structured JSON output.
 * Reads GEMINI_API_KEY exclusively from server environment variables.
 */

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/**
 * Calls Gemini generateContent with strict JSON schema output.
 * @param {object} params
 * @param {string} params.systemInstruction
 * @param {string} params.userPrompt
 * @param {object} params.responseSchema
 * @param {number} [params.temperature=0.4]
 * @returns {Promise<any>}
 */
export async function callGeminiStructured({
  systemInstruction,
  userPrompt,
  responseSchema,
  temperature = 0.4,
}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'HTTP 500: GEMINI_API_KEY is not configured on the server. Add your key to .env (locally) or Vercel environment variables.'
    );
    err.statusCode = 500;
    err.geminiStatus = 500;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
    });

    const rawText = await response.text();
    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const apiStatus = payload?.error?.status ? ` ${payload.error.status}` : '';
      const apiMessage =
        payload?.error?.message || rawText.slice(0, 300) || `Gemini API returned HTTP ${response.status}.`;
      const formattedMessage = `Gemini API error (HTTP ${response.status}${apiStatus}): ${apiMessage}`;
      console.error(`[Eventrio Gemini] ${formattedMessage} [model=${GEMINI_MODEL}]`);
      const err = new Error(formattedMessage);
      err.statusCode = response.status;
      err.geminiStatus = response.status;
      err.geminiMessage = apiMessage;
      err.code = 'GEMINI_API_ERROR';
      throw err;
    }

    const candidateText = payload?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim();

    if (!candidateText) {
      const blockReason = payload?.candidates?.[0]?.finishReason || payload?.promptFeedback?.blockReason;
      const err = new Error(
        `Gemini returned an empty response${blockReason ? ` (${blockReason})` : ''}.`
      );
      err.statusCode = 502;
      err.code = 'EMPTY_GEMINI_RESPONSE';
      throw err;
    }

    try {
      return JSON.parse(candidateText);
    } catch {
      const err = new Error('Gemini returned malformed JSON despite structured output schema.');
      err.statusCode = 502;
      err.code = 'INVALID_GEMINI_JSON';
      throw err;
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Gemini API request timed out.');
      timeoutErr.statusCode = 504;
      timeoutErr.code = 'GEMINI_TIMEOUT';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
