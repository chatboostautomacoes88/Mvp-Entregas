interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: Record<string, unknown>) => void;
  setHeader: (name: string, value: string) => void;
}

interface SendWhatsAppBody {
  phone?: unknown;
  message?: unknown;
  slug?: unknown;
}

const MAX_MESSAGE_LENGTH = 1000;
const REQUEST_TIMEOUT_MS = 12_000;
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,48}$/;

function sanitizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!SLUG_REGEX.test(cleaned)) return null;
  return cleaned;
}

function normalizePhoneNumber(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  // Automatically prepend Brazil country code (55) if user typed DDD + 8/9 digits
  const normalized =
    digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;

  if (normalized.length < 10 || normalized.length > 15) {
    return null;
  }

  return normalized;
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0];
  return typeof direct === 'string' ? direct : undefined;
}

function isAllowedOrigin(req: ApiRequest): boolean {
  const origin = getHeaderValue(req.headers, 'origin');
  if (!origin) return true;

  const host =
    getHeaderValue(req.headers, 'x-forwarded-host') ||
    getHeaderValue(req.headers, 'host');
  if (!host) return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

function parseEvolutionBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    // Block cloud metadata IP
    if (hostname === '169.254.169.254') {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

async function postToEvolution(
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Método não permitido.' });
  }

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Origem não autorizada.' });
  }

  let parsedBody: SendWhatsAppBody = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as SendWhatsAppBody;
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON inválido.' });
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as SendWhatsAppBody;
  }

  const rawPhone = typeof parsedBody.phone === 'string' ? parsedBody.phone : '';
  const rawMessage = typeof parsedBody.message === 'string' ? parsedBody.message.trim() : '';

  const phone = normalizePhoneNumber(rawPhone);
  if (!phone) {
    return res.status(400).json({
      ok: false,
      error: 'Número de WhatsApp inválido. Informe DDD e número (ex: 5512997759924).',
    });
  }

  if (!rawMessage || rawMessage.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      ok: false,
      error: `Mensagem inválida (obrigatória, máximo de ${MAX_MESSAGE_LENGTH} caracteres).`,
    });
  }

  const rawBaseUrl = process.env.EVOLUTION_API_URL || '';
  const apiKey = process.env.EVOLUTION_API_KEY || '';
  const safeSlug = sanitizeSlug(parsedBody.slug);
  const instanceName = safeSlug
    ? `portafacil-${safeSlug}`
    : (process.env.EVOLUTION_INSTANCE_NAME || '').trim();

  if (!rawBaseUrl || !apiKey) {
    return res.status(503).json({
      ok: false,
      providerNotConfigured: true,
      error:
        'Evolution API ainda não configurada no servidor. Defina EVOLUTION_API_URL e EVOLUTION_API_KEY nas variáveis de ambiente da Vercel.',
    });
  }

  if (!instanceName) {
    return res.status(400).json({
      ok: false,
      error: 'Nenhuma instância WhatsApp identificada para este condomínio.',
    });
  }

  const baseUrl = parseEvolutionBaseUrl(rawBaseUrl);
  if (!baseUrl) {
    return res.status(500).json({
      ok: false,
      error: 'EVOLUTION_API_URL inválida no servidor.',
    });
  }

  const endpoint = `${baseUrl}/message/sendText/${encodeURIComponent(instanceName)}`;

  try {
    // Evolution API v2 format
    let result = await postToEvolution(endpoint, apiKey, {
      number: phone,
      text: rawMessage,
      linkPreview: true,
    });

    // Automatic fallback for Evolution API v1 instances expecting `textMessage.text`
    if (!result.ok && result.status === 400 && result.text.includes('textMessage')) {
      result = await postToEvolution(endpoint, apiKey, {
        number: phone,
        textMessage: { text: rawMessage },
      });
    }

    if (!result.ok) {
      console.error('[Evolution API] Falha ao enviar mensagem:', result.status);
      return res.status(502).json({
        ok: false,
        error: `WhatsApp da portaria não conectado ou indisponível (HTTP ${result.status}). Conecte via QR Code na aba WhatsApp.`,
      });
    }

    return res.status(200).json({ ok: true, phone, instanceName });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    console.error('[Evolution API] Erro de conexão:', isTimeout ? 'timeout' : 'network');
    return res.status(504).json({
      ok: false,
      error: isTimeout
        ? 'Tempo limite excedido ao conectar na Evolution API.'
        : 'Não foi possível conectar ao servidor da Evolution API.',
    });
  }
}
