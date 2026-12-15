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
    description: 'Dự án Nova trong hệ sinh thái ANIGLOBAL.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'stocklab',
    name: 'StockLab',
    description: 'Thị trường mô phỏng.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'unitedchat',
    name: 'UnitedChat',
    description: 'Nền tảng trò chuyện công khai trên GitHub Pages.',
    link: 'https://aniglobal.github.io/UnitedChat/',
    status: 'on-going'
  },
  {
    slug: 'formtext',
    name: 'FormText',
    description: 'Nền tảng biểu mẫu và nội dung.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'linksite',
    name: 'LinkSite',
    description: 'Trang cá nhân và liên kết.',
    link: '',
    status: 'on-going'
  },
  {
    slug: 'aniviet',
    name: 'ANIVIET',
    description: 'Anime, manga và văn hóa Nhật Bản.',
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
      .catch(() => setError('Đang hiển thị danh sách mặc định.'))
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
        <a href="/Aniglobal/">Trang chủ</a>
        <a href="/Aniglobal/products">Sản phẩm</a>
        <a href="/Aniglobal/about">Giới thiệu</a>
        <a className="nav-cta" href="/Aniglobal/login">Tài khoản</a>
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
        <h1>Hệ sinh thái số của ANIGLOBAL.</h1>
        <p className="lede">
          Một danh tính ANIGLOBAL Account, một lớp quản trị trung tâm và các sản phẩm độc lập
          cùng vận hành trên nền tảng chung.
        </p>
        <div className="hero-actions">
          <a className="button" href="/Aniglobal/products">Khám phá sản phẩm</a>
          <a className="button ghost" href="/Aniglobal/about">Về ANIGLOBAL</a>
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">PRODUCTS</p>
          <h2>Đang vận hành</h2>
        </div>
        {loading && <p className="muted">Đang tải...</p>}
        {error && <p className="error">{error}</p>}
        <div className="grid">
          {platforms.map((platform) => (
            <a className="card" href={`/Aniglobal/product/${platform.slug}`} key={platform.slug}>
              <span className="status">{platform.status}</span>
              <h3>{platform.name}</h3>
              <p>{platform.description || 'Sản phẩm thuộc hệ sinh thái ANIGLOBAL.'}</p>
              <span className="card-link">Xem chi tiết</span>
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
      <h1>Sản phẩm</h1>
      <p className="lede">Danh sách được đồng bộ từ ANIGLOBAL Admin API.</p>
      {loading && <p className="muted">Đang tải...</p>}
      {error && <p className="error">{error}</p>}
      <div className="grid">
        {platforms.map((platform) => (
          <a className="card" href={`/Aniglobal/product/${platform.slug}`} key={platform.slug}>
            <span className="status">{platform.status}</span>
            <h3>{platform.name}</h3>
            <p>{platform.description}</p>
            <span className="card-link">Xem chi tiết</span>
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
      <a className="back" href="/Aniglobal/products">← Sản phẩm</a>
      {loading && <p className="muted">Đang tải...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !platform && (
        <>
          <h1>Không tìm thấy sản phẩm</h1>
          <p className="lede">Sản phẩm không tồn tại hoặc đã đóng.</p>
        </>
      )}
      {platform && (
        <article className="detail">
          <p className="eyebrow">{platform.status}</p>
          <h1>{platform.name}</h1>
          <p className="lede">{platform.description}</p>
          {platform.link ? (
            <a className="button" href={platform.link} rel="noreferrer">Mở sản phẩm</a>
          ) : (
            <p className="muted">Sản phẩm này chưa mở công khai.</p>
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
        ANIGLOBAL xây dựng hệ sinh thái sản phẩm số với một danh tính chung, phân quyền trung tâm
        và dữ liệu vận hành độc lập cho từng sản phẩm.
      </p>
      <div className="about-grid">
        <div><h3>ANIGLOBAL Account</h3><p>Nguồn xác thực duy nhất, 2FA và phiên đăng nhập an toàn.</p></div>
        <div><h3>ANIGLOBAL Admin</h3><p>Quản trị tập trung với RBAC, audit và scope theo sản phẩm.</p></div>
        <div><h3>Sản phẩm</h3><p>Nova, StockLab, UnitedChat, FormText, LinkSite và ANIVIET.</p></div>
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

  if (!turnstileSiteKey) return <p className="error auth-message">Turnstile chưa được cấu hình.</p>;
  if (scriptError) return <p className="error auth-message">Không tải được Turnstile. Vui lòng tải lại trang.</p>;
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
      setError('Auth URL chưa được cấu hình.');
      return;
    }
    if (!turnstileToken) {
      setError('Vui lòng chờ xác minh bot hoàn tất.');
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
      if (!response.ok) throw new Error(String(data.error || `Đăng nhập thất bại (${response.status})`));
      if (!data.token || !data.user) throw new Error('Phản hồi đăng nhập không hợp lệ.');
      setToken(String(data.token));
      setUser(data.user as AccountUser);
      setPassword('');
      setStage(data.user.authenticator_enabled ? 'ready' : 'enable');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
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
      if (!response.ok) throw new Error(String(data.error || `Không tạo được thiết lập 2FA (${response.status})`));
      setSetup({
        secret: String(data.secret || ''),
        uri: String(data.uri || ''),
        recoveryKey: String(data.recoveryKey || '')
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được thiết lập 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const verifySetup = async () => {
    if (!token) return;
    const trimmed = code.trim();
    if (trimmed.length !== 6) {
      setError('Mã xác thực phải có 6 chữ số.');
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
      if (!response.ok) throw new Error(String(data.error || `Không xác minh được mã (${response.status})`));
      setCode('');
      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mã xác thực không đúng.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page narrow">
      <p className="eyebrow">ACCOUNT</p>
      <h1>Đăng nhập ANIGLOBAL Account</h1>
      <p className="lede">
        Trang này không lưu mật khẩu. Việc xác thực được thực hiện tại dịch vụ ANIGLOBAL Account.
      </p>
      {stage === 'login' && (
        <form className="auth-form" onSubmit={handleLogin}>
          <label className="auth-field">
            Email hoặc tên đăng nhập
            <input
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="auth-field">
            Mật khẩu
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
            <p className="error auth-message">Auth URL chưa được cấu hình.</p>
          )}
          {error && <p className="error auth-message">{error}</p>}
          <div className="auth-actions">
            <button className="button" type="submit" disabled={busy}>
              {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </div>
        </form>
      )}
      {stage !== 'login' && user && (
        <section className="auth-panel">
          <p className="eyebrow">ĐÃ XÁC THỰC</p>
          <h2>{user.username}</h2>
          <p className="muted auth-user">{user.email} · {user.role}</p>
          {stage === 'enable' && !setup && (
            <>
              <p className="auth-note">
                Tài khoản chưa bật xác thực hai yếu tố (2FA). Bạn cần tự thiết lập authenticator trước khi vào Admin.
              </p>
              {error && <p className="error auth-message">{error}</p>}
              <div className="auth-actions">
                <button className="button" type="button" onClick={startSetup} disabled={busy}>
                  {busy ? 'Đang tạo thiết lập...' : 'Thiết lập 2FA'}
                </button>
              </div>
            </>
          )}
          {stage === 'enable' && setup && (
            <div className="auth-setup">
              <p className="auth-note">
                Thêm tài khoản vào ứng dụng authenticator bằng mã bí mật dưới đây, sau đó nhập mã 6 chữ số.
              </p>
              <div className="auth-field">
                <span>Mã bí mật (secret)</span>
                <code className="auth-secret">{setup.secret}</code>
              </div>
              <div className="auth-field">
                <span>Khóa khôi phục (chỉ hiển thị một lần)</span>
                <code className="auth-secret">{setup.recoveryKey}</code>
              </div>
              <p className="auth-warning">
                Hãy lưu khóa khôi phục ở nơi an toàn. Bạn cần nó để khôi phục khi mất thiết bị.
              </p>
              <label className="auth-field">
                Mã xác thực 6 chữ số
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
                  {busy ? 'Đang xác minh...' : 'Xác nhận và bật 2FA'}
                </button>
              </div>
            </div>
          )}
          {stage === 'done' && (
            <>
              <p className="auth-note">2FA đã được bật thành công.</p>
              {setup && (
                <div className="auth-field">
                  <span>Khóa khôi phục (chỉ hiển thị một lần)</span>
                  <code className="auth-secret">{setup.recoveryKey}</code>
                </div>
              )}
              {isStaff ? (
                <div className="auth-actions">
                  <a className="button" href="/Aniglobal_Admin/">Mở ANIGLOBAL Admin</a>
                </div>
              ) : (
                <p className="auth-note">Bạn đã đăng nhập ANIGLOBAL Account.</p>
              )}
            </>
          )}
          {stage === 'ready' && (
            <>
              <p className="auth-note">Tài khoản đã bật 2FA. Đăng nhập Admin sẽ yêu cầu mã TOTP.</p>
              {isStaff && (
                <div className="auth-actions">
                  <a className="button" href="/Aniglobal_Admin/">Mở ANIGLOBAL Admin</a>
                </div>
              )}
            </>
          )}
          <div className="auth-actions">
            <a className="button ghost" href="/Aniglobal/">Về trang chủ</a>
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
      <h1>Tiếp tục đăng nhập</h1>
      <p className="lede">
        {params.get('code')
          ? 'Đã nhận mã ủy quyền. Phiên đăng nhập sẽ được hoàn tất bởi ứng dụng đích.'
          : 'Không có mã ủy quyền trong đường dẫn.'}
      </p>
      <a className="button ghost" href="/Aniglobal/">Về trang chủ</a>
    </main>
  );
}

function NotFound() {
  return (
    <main className="page narrow">
      <p className="eyebrow">404</p>
      <h1>Không tìm thấy trang</h1>
      <a className="button" href="/Aniglobal/">Về trang chủ</a>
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
        <span>Tài khoản · Quản trị · Sản phẩm</span>
      </footer>
    </>
  );
}
