const PROVIDERS = {
  openai: {
    label: 'OpenAI',
    keyName: 'OPENAI_API_KEY',
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
  },
  anthropic: {
    label: 'Claude',
    keyName: 'ANTHROPIC_API_KEY',
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
  },
  gemini: {
    label: 'Gemini',
    keyName: 'GEMINI_API_KEY',
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  },
}

export class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}

export function getConfiguredProviders() {
  return Object.entries(PROVIDERS)
    .filter(([, provider]) => Boolean(process.env[provider.keyName]))
    .map(([id, provider]) => ({
      id,
      label: provider.label,
      model: provider.model,
    }))
}

export async function requestModelJson(providerId, system, prompt, maxTokens) {
  const provider = PROVIDERS[providerId]
  if (!provider) {
    throw new ProviderError('Choose a supported AI provider.', 400)
  }

  const apiKey = process.env[provider.keyName]
  if (!apiKey) {
    throw new ProviderError(
      `${provider.label} is not configured. Add ${provider.keyName} to the Vercel project environment variables.`,
      503,
    )
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 18000)

  try {
    const response = await fetchProvider(providerId, provider, apiKey, system, prompt, maxTokens, controller.signal)
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(`${provider.label} rejected its API key. Check the Vercel secret.`, 502)
      }
      if (response.status === 429) {
        throw new ProviderError(`${provider.label} rate limit or billing quota was reached.`, 429)
      }
      throw new ProviderError(`${provider.label} request failed (${response.status}).`, 502)
    }

    const payload = await response.json()
    const text = extractText(providerId, payload)
    if (!text) {
      throw new ProviderError(`${provider.label} returned an empty response. Try again.`, 502)
    }

    return parseJson(text)
  } catch (error) {
    if (error instanceof ProviderError) throw error
    if (error.name === 'AbortError') {
      throw new ProviderError(`${provider.label} timed out. Try a shorter prompt.`, 504)
    }
    throw new ProviderError(`${provider.label} could not be reached. Try again in a moment.`, 502)
  } finally {
    clearTimeout(timeout)
  }
}

function fetchProvider(providerId, provider, apiKey, system, prompt, maxTokens, signal) {
  if (providerId === 'openai') {
    return fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: maxTokens,
        temperature: 0.2,
      }),
    })
  }

  if (providerId === 'anthropic') {
    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal,
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: maxTokens,
        temperature: 0.2,
        system,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
  }

  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${provider.model}:generateContent`, {
    method: 'POST',
    signal,
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: maxTokens,
        temperature: 0.2,
      },
    }),
  })
}

function extractText(providerId, payload) {
  if (providerId === 'openai') {
    return payload.choices?.[0]?.message?.content || ''
  }
  if (providerId === 'anthropic') {
    return payload.content?.filter((part) => part.type === 'text').map((part) => part.text).join('\n') || ''
  }
  return payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n') || ''
}

function parseJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new ProviderError('The AI response was not valid JSON. Try generating again.', 502)
  }

  try {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1))
  } catch {
    throw new ProviderError('The AI response could not be parsed. Try generating again.', 502)
  }
}
