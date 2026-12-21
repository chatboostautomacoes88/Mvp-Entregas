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

interface InstanceActionBody {
  action?: unknown;
  slug?: unknown;
}

const REQUEST_TIMEOUT_MS = 15_000;
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,48}$/;

function sanitizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!SLUG_REGEX.test(cleaned)) return null;
  return cleaned;
}

function buildInstanceName(slug: string): string {
  return `portafacil-${slug}`;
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
    if (hostname === '169.254.169.254') {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function extractSafeQrBase64(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;

  const candidates: unknown[] = [
    obj.base64,
    (obj.qrcode as Record<string, unknown> | undefined)?.base64,
    (obj.data as Record<string, unknown> | undefined)?.base64,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;

    if (
      trimmed.startsWith('data:image/png;base64,') ||
      trimmed.startsWith('data:image/jpeg;base64,') ||
      trimmed.startsWith('data:image/webp;base64,')
    ) {
      return trimmed;
    }

    // Raw base64 PNG/JPEG payload without data URI prefix
    if (/^[A-Za-z0-9+/=]{100,}$/.test(trimmed)) {
      return `data:image/png;base64,${trimmed}`;
    }
  }

  return null;
}

function extractPairingCode(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const candidates: unknown[] = [
    obj.pairingCode,
    (obj.qrcode as Record<string, unknown> | undefined)?.pairingCode,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0 && c.trim().length <= 32) {
      return c.trim();
    }
  }
  return null;
}

function extractConnectionState(data: unknown): 'open' | 'connecting' | 'close' {
  if (!data || typeof data !== 'object') return 'close';
  const obj = data as Record<string, unknown>;
  const rawState =
    (obj.instance as Record<string, unknown> | undefined)?.state ??
    obj.state ??
    '';

  const normalized = String(rawState).toLowerCase();
  if (normalized === 'open' || normalized === 'connected') return 'open';
  if (normalized === 'connecting' || normalized === 'qrcode') return 'connecting';
  return 'close';
}

async function callEvolution(
  url: string,
  apiKey: string,
  method: 'GET' | 'POST' | 'DELETE',
  body?: Record<string, unknown>
): Promise<{ ok: boolean; status: number; json: unknown; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        apikey: apiKey,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });

    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    return { ok: response.ok, status: response.status, json, text };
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

  let parsedBody: InstanceActionBody = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as InstanceActionBody;
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON inválido.' });
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as InstanceActionBody;
  }

  const action = parsedBody.action;
  if (action !== 'status' && action !== 'connect' && action !== 'disconnect') {
    return res.status(400).json({ ok: false, error: 'Ação inválida.' });
  }

  const slug = sanitizeSlug(parsedBody.slug);
  if (!slug) {
    return res.status(400).json({ ok: false, error: 'Identificador do condomínio inválido.' });
  }

  const rawBaseUrl = process.env.EVOLUTION_API_URL || '';
  const apiKey = process.env.EVOLUTION_API_KEY || '';

  if (!rawBaseUrl || !apiKey) {
    return res.status(503).json({
      ok: false,
      providerNotConfigured: true,
      error:
        'Evolution API ainda não configurada no servidor. Defina EVOLUTION_API_URL e EVOLUTION_API_KEY nas variáveis de ambiente da Vercel.',
    });
  }

  const baseUrl = parseEvolutionBaseUrl(rawBaseUrl);
  if (!baseUrl) {
    return res.status(500).json({
      ok: false,
      error: 'EVOLUTION_API_URL inválida no servidor.',
    });
  }

  const instanceName = buildInstanceName(slug);
  const encodedInstance = encodeURIComponent(instanceName);

  try {
    // 1. STATUS CHECK
    if (action === 'status') {
      const stateRes = await callEvolution(
        `${baseUrl}/instance/connectionState/${encodedInstance}`,
        apiKey,
        'GET'
      );

      if (stateRes.status === 404) {
        return res.status(200).json({
          ok: true,
          instanceName,
          state: 'not_created',
        });
      }

      if (!stateRes.ok) {
        return res.status(200).json({
          ok: true,
          instanceName,
          state: 'close',
        });
      }

      const state = extractConnectionState(stateRes.json);
      return res.status(200).json({
        ok: true,
        instanceName,
        state,
      });
    }

    // 2. DISCONNECT / LOGOUT
    if (action === 'disconnect') {
      const logoutRes = await callEvolution(
        `${baseUrl}/instance/logout/${encodedInstance}`,
        apiKey,
        'DELETE'
      );

      if (!logoutRes.ok && logoutRes.status !== 404) {
        return res.status(502).json({
          ok: false,
          error: `Não foi possível desconectar a instância (HTTP ${logoutRes.status}).`,
        });
      }

      return res.status(200).json({
        ok: true,
        instanceName,
        state: 'close',
      });
    }

    // 3. CONNECT (Auto-creates instance if missing, then returns QR Code)
    const stateCheck = await callEvolution(
      `${baseUrl}/instance/connectionState/${encodedInstance}`,
      apiKey,
      'GET'
    );

    if (stateCheck.ok && extractConnectionState(stateCheck.json) === 'open') {
      return res.status(200).json({
        ok: true,
        instanceName,
        state: 'open',
      });
    }

    let qrCodeBase64: string | null = null;
    let pairingCode: string | null = null;

    if (!stateCheck.ok) {
      // Instance does not exist yet -> create it automatically
      let createRes = await callEvolution(
        `${baseUrl}/instance/create`,
        apiKey,
        'POST',
        {
          instanceName,
          integration: 'WHATSAPP-BAILEYS',
          qrcode: true,
        }
      );

      // Compatibility fallback for older Evolution API v1 payloads
      if (!createRes.ok && createRes.status === 400) {
        createRes = await callEvolution(
          `${baseUrl}/instance/create`,
          apiKey,
          'POST',
          {
            instanceName,
            qrcode: true,
          }
        );
      }

      if (!createRes.ok && createRes.status !== 403 && createRes.status !== 409) {
        console.error('[Evolution API] Falha ao criar instância:', createRes.status);
        return res.status(502).json({
          ok: false,
          error: `Não foi possível criar a instância na Evolution API (HTTP ${createRes.status}).`,
        });
      }

      qrCodeBase64 = extractSafeQrBase64(createRes.json);
      pairingCode = extractPairingCode(createRes.json);
    }

    // If instance already existed (disconnected) or QR wasn't returned on create, request QR via /connect
    if (!qrCodeBase64) {
      const connectRes = await callEvolution(
        `${baseUrl}/instance/connect/${encodedInstance}`,
        apiKey,
        'GET'
      );

      if (!connectRes.ok) {
        console.error('[Evolution API] Falha ao gerar QR Code:', connectRes.status);
        return res.status(502).json({
          ok: false,
          error: `Não foi possível gerar o QR Code na Evolution API (HTTP ${connectRes.status}).`,
        });
      }

      if (extractConnectionState(connectRes.json) === 'open') {
        return res.status(200).json({
          ok: true,
          instanceName,
          state: 'open',
        });
      }

      qrCodeBase64 = extractSafeQrBase64(connectRes.json);
      pairingCode = extractPairingCode(connectRes.json) || pairingCode;
    }

    return res.status(200).json({
      ok: true,
      instanceName,
      state: 'connecting',
      qrCodeBase64,
      pairingCode,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    console.error('[Evolution API] Erro ao gerenciar instância:', isTimeout ? 'timeout' : 'network');
    return res.status(504).json({
      ok: false,
      error: isTimeout
        ? 'Tempo limite excedido ao falar com a Evolution API.'
        : 'Não foi possível conectar ao servidor da Evolution API.',
    });
  }
}
