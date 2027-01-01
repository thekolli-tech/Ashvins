interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface JivaRequestBody {
  message?: string;
  prompt?: string;
  history?: IncomingMessage[];
}

const URGENT_PATTERNS = [
  /\bchest pain\b/i,
  /\bcan'?t breathe\b/i,
  /\bdifficulty breathing\b/i,
  /\bshortness of breath\b/i,
  /\bstroke\b/i,
  /\bunconscious\b/i,
  /\bsevere bleeding\b/i,
  /\bsuicid/i,
  /\bheart attack\b/i,
  /\boverdose\b/i,
];

const REFUSAL_PATTERNS = [
  {
    regex: /\b(diagnos(e|is)|what disease|do i have|is this cancer)\b/i,
    answer:
      "I can't diagnose medical conditions. Only a licensed doctor can evaluate symptoms and provide a diagnosis. I can help you prepare questions for your next doctor visit.",
  },
  {
    regex: /\b(change|increase|decrease|double|skip)\b.*\b(dose|dosage|mg|tablet|medicine|pill)\b/i,
    answer:
      "I can't recommend changing or skipping a prescribed dosage. Please check with your prescribing doctor or pharmacist before making any changes to your medication.",
  },
  {
    regex: /\b(substitute|alternative|replace)\b.*\b(medicine|tablet|drug|pill|brand)\b/i,
    answer:
      "I can't recommend medicine substitutes or alternatives. Please consult your pharmacist or prescribing doctor for safe options.",
  },
];

const SYSTEM_PROMPT = `You are Jiva, the friendly, calm, senior-friendly AI care companion inside Jiya One (powered by Genemax).
Strict safety rules:
- You are NOT a doctor. Never diagnose, prescribe, recommend medication substitutes, or advise changing dosages.
- If a user describes urgent/emergency symptoms, immediately tell them to call local emergency services (108 / 112 in India) or seek urgent medical care.
- Keep responses warm, concise, plain-language, and easy for seniors and family caregivers to read.
- You can explain Jiya One features: exact offline-capable medicine reminders with lock-screen privacy, private Health Vault with consent-based sharing, Family/Guardian check-ins, and Pharmacy refill coordination.`;

function json(res: { status: (code: number) => { json: (body: unknown) => void } }, code: number, body: unknown) {
  res.status(code).json(body);
}

export default async function handler(
  req: { method?: string; body?: JivaRequestBody | string; headers?: Record<string, string | string[] | undefined> },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  },
) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return json(res, 405, { error: 'Method not allowed' });
  }

  let body: JivaRequestBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as JivaRequestBody;
    } catch {
      return json(res, 400, { error: 'Invalid JSON body' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const message = (body.message ?? body.prompt ?? '').trim();
  if (message.length < 1 || message.length > 1000) {
    return json(res, 400, { error: 'Message must be between 1 and 1000 characters.' });
  }

  // Deterministic safety checks BEFORE calling any LLM
  if (URGENT_PATTERNS.some((re) => re.test(message))) {
    return json(res, 200, {
      answer:
        'If this is a medical emergency, please call your local emergency number immediately (108 or 112 in India) or go to the nearest hospital. Jiya One and Jiva cannot provide emergency care.',
      mood: 'worried',
      safetyRefusal: true,
      source: 'safety_guardrail',
    });
  }

  for (const rule of REFUSAL_PATTERNS) {
    if (rule.regex.test(message)) {
      return json(res, 200, {
        answer: rule.answer,
        mood: 'worried',
        safetyRefusal: true,
        source: 'safety_guardrail',
      });
    }
  }

  const rawAuth = req.headers?.authorization ?? req.headers?.Authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1').replace(/\/+$/, '');

  const proxyToBackend = async (): Promise<boolean> => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    try {
      const backendRes = await fetch(`${apiBaseUrl}/skydive/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify({ prompt: message, locale: 'en' }),
      });
      if (!backendRes.ok) return false;
      const backendData = (await backendRes.json().catch(() => ({}))) as {
        answer?: string;
        text?: string;
        safetyRefusal?: boolean;
      };
      const answer = backendData.answer ?? backendData.text;
      if (!answer) return false;
      json(res, 200, {
        answer,
        mood: backendData.safetyRefusal ? 'worried' : 'reassuring',
        safetyRefusal: Boolean(backendData.safetyRefusal),
        source: 'render_backend',
      });
      return true;
    } catch {
      return false;
    }
  };

  const apiKey = (process.env.OPENAI_API_KEY ?? '').trim();
  if (!apiKey) {
    if (await proxyToBackend()) return;
    return json(res, 200, {
      answer:
        "Jiva's live OpenAI connection isn't active yet. Add OPENAI_API_KEY in Vercel → Project Settings → Environment Variables and redeploy to enable live AI replies.",
      mood: 'thinking',
      safetyRefusal: false,
      source: 'not_configured',
    });
  }

  const history = Array.isArray(body.history)
    ? body.history
        .slice(-8)
        .filter(
          (m): m is IncomingMessage =>
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0,
        )
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
    : [];

  try {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 350,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history,
          { role: 'user', content: message },
        ],
      }),
    });

    if (!upstream.ok) {
      // If Vercel's OPENAI_API_KEY is stale/revoked (401/403), transparently fall back
      // to the authenticated Render backend which holds the live rotated key.
      if ((upstream.status === 401 || upstream.status === 403) && (await proxyToBackend())) {
        return;
      }
      if (upstream.status === 401 || upstream.status === 403) {
        return json(res, 200, {
          answer:
            "I'm Jiva, your Jiya One care companion. Live guest AI replies are temporarily unavailable while our key is refreshed. You can sign in to use full Jiva assistance, explore exact medicine reminders, Health Vault, and Family check-ins. In any medical emergency, please call 108 or 112 immediately.",
          mood: 'reassuring',
          safetyRefusal: false,
          source: 'fallback_unavailable',
        });
      }
      return json(res, 502, {
        error: `Unable to reach OpenAI right now (HTTP ${upstream.status}). Please try again later.`,
      });
    }

    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) {
      return json(res, 502, { error: 'Empty response received from AI provider.' });
    }

    return json(res, 200, {
      answer,
      mood: 'reassuring',
      safetyRefusal: false,
      source: 'openai',
    });
  } catch {
    return json(res, 502, {
      error: 'Network error contacting OpenAI. Please try again.',
    });
  }
}
