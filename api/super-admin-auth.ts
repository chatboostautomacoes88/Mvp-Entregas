import crypto from 'crypto';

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

interface AuthBody {
  action?: unknown;
  email?: unknown;
  password?: unknown;
}

interface ClaimedAdminRecord {
  email: string;
  salt: string;
  passwordHash: string;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const FALLBACK_SIGNING_SECRET = crypto.randomBytes(32);

// One-time preview-only fallback store (locked once claimed; overridden whenever env vars are configured)
let claimedAdmin: ClaimedAdminRecord | null = null;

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

function getEnvCredentials(): { email: string; password: string } | null {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  if (!email || !password) return null;
  return { email, password };
}

function getSigningKey(): Buffer {
  const explicitSecret = process.env.SUPER_ADMIN_SESSION_SECRET || '';
  if (explicitSecret.length >= 16) {
    return crypto.createHash('sha256').update(explicitSecret).digest();
  }
  const envPassword = process.env.SUPER_ADMIN_PASSWORD || '';
  if (envPassword) {
    return crypto
      .createHash('sha256')
      .update(`portafacil-super-admin-token:${envPassword}`)
      .digest();
  }
  return FALLBACK_SIGNING_SECRET;
}

function safeStringEqual(a: string, b: string): boolean {
  const aBuf = crypto.createHash('sha256').update(a).digest();
  const bBuf = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyScryptPassword(password: string, record: ClaimedAdminRecord): boolean {
  const derived = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.passwordHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function issueSignedToken(email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ sub: email, role: 'super_admin', exp: expiresAt })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifySignedToken(token: string): { email: string; expiresAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (
      parsed.role !== 'super_admin' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { email: parsed.sub, expiresAt: parsed.exp };
  } catch {
    return null;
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

  let body: AuthBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as AuthBody;
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON inválido.' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as AuthBody;
  }

  const action = body.action;
  const envCreds = getEnvCredentials();

  // 1. Check whether server env credentials or preview claim are set
  if (action === 'config-status') {
    return res.status(200).json({
      ok: true,
      configured: Boolean(envCreds),
      claimed: Boolean(claimedAdmin),
    });
  }

  // 2. Verify existing Bearer session token
  if (action === 'verify') {
    const authHeader = getHeaderValue(req.headers, 'authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = token ? verifySignedToken(token) : null;
    if (!verified) {
      return res.status(401).json({ ok: false, error: 'Sessão expirada ou inválida.' });
    }
    return res.status(200).json({ ok: true, email: verified.email });
  }

  // 3. First-run setup/claim (only available when env credentials are not yet configured)
  if (action === 'claim') {
    if (envCreds) {
      return res.status(403).json({
        ok: false,
        error: 'Credenciais já configuradas nas variáveis de ambiente do servidor.',
      });
    }
    if (claimedAdmin) {
      return res.status(409).json({
        ok: false,
        error: 'O acesso Super Admin já foi configurado. Faça login normalmente.',
      });
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || email.length > 120) {
      return res.status(400).json({ ok: false, error: 'Informe um e-mail válido.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        ok: false,
        error: 'A senha deve conter no mínimo 8 caracteres.',
      });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, salt);
    claimedAdmin = { email, salt, passwordHash };

    const session = issueSignedToken(email);
    return res.status(200).json({
      ok: true,
      email,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  }

  // 4. Standard login
  if (action === 'login') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Informe e-mail e senha.' });
    }

    if (envCreds) {
      const emailOk = safeStringEqual(email, envCreds.email);
      const passOk = safeStringEqual(password, envCreds.password);
      if (!emailOk || !passOk) {
        return res.status(401).json({ ok: false, error: 'E-mail ou senha inválidos.' });
      }
      const session = issueSignedToken(envCreds.email);
      return res.status(200).json({
        ok: true,
        email: envCreds.email,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    }

    if (claimedAdmin) {
      const emailOk = safeStringEqual(email, claimedAdmin.email);
      const passOk = verifyScryptPassword(password, claimedAdmin);
      if (!emailOk || !passOk) {
        return res.status(401).json({ ok: false, error: 'E-mail ou senha inválidos.' });
      }
      const session = issueSignedToken(claimedAdmin.email);
      return res.status(200).json({
        ok: true,
        email: claimedAdmin.email,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    }

    return res.status(503).json({
      ok: false,
      needsSetup: true,
      error:
        'Defina SUPER_ADMIN_EMAIL e SUPER_ADMIN_PASSWORD nas variáveis de ambiente da Vercel ou conclua o primeiro acesso.',
    });
  }

  return res.status(400).json({ ok: false, error: 'Ação inválida.' });
}
