import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    ANIGLOBAL_CONFIG?: {
      adminApiUrl?: string;
      authUrl?: string;
      turnstileSiteKey?: string;
    };
    turnstile?: TurnstileApi;
  }
}

type AccountUser = {
  id: number;
  email: string;
  username: string;
  role: string;
  authenticator_enabled?: boolean;
  two_factor_enabled?: boolean;
};

type TwoFactorSetup = {
  secret: string;
  uri: string;
  recoveryKey: string;
};

type Platform = {
  slug: string;
  name: string;
  description: string;
  link: string;
  status: string;
};

const FALLBACK_PLATFORMS: Platform[] = [
  {
    slug: 'nova',
    name: 'Nova',
    description: 'Du an Nova trong he sinh thai ANIGLOBAL.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'stocklab',
    name: 'StockLab',
    description: 'Thi truong mo phong.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'unitedchat',
    name: 'UnitedChat',
    description: 'Nen tang tro chuyen cong khai tren GitHub Pages.',
    link: 'https://aniglobal.github.io/UnitedChat/',
    status: 'on-going'
  },
  {
    slug: 'formtext',
    name: 'FormText',
    description: 'Nen tang bieu mau va noi dung.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'linksite',
    name: 'LinkSite',
    description: 'Trang ca nhan va lien ket.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'aniviet',
    name: 'ANIVIET',
    description: 'Anime, manga va van hoa Nhat Ban.',
    link: '',
    status: 'on-going'
  }
];

const config = window.ANIGLOBAL_CONFIG || {};
const adminApiUrl = (config.adminApiUrl || '').replace(/\/$/, '');
const authUrl = (config.authUrl || '').replace(/\/$/, '');
const turnstileSiteKey = (config.turnstileSiteKey || '').trim();
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function routePath() {
  const path = window.location.pathname.replace(/^\/Aniglobal/, '') || '/';
  return path.endsWith('/') && path.length > 1 ? path.slice(0, -1) : path;
}

function usePlatforms() {
  const [platforms, setPlatforms] = useState<Platform[]>(FALLBACK_PLATFORMS);
  const [loading, setLoading] = useState(Boolean(adminApiUrl));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!adminApiUrl) {
      setLoading(false);
      return;
    }
    fetch(`${adminApiUrl}/v1/platforms`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`API_${response.status}`);
        return response.json();
      })
      .then((data) => {
        const live = Array.isArray(data.platforms) ? data.platforms : [];
        if (live.length > 0) setPlatforms(live);
      })
      .catch(() => setError('Dang hien thi danh sach mac dinh.'))
      .finally(() => setLoading(false));
  }, []);

  return { platforms, loading, error };
}

function Header() {
  return (
    <header className="site-header">
      <a className="brand" href="/Aniglobal/">
        <span className="brand-dot" />
        ANIGLOBAL
      </a>
      <nav>
        <a href="/Aniglobal/">Home</a>
        <a href="/Aniglobal/products">Products</a>
        <a href="/Aniglobal/about">About</a>
        <a className="nav-cta" href="/Aniglobal/login">Account</a>
      </nav>
    </header>
  );
}

function Home() {
  const { platforms, loading, error } = usePlatforms();
  return (
    <main>
      <section className="hero">
        <p className="eyebrow">ONE ACCOUNT. SIX PRODUCTS.</p>
        <h1>He sinh thai so cua ANIGLOBAL.</h1>
        <p className="lede">
          Mot danh tinh ANIGLOBAL Account, mot lop quan tri trung tam va cac san pham doc lap
          cung van hanh tren nen tang chung.
        </p>
        <div className="hero-actions">
          <a className="button" href="/Aniglobal/products">Kham pha san pham</a>
          <a className="button ghost" href="/Aniglobal/about">Ve ANIGLOBAL</a>
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">PRODUCTS</p>
          <h2>Dang van hanh</h2>
        </div>
        {loading && <p className="muted">Dang tai...</p>}
        {error && <p className="error">{error}</p>}
        <div className="grid">
          {platforms.map((platform) => (
            <a className="card" href={`/Aniglobal/product/${platform.slug}`} key={platform.slug}>
              <span className="status">{platform.status}</span>
              <h3>{platform.name}</h3>
              <p>{platform.description || 'San pham thuoc he sinh thai ANIGLOBAL.'}</p>
              <span className="card-link">Xem chi tiet</span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}

function Products() {
  const { platforms, loading, error } = usePlatforms();
  return (
    <main className="page">
      <p className="eyebrow">CATALOG</p>
      <h1>San pham</h1>
      <p className="lede">Danh sach duoc dong bo tu ANIGLOBAL Admin API.</p>
      {loading && <p className="muted">Dang tai...</p>}
      {error && <p className="error">{error}</p>}
      <div className="grid">
        {platforms.map((platform) => (
          <a className="card" href={`/Aniglobal/product/${platform.slug}`} key={platform.slug}>
            <span className="status">{platform.status}</span>
            <h3>{platform.name}</h3>
            <p>{platform.description}</p>
            <span className="card-link">Xem chi tiet</span>
          </a>
        ))}
      </div>
    </main>
  );
}

function ProductDetail({ slug }: { slug: string }) {
  const { platforms, loading, error } = usePlatforms();
  const platform = platforms.find((item) => item.slug === slug);
  return (
    <main className="page">
      <a className="back" href="/Aniglobal/products">← San pham</a>
      {loading && <p className="muted">Dang tai...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !platform && (
        <>
          <h1>Khong tim thay san pham</h1>
          <p className="lede">San pham khong ton tai hoac da dong.</p>
        </>
      )}
      {platform && (
        <article className="detail">
          <p className="eyebrow">{platform.status}</p>
          <h1>{platform.name}</h1>
          <p className="lede">{platform.description}</p>
          {platform.link ? (
            <a className="button" href={platform.link} rel="noreferrer">Mo san pham</a>
          ) : (
            <p className="muted">San pham nay chua mo cong khai.</p>
          )}
        </article>
      )}
    </main>
  );
}

function About() {
  return (
    <main className="page">
      <p className="eyebrow">ABOUT</p>
      <h1>ANIGLOBAL</h1>
      <p className="lede">
        ANIGLOBAL xay dung he sinh thai san pham so voi mot danh tinh chung, phan quyen trung tam
        va du lieu van hanh doc lap cho tung san pham.
      </p>
      <div className="about-grid">
        <div><h3>ANIGLOBAL Account</h3><p>Nguon xac thuc duy nhat, 2FA va phien dang nhap an toan.</p></div>
        <div><h3>ANIGLOBAL Admin</h3><p>Quan tri tap trung voi RBAC, audit va scope theo san pham.</p></div>
        <div><h3>San pham</h3><p>Nova, StockLab, UnitedChat, FormText, LinkSite va ANIVIET.</p></div>
      </div>
    </main>
  );
}

function TurnstileBox({ onToken }: { onToken: (token: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptError, setScriptError] = useState(false);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    let widgetId = '';
    const render = () => {
      if (cancelled || widgetId || !containerRef.current || !window.turnstile) return;
      widgetId = window.turnstile.render(containerRef.current, {
        sitekey: turnstileSiteKey,
        action: 'login',
        theme: 'light',
        callback: (token: string) => { if (!cancelled) onToken(token); },
        'expired-callback': () => { if (!cancelled) onToken(''); },
        'error-callback': () => { if (!cancelled) onToken(''); }
      });
    };
    if (window.turnstile) {
      render();
      return () => {
        cancelled = true;
        if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
      };
    }
    let script = document.querySelector<HTMLScriptElement>('script[data-aniglobal-turnstile]');
    if (!script) {
      script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.defer = true;
      script.dataset.aniglobalTurnstile = 'true';
      document.head.appendChild(script);
    }
    const onLoad = () => render();
    const onError = () => { if (!cancelled) setScriptError(true); };
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (window.turnstile) render();
    return () => {
      cancelled = true;
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [onToken]);

  if (!turnstileSiteKey) return <p className="error auth-message">Turnstile chua duoc cau hinh.</p>;
  if (scriptError) return <p className="error auth-message">Khong tai duoc Turnstile. Vui long tai lai trang.</p>;
  return <div className="auth-turnstile" ref={containerRef} />;
}

function Login() {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'login' | 'enable' | 'ready' | 'done'>('login');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [token, setToken] = useState('');
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');

  const isStaff = user ? ['owner', 'admin', 'moderator'].includes(String(user.role).toLowerCase()) : false;

  const readJson = async (response: Response) => {
    try {
      return await response.json();
    } catch {
      return {};
    }
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!authUrl) {
      setError('Auth URL chua duoc cau hinh.');
      return;
    }
    if (!turnstileToken) {
      setError('Vui long cho xac minh bot hoan tat.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`${authUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginId.trim(),
          password,
          'cf-turnstile-response': turnstileToken,
          turnstile: turnstileToken
        })
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || `Dang nhap that bai (${response.status})`));
      if (!data.token || !data.user) throw new Error('Phan hoi dang nhap khong hop le.');
      setToken(String(data.token));
      setUser(data.user as AccountUser);
      setPassword('');
      setStage(data.user.authenticator_enabled ? 'ready' : 'enable');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dang nhap that bai.');
      setTurnstileToken('');
      setTurnstileKey((value) => value + 1);
    } finally {
      setBusy(false);
    }
  };

  const startSetup = async () => {
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${authUrl}/api/auth/2fa/setup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || `Khong tao duoc thiet lap 2FA (${response.status})`));
      setSetup({
        secret: String(data.secret || ''),
        uri: String(data.uri || ''),
        recoveryKey: String(data.recoveryKey || '')
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong tao duoc thiet lap 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const verifySetup = async () => {
    if (!token) return;
    const trimmed = code.trim();
    if (trimmed.length !== 6) {
      setError('Ma xac thuc phai co 6 chu so.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${authUrl}/api/auth/2fa/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ code: trimmed })
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || `Khong xac minh duoc ma (${response.status})`));
      setCode('');
      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ma xac thuc khong dung.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page narrow">
      <p className="eyebrow">ACCOUNT</p>
      <h1>Dang nhap ANIGLOBAL Account</h1>
      <p className="lede">
        Trang nay khong luu mat khau. Viec xac thuc duoc thuc hien tai dich vu ANIGLOBAL Account.
      </p>
      {stage === 'login' && (
        <form className="auth-form" onSubmit={handleLogin}>
          <label className="auth-field">
            Email hoac ten dang nhap
            <input
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="auth-field">
            Mat khau
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {authUrl ? (
            <TurnstileBox key={turnstileKey} onToken={setTurnstileToken} />
          ) : (
            <p className="error auth-message">Auth URL chua duoc cau hinh.</p>
          )}
          {error && <p className="error auth-message">{error}</p>}
          <div className="auth-actions">
            <button className="button" type="submit" disabled={busy}>
              {busy ? 'Dang dang nhap...' : 'Dang nhap'}
            </button>
          </div>
        </form>
      )}
      {stage !== 'login' && user && (
        <section className="auth-panel">
          <p className="eyebrow">DA XAC THUC</p>
          <h2>{user.username}</h2>
          <p className="muted auth-user">{user.email} · {user.role}</p>
          {stage === 'enable' && !setup && (
            <>
              <p className="auth-note">
                Tai khoan chua bat xac thuc hai yeu to (2FA). Ban can tu thiet lap authenticator truoc khi vao Admin.
              </p>
              {error && <p className="error auth-message">{error}</p>}
              <div className="auth-actions">
                <button className="button" type="button" onClick={startSetup} disabled={busy}>
                  {busy ? 'Dang tao thiet lap...' : 'Thiet lap 2FA'}
                </button>
              </div>
            </>
          )}
          {stage === 'enable' && setup && (
            <div className="auth-setup">
              <p className="auth-note">
                Them tai khoan vao ung dung authenticator bang secret duoi day, sau do nhap ma 6 chu so.
              </p>
              <div className="auth-field">
                <span>Secret</span>
                <code className="auth-secret">{setup.secret}</code>
              </div>
              <div className="auth-field">
                <span>Recovery key (chi hien mot lan)</span>
                <code className="auth-secret">{setup.recoveryKey}</code>
              </div>
              <p className="auth-warning">
                Hay luu recovery key o noi an toan. Ban can no de khoi phuc khi mat thiet bi.
              </p>
              <label className="auth-field">
                Ma xac thuc 6 chu so
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                />
              </label>
              {error && <p className="error auth-message">{error}</p>}
              <div className="auth-actions">
                <button className="button" type="button" onClick={verifySetup} disabled={busy || code.trim().length !== 6}>
                  {busy ? 'Dang xac minh...' : 'Xac nhan va bat 2FA'}
                </button>
              </div>
            </div>
          )}
          {stage === 'done' && (
            <>
              <p className="auth-note">2FA da duoc bat thanh cong.</p>
              {setup && (
                <div className="auth-field">
                  <span>Recovery key (chi hien mot lan)</span>
                  <code className="auth-secret">{setup.recoveryKey}</code>
                </div>
              )}
              {isStaff ? (
                <div className="auth-actions">
                  <a className="button" href="/Aniglobal_Admin/">Mo ANIGLOBAL Admin</a>
                </div>
              ) : (
                <p className="auth-note">Ban da dang nhap ANIGLOBAL Account.</p>
              )}
            </>
          )}
          {stage === 'ready' && (
            <>
              <p className="auth-note">Tai khoan da bat 2FA. Dang nhap Admin se yeu cau ma TOTP.</p>
              {isStaff && (
                <div className="auth-actions">
                  <a className="button" href="/Aniglobal_Admin/">Mo ANIGLOBAL Admin</a>
                </div>
              )}
            </>
          )}
          <div className="auth-actions">
            <a className="button ghost" href="/Aniglobal/">Ve trang chu</a>
          </div>
        </section>
      )}
    </main>
  );
}

function AuthContinue() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  return (
    <main className="page narrow">
      <p className="eyebrow">AUTH</p>
      <h1>Tiep tuc dang nhap</h1>
      <p className="lede">
        {params.get('code')
          ? 'Da nhan ma uy quyen. Phien dang nhap se duoc hoan tat boi ung dung dich.'
          : 'Khong co ma uy quyen trong duong dan.'}
      </p>
      <a className="button ghost" href="/Aniglobal/">Ve trang chu</a>
    </main>
  );
}

function NotFound() {
  return (
    <main className="page narrow">
      <p className="eyebrow">404</p>
      <h1>Khong tim thay trang</h1>
      <a className="button" href="/Aniglobal/">Ve trang chu</a>
    </main>
  );
}

export default function App() {
  const path = routePath();
  let content = <NotFound />;
  if (path === '/' || path === '/index.html') content = <Home />;
  else if (path === '/products') content = <Products />;
  else if (path.startsWith('/product/')) content = <ProductDetail slug={decodeURIComponent(path.split('/')[2] || '')} />;
  else if (path === '/about') content = <About />;
  else if (path === '/login') content = <Login />;
  else if (path === '/auth/continue') content = <AuthContinue />;

  return (
    <>
      <Header />
      {content}
      <footer>
        <span>ANIGLOBAL</span>
        <span>Account · Admin · Products</span>
      </footer>
    </>
  );
}
