import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode
} from 'react';
import { QRCodeSVG } from 'qrcode.react';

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
  status?: string;
  status_reason?: string | null;
  suspended_until?: string | null;
  authenticator_enabled?: boolean;
  two_factor_enabled?: boolean;
  last_login_at?: string | null;
  login_count?: number;
  created_at?: string | number;
};

type StoredAuth = {
  token: string;
  user: AccountUser;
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

type IconName =
  | 'arrow-right'
  | 'arrow-up-right'
  | 'arrow-left'
  | 'shield-check'
  | 'smartphone'
  | 'qr'
  | 'key'
  | 'copy'
  | 'check'
  | 'lock'
  | 'user'
  | 'sparkles'
  | 'layers'
  | 'chat'
  | 'form'
  | 'link'
  | 'play'
  | 'box'
  | 'globe'
  | 'eye'
  | 'eye-off'
  | 'chevron-down'
  | 'info'
  | 'alert'
  | 'x'
  | 'logout'
  | 'mail'
  | 'monitor';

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
const TOKEN_KEY = 'aniglobal.account.token';
const USER_KEY = 'aniglobal.account.user';

function routePath() {
  const path = window.location.pathname.replace(/^\/Aniglobal/, '') || '/';
  return path.endsWith('/') && path.length > 1 ? path.slice(0, -1) : path;
}

async function readJson(response: Response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof TypeError) return fallback;
  return error instanceof Error && error.message ? error.message : fallback;
}

function readStorage(key: string) {
  try {
    return localStorage.getItem(key) || sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredAuth(): StoredAuth | null {
  const token = readStorage(TOKEN_KEY);
  const rawUser = readStorage(USER_KEY);
  if (!token || !rawUser) return null;
  try {
    const user = JSON.parse(rawUser) as AccountUser;
    if (!user || typeof user !== 'object' || !user.username) return null;
    return { token, user };
  } catch {
    return null;
  }
}

function saveStoredAuth(token: string, user: AccountUser) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      /* storage blocked */
    }
  }
}

function clearStoredAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

function safeNextPath(raw: string | null) {
  if (!raw) return '';
  const value = raw.trim();
  if (!value || value.startsWith('//') || value.includes('\\') || /[\u0000-\u001f]/.test(value)) return '';
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return '';
    if (url.pathname === '/auth/continue') {
      url.pathname = '/Aniglobal/auth/continue';
    }
    if (!url.pathname.startsWith('/Aniglobal/')) return '';
    if (url.pathname === '/Aniglobal/login' || url.pathname === '/Aniglobal/register') return '';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '';
  }
}

function isStaffRole(role: string) {
  return ['owner', 'admin', 'moderator'].includes(String(role || '').toLowerCase());
}

function roleLabel(role: string) {
  switch (String(role || '').toLowerCase()) {
    case 'owner':
      return 'Owner';
    case 'admin':
      return 'Admin';
    case 'moderator':
      return 'Moderator';
    default:
      return 'Thành viên';
  }
}

function roleClass(role: string) {
  const normalized = String(role || '').toLowerCase();
  if (['owner', 'admin', 'moderator'].includes(normalized)) return `role-badge ${normalized}`;
  return 'role-badge member';
}

function statusLabel(status: string) {
  const key = String(status || '').toLowerCase().replace(/_/g, '-');
  if (['on-going', 'ongoing', 'active', 'live', 'ready'].includes(key)) return 'Đang vận hành';
  if (['beta', 'testing'].includes(key)) return 'Beta';
  if (['soon', 'coming-soon', 'planned'].includes(key)) return 'Sắp ra mắt';
  return status || 'Đang phát triển';
}

function productIcon(slug: string): IconName {
  switch (String(slug || '').toLowerCase()) {
    case 'nova':
      return 'sparkles';
    case 'stocklab':
      return 'layers';
    case 'unitedchat':
      return 'chat';
    case 'formtext':
      return 'form';
    case 'linksite':
      return 'link';
    case 'aniviet':
      return 'play';
    case 'openwpc':
      return 'box';
    default:
      return 'globe';
  }
}

const ICON_PATHS: Record<IconName, ReactNode> = {
  'arrow-right': <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  'arrow-up-right': <><path d="M7 17 17 7" /><path d="M7 7h10v10" /></>,
  'arrow-left': <><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></>,
  'shield-check': <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>,
  smartphone: <><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 18h2" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3h-3z" /><path d="M20 14v3" /><path d="M14 20h3" /><path d="M20 20h.01" /></>,
  key: <><circle cx="7.5" cy="15.5" r="4.5" /><path d="m10.7 12.3 8.8-8.8" /><path d="m16 7 2.5 2.5" /><path d="m18.8 4.2 2.5 2.5" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></>,
  chat: <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H7l-4 3V11.5a8.5 8.5 0 0 1 17 0z" />,
  form: <><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M8 8h8" /><path d="M8 12h8" /><path d="M8 16h5" /></>,
  link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" /></>,
  play: <path d="m8 5 11 7-11 7z" />,
  box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5" /><path d="M12 12v9" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  'eye-off': <><path d="m3 3 18 18" /><path d="M10.6 5.2A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4.1" /><path d="M6.6 6.9A18.8 18.8 0 0 0 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4-.8" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></>,
  alert: <><path d="M10.3 3.7 2.5 17a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  logout: <><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /><path d="M21 19V5a2 2 0 0 0-2-2h-6" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 8 9 6 9-6" /></>,
  monitor: <><rect x="3" y="4" width="18" height="12" rx="2.5" /><path d="M8 20h8" /><path d="M12 16v4" /></>
};

function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

type AuthContextValue = {
  user: AccountUser | null;
  token: string;
  setSession: (token: string, user: AccountUser) => void;
  updateUser: (patch: Partial<AccountUser>) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<StoredAuth | null>(() => readStoredAuth());

  useEffect(() => {
    if (!authUrl) return;
    const stored = readStoredAuth();
    if (!stored?.token) return;
    let cancelled = false;
    fetch(`${authUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${stored.token}` },
      cache: 'no-store'
    })
      .then(async (response) => {
        const data = await readJson(response);
        if (cancelled) return;
        if (response.status === 401) {
          clearStoredAuth();
          setSessionState(null);
          return;
        }
        if (response.ok && data.user) {
          const next = { token: stored.token, user: data.user as AccountUser };
          saveStoredAuth(next.token, next.user);
          setSessionState(next);
        }
      })
      .catch(() => {
        /* keep cached session while offline */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setSession = useCallback((nextToken: string, nextUser: AccountUser) => {
    const next = { token: nextToken, user: nextUser };
    saveStoredAuth(next.token, next.user);
    setSessionState(next);
  }, []);

  const updateUser = useCallback((patch: Partial<AccountUser>) => {
    setSessionState((current) => {
      if (!current) return current;
      const next = { ...current, user: { ...current.user, ...patch } };
      saveStoredAuth(next.token, next.user);
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    const currentToken = session?.token;
    clearStoredAuth();
    setSessionState(null);
    if (!currentToken || !authUrl) return;
    try {
      await fetch(`${authUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}` }
      });
    } catch {
      /* local session is already cleared */
    }
  }, [session?.token]);

  return (
    <AuthContext.Provider value={{ user: session?.user || null, token: session?.token || '', setSession, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

function Brand() {
  return (
    <a className="brand" href="/Aniglobal/" aria-label="ANIGLOBAL - Trang chủ">
      <span className="brand-mark"><Icon name="sparkles" size={18} /></span>
      <span className="brand-name">ANI<span>GLOBAL</span></span>
    </a>
  );
}

function Header() {
  const { user } = useAuth();
  const path = routePath();
  const productsActive = path === '/products' || path.startsWith('/product/');
  const initial = user?.username?.trim().charAt(0).toUpperCase() || 'A';

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className="site-nav" aria-label="Điều hướng chính">
          <div className="nav-links">
            <a className={`nav-link${path === '/' ? ' active' : ''}`} href="/Aniglobal/">Trang chủ</a>
            <a className={`nav-link${productsActive ? ' active' : ''}`} href="/Aniglobal/products">Sản phẩm</a>
            <a className={`nav-link${path === '/about' ? ' active' : ''}`} href="/Aniglobal/about">Giới thiệu</a>
          </div>
          <div className="nav-auth">
            {user ? (
              <a className="nav-cta nav-user" href="/Aniglobal/account" title="Tài khoản của bạn">
                <span className="nav-avatar">{initial}</span>
                <span className="nav-user-name">{user.username}</span>
              </a>
            ) : (
              <>
                <a className="nav-cta" href="/Aniglobal/login">Đăng nhập</a>
                <a className="nav-cta primary" href="/Aniglobal/register">Đăng ký</a>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Brand />
          <p>Một danh tính ANIGLOBAL Account cho toàn bộ hệ sinh thái sản phẩm số.</p>
        </div>
        <div className="footer-nav">
          <div className="footer-col">
            <span>Khám phá</span>
            <a href="/Aniglobal/">Trang chủ</a>
            <a href="/Aniglobal/products">Sản phẩm</a>
            <a href="/Aniglobal/about">Giới thiệu</a>
          </div>
          <div className="footer-col">
            <span>Tài khoản</span>
            <a href="/Aniglobal/login">Đăng nhập</a>
            <a href="/Aniglobal/register">Đăng ký</a>
            <a href="/Aniglobal/account">Quản lý tài khoản</a>
          </div>
        </div>
      </div>
    </footer>
  );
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

function ProductCard({ platform }: { platform: Platform }) {
  return (
    <a className="product-card" href={`/Aniglobal/product/${platform.slug}`}>
      <div className="product-card-top">
        <span className="product-icon"><Icon name={productIcon(platform.slug)} size={22} /></span>
        <span className="product-arrow"><Icon name="arrow-up-right" size={18} /></span>
      </div>
      <div className="product-meta">
        <span className="status-dot" />
        {statusLabel(platform.status)}
      </div>
      <h3>{platform.name}</h3>
      <p>{platform.description || 'Sản phẩm thuộc hệ sinh thái ANIGLOBAL.'}</p>
      <div className="product-card-footer">
        <span>Xem chi tiết</span>
        <Icon name="arrow-right" size={16} />
      </div>
    </a>
  );
}

function ProductCollection({ platforms, loading, error }: { platforms: Platform[]; loading: boolean; error: string }) {
  if (loading) {
    return (
      <div className="product-grid" aria-busy="true" aria-label="Đang tải sản phẩm">
        {[0, 1, 2].map((item) => (
          <div className="product-card skeleton-card" key={item}>
            <div className="skeleton-icon" />
            <div className="skeleton-line short" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line medium" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      {error && (
        <p className="notice">
          <Icon name="info" size={15} />
          {error}
        </p>
      )}
      <div className="product-grid">
        {platforms.map((platform) => (
          <ProductCard platform={platform} key={platform.slug} />
        ))}
      </div>
    </>
  );
}

function HeroVisual({ productCount }: { productCount: number }) {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hero-glow" />
      <div className="orbit-ring ring-one" />
      <div className="orbit-ring ring-two" />
      <div className="identity-card">
        <div className="identity-head">
          <span className="identity-avatar">A</span>
          <div>
            <span className="mini-label">ANIGLOBAL ACCOUNT</span>
            <strong>Một danh tính duy nhất</strong>
          </div>
          <span className="verified-chip"><Icon name="check" size={14} /></span>
        </div>
        <div className="identity-rows">
          <div className="identity-row"><span>Đăng nhập tập trung</span><b className="ok">Đang hoạt động</b></div>
          <div className="identity-row"><span>Xác thực hai lớp</span><b>Authenticator</b></div>
          <div className="identity-row"><span>Kết nối sản phẩm</span><b>{productCount} nền tảng</b></div>
        </div>
        <div className="identity-platforms">
          <span>NOVA</span>
          <span>STOCKLAB</span>
          <span>UNITEDCHAT</span>
          <span>FORMTEXT</span>
          <span>LINKSITE</span>
          <span>ANIVIET</span>
        </div>
      </div>
      <div className="float-badge badge-top">
        <span className="badge-icon"><Icon name="shield-check" size={15} /></span>
        Bảo vệ bằng 2FA
      </div>
      <div className="float-badge badge-bottom">
        <span className="pulse-dot" />
        {productCount} sản phẩm kết nối
      </div>
    </div>
  );
}

function Hero({ productCount }: { productCount: number }) {
  const { user } = useAuth();
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow-pill"><span className="pulse-dot" /> Hệ sinh thái số ANIGLOBAL</span>
        <h1>
          Một tài khoản.
          <span className="gradient-text">Cả hệ sinh thái.</span>
        </h1>
        <p className="lede">
          ANIGLOBAL Account là danh tính trung tâm để bạn đăng nhập và kết nối với mọi sản phẩm trong hệ sinh thái —
          từ trò chuyện, học tập đến giải trí và quản trị.
        </p>
        <div className="hero-actions">
          <a className="button" href="/Aniglobal/products">Khám phá sản phẩm <Icon name="arrow-right" /></a>
          <a className="button ghost" href={user ? '/Aniglobal/account' : '/Aniglobal/login'}>
            {user ? 'Tài khoản của bạn' : 'Đăng nhập'}
            <Icon name={user ? 'arrow-up-right' : 'lock'} size={16} />
          </a>
        </div>
        <div className="trust-row">
          <div className="trust-item"><strong>{productCount}</strong><span>Sản phẩm trong hệ sinh thái</span></div>
          <div className="trust-item"><strong>1</strong><span>Danh tính ANIGLOBAL Account</span></div>
          <div className="trust-item"><strong>2FA</strong><span>Bảo vệ bằng ứng dụng xác thực</span></div>
        </div>
      </div>
      <HeroVisual productCount={productCount} />
    </section>
  );
}

function CtaBand() {
  const { user } = useAuth();
  return (
    <div className="cta-band">
      <div>
        <p className="eyebrow">ANIGLOBAL ACCOUNT</p>
        <h2>{user ? 'Tài khoản của bạn đã sẵn sàng.' : 'Một tài khoản cho mọi hành trình.'}</h2>
        <p>
          {user
            ? 'Quản lý bảo mật, bật xác thực hai lớp và tiếp tục khám phá các sản phẩm trong hệ sinh thái.'
            : 'Tạo ANIGLOBAL Account để sử dụng cho toàn bộ hệ sinh thái sản phẩm chỉ với một lần đăng ký.'}
        </p>
      </div>
      <a className="button" href={user ? '/Aniglobal/account' : '/Aniglobal/register'}>
        {user ? 'Quản lý tài khoản' : 'Tạo tài khoản'}
        <Icon name="arrow-right" />
      </a>
    </div>
  );
}

function Home() {
  const { platforms, loading, error } = usePlatforms();
  return (
    <main>
      <div className="container">
        <Hero productCount={platforms.length} />
      </div>
      <section className="section" id="products">
        <div className="container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Sản phẩm</p>
              <h2>Một hệ sinh thái. <span className="gradient-text">Nhiều khả năng.</span></h2>
            </div>
            <p className="section-desc">
              Mỗi sản phẩm là một trải nghiệm riêng, cùng chia sẻ một danh tính ANIGLOBAL Account và một lớp bảo mật tập trung.
            </p>
          </div>
          <ProductCollection platforms={platforms} loading={loading} error={error} />
        </div>
      </section>
      <section className="container cta-section">
        <CtaBand />
      </section>
    </main>
  );
}

function Products() {
  const { platforms, loading, error } = usePlatforms();
  return (
    <main className="page">
      <div className="page-header">
        <p className="eyebrow">Danh mục sản phẩm</p>
        <h1>Sản phẩm <span className="gradient-text">ANIGLOBAL.</span></h1>
        <p className="lede">Khám phá các nền tảng đang được xây dựng trong hệ sinh thái ANIGLOBAL.</p>
      </div>
      <ProductCollection platforms={platforms} loading={loading} error={error} />
    </main>
  );
}

function ProductDetail({ slug }: { slug: string }) {
  const { platforms, loading, error } = usePlatforms();
  const platform = platforms.find((item) => item.slug === slug);
  return (
    <main className="page">
      <a className="back-link" href="/Aniglobal/products"><Icon name="arrow-left" size={16} /> Sản phẩm</a>
      {loading && (
        <p className="notice">
          <span className="spinner" />
          Đang tải thông tin sản phẩm...
        </p>
      )}
      {!loading && error && (
        <p className="notice">
          <Icon name="info" size={15} />
          {error}
        </p>
      )}
      {!loading && !platform && (
        <div className="empty-state">
          <span className="state-icon"><Icon name="box" size={28} /></span>
          <h1>Không tìm thấy sản phẩm</h1>
          <p className="lede">Sản phẩm không tồn tại hoặc đã ngừng hiển thị.</p>
          <a className="button ghost" href="/Aniglobal/products"><Icon name="arrow-left" size={16} /> Quay lại sản phẩm</a>
        </div>
      )}
      {platform && (
        <article className="detail-card">
          <div className="detail-head">
            <span className="product-icon detail-icon"><Icon name={productIcon(platform.slug)} size={28} /></span>
            <span className="status-chip"><span className="status-dot" /> {statusLabel(platform.status)}</span>
          </div>
          <h1>{platform.name}</h1>
          <p className="lede">{platform.description || 'Sản phẩm thuộc hệ sinh thái ANIGLOBAL.'}</p>
          <div className="detail-actions">
            {platform.link ? (
              <a className="button" href={platform.link} target="_blank" rel="noopener noreferrer">
                Mở sản phẩm <Icon name="arrow-up-right" size={16} />
              </a>
            ) : (
              <p className="muted-copy">Sản phẩm này chưa mở công khai.</p>
            )}
          </div>
        </article>
      )}
    </main>
  );
}

function About() {
  return (
    <main className="page">
      <div className="page-header">
        <p className="eyebrow">Giới thiệu</p>
        <h1>Về <span className="gradient-text">ANIGLOBAL.</span></h1>
        <p className="lede">
          ANIGLOBAL xây dựng hệ sinh thái sản phẩm số với một danh tính chung, một lớp quản trị trung tâm
          và dữ liệu vận hành độc lập cho từng sản phẩm.
        </p>
      </div>
      <div className="feature-grid">
        <article className="feature-card">
          <span className="feature-icon"><Icon name="shield-check" size={24} /></span>
          <h3>ANIGLOBAL Account</h3>
          <p>Nguồn xác thực duy nhất cho các nền tảng trong hệ sinh thái, hỗ trợ xác thực hai lớp và quản lý phiên đăng nhập an toàn.</p>
        </article>
        <article className="feature-card">
          <span className="feature-icon"><Icon name="layers" size={24} /></span>
          <h3>Sản phẩm độc lập</h3>
          <p>Mỗi nền tảng có trải nghiệm và dữ liệu riêng, cùng kết nối qua ANIGLOBAL Account và lớp quản trị trung tâm.</p>
        </article>
        <article className="feature-card">
          <span className="feature-icon"><Icon name="user" size={24} /></span>
          <h3>Một danh tính</h3>
          <p>Đăng ký một lần, sử dụng cho toàn bộ hệ sinh thái. Website ANIGLOBAL là nơi quản lý tài khoản và bảo mật của bạn.</p>
        </article>
      </div>
    </main>
  );
}

function TurnstileBox({ action, onToken }: { action: 'login' | 'register'; onToken: (token: string) => void }) {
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
        action,
        theme: 'dark',
        size: 'flexible',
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
  }, [action, onToken]);

  if (!turnstileSiteKey) return <div className="alert error" role="alert"><Icon name="alert" size={16} /><span>Turnstile chưa được cấu hình.</span></div>;
  if (scriptError) return <div className="alert error" role="alert"><Icon name="alert" size={16} /><span>Không tải được Turnstile. Vui lòng tải lại trang.</span></div>;
  return <div className="auth-turnstile" ref={containerRef} />;
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-aside">
          <a className="auth-back" href="/Aniglobal/"><Icon name="arrow-left" size={16} /> Về trang chủ</a>
          <div className="auth-aside-content">
            <p className="eyebrow">ANIGLOBAL ACCOUNT</p>
            <h1>Một tài khoản.<span className="gradient-text">Kết nối mọi thứ.</span></h1>
            <p className="lede">Đăng nhập một lần để tiếp tục với toàn bộ hệ sinh thái sản phẩm ANIGLOBAL.</p>
            <ul className="benefit-list">
              <li>
                <span className="benefit-icon"><Icon name="layers" size={16} /></span>
                <span>Một danh tính cho mọi sản phẩm</span>
              </li>
              <li>
                <span className="benefit-icon"><Icon name="shield-check" size={16} /></span>
                <span>Bảo vệ bằng xác thực hai lớp (2FA)</span>
              </li>
              <li>
                <span className="benefit-icon"><Icon name="key" size={16} /></span>
                <span>Quản lý phiên đăng nhập tập trung</span>
              </li>
            </ul>
          </div>
          <p className="auth-aside-foot"><Icon name="lock" size={14} /> Bảo mật bởi ANIGLOBAL Account</p>
        </aside>
        <section className="auth-card">
          <div className="auth-card-inner">{children}</div>
        </section>
      </div>
    </main>
  );
}

function Login() {
  const { setSession } = useAuth();
  const nextPath = useMemo(() => safeNextPath(new URLSearchParams(window.location.search).get('next')), []);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpRequired, setTotpRequired] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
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
          ...(totpRequired ? { totp_code: totpCode.trim() } : {}),
          'cf-turnstile-response': turnstileToken,
          turnstile: turnstileToken
        })
      });
      const data = await readJson(response);
      if (data.mfa_required) {
        setTotpRequired(true);
        setTotpCode('');
        setNotice(String(data.error || 'Nhập mã xác thực 6 chữ số từ ứng dụng Authenticator để tiếp tục.'));
        setTurnstileToken('');
        setTurnstileKey((value) => value + 1);
        return;
      }
      if (!response.ok) throw new Error(String(data.error || `Đăng nhập thất bại (${response.status})`));
      if (!data.token || !data.user) throw new Error('Phản hồi đăng nhập không hợp lệ.');
      setPassword('');
      setTotpCode('');
      setTotpRequired(false);
      setSession(String(data.token), data.user as AccountUser);
      if (nextPath) window.location.replace(nextPath);
    } catch (err) {
      setError(errorMessage(err, 'Không thể kết nối máy chủ. Vui lòng thử lại.'));
      if (totpRequired) setTotpCode('');
      setTurnstileToken('');
      setTurnstileKey((value) => value + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card-head">
        <span className="auth-step-tag"><Icon name="lock" size={13} /> Đăng nhập an toàn</span>
        <h2>Chào mừng trở lại</h2>
        <p>Đăng nhập bằng ANIGLOBAL Account để tiếp tục.</p>
      </div>
      <form className="auth-form" onSubmit={handleLogin}>
        <div className="auth-field">
          <label htmlFor="login-id">Email hoặc tên đăng nhập</label>
          <div className="input-wrap">
            <span className="input-icon"><Icon name="user" size={18} /></span>
            <input
              id="login-id"
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="login-password">Mật khẩu</label>
          <div className="input-wrap">
            <span className="input-icon"><Icon name="lock" size={18} /></span>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Nhập mật khẩu của bạn"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} />
            </button>
          </div>
        </div>
        {totpRequired && (
          <div className="auth-field">
            <label htmlFor="login-totp">Mã xác thực 6 chữ số</label>
            <div className="input-wrap">
              <span className="input-icon"><Icon name="shield-check" size={18} /></span>
              <input
                id="login-totp"
                value={totpCode}
                onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
              />
            </div>
            <p className="field-hint">Mở ứng dụng Authenticator (Google Authenticator, Microsoft Authenticator, 1Password...) để lấy mã.</p>
          </div>
        )}
        <div className="turnstile-slot">
          <TurnstileBox key={turnstileKey} action="login" onToken={setTurnstileToken} />
        </div>
        {notice && !error && (
          <div className="alert info" role="status">
            <Icon name="shield-check" size={16} />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
        )}
        <button className="button block" type="submit" disabled={busy}>
          {busy
            ? <><span className="spinner" /> {totpRequired ? 'Đang xác minh...' : 'Đang đăng nhập...'}</>
            : <>{totpRequired ? 'Xác minh & đăng nhập' : 'Đăng nhập'} <Icon name="arrow-right" /></>}
        </button>
      </form>
      <p className="auth-switch">Chưa có tài khoản? <a href="/Aniglobal/register">Đăng ký ngay <Icon name="arrow-right" size={14} /></a></p>
      <p className="auth-footnote"><Icon name="lock" size={15} /> Phiên đăng nhập được lưu trên trình duyệt này. Mật khẩu không bao giờ được lưu.</p>
    </AuthShell>
  );
}

function Register() {
  const { setSession } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    if (trimmedUsername.length < 2 || trimmedUsername.length > 50) {
      setError('Tên đăng nhập phải từ 2 đến 50 ký tự.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Email không hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirm) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }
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
      const response = await fetch(`${authUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          username: trimmedUsername,
          password,
          'cf-turnstile-response': turnstileToken,
          turnstile: turnstileToken
        })
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || `Tạo tài khoản thất bại (${response.status})`));
      if (!data.token || !data.user) throw new Error('Phản hồi đăng ký không hợp lệ.');
      setPassword('');
      setConfirm('');
      setSession(String(data.token), data.user as AccountUser);
    } catch (err) {
      setError(errorMessage(err, 'Không thể kết nối máy chủ. Vui lòng thử lại.'));
      setTurnstileToken('');
      setTurnstileKey((value) => value + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card-head">
        <span className="auth-step-tag"><Icon name="user" size={13} /> Tạo tài khoản mới</span>
        <h2>Bắt đầu với ANIGLOBAL</h2>
        <p>Một tài khoản dùng chung cho mọi sản phẩm trong hệ sinh thái.</p>
      </div>
      <form className="auth-form" onSubmit={handleRegister}>
        <div className="auth-field">
          <label htmlFor="register-username">Tên đăng nhập</label>
          <div className="input-wrap">
            <span className="input-icon"><Icon name="user" size={18} /></span>
            <input
              id="register-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Từ 2 đến 50 ký tự"
              autoComplete="username"
              autoCapitalize="none"
              maxLength={50}
              required
            />
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="register-email">Email</label>
          <div className="input-wrap">
            <span className="input-icon"><Icon name="mail" size={18} /></span>
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>
        </div>
        <div className="field-row">
          <div className="auth-field">
            <label htmlFor="register-password">Mật khẩu</label>
            <div className="input-wrap">
              <span className="input-icon"><Icon name="lock" size={18} /></span>
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} />
              </button>
            </div>
          </div>
          <div className="auth-field">
            <label htmlFor="register-confirm">Nhập lại mật khẩu</label>
            <div className="input-wrap">
              <span className="input-icon"><Icon name="lock" size={18} /></span>
              <input
                id="register-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Nhập lại mật khẩu"
                autoComplete="new-password"
                required
              />
            </div>
          </div>
        </div>
        <p className="field-hint">Bạn có thể bật xác thực hai lớp (2FA) ngay sau khi tạo tài khoản.</p>
        <div className="turnstile-slot">
          <TurnstileBox key={turnstileKey} action="register" onToken={setTurnstileToken} />
        </div>
        {error && (
          <div className="alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
        )}
        <button className="button block" type="submit" disabled={busy}>
          {busy ? <><span className="spinner" /> Đang tạo tài khoản...</> : <>Tạo tài khoản <Icon name="arrow-right" /></>}
        </button>
      </form>
      <p className="auth-switch">Đã có tài khoản? <a href="/Aniglobal/login">Đăng nhập <Icon name="arrow-right" size={14} /></a></p>
      <p className="auth-footnote"><Icon name="lock" size={15} /> Thông tin đăng ký được gửi trực tiếp tới dịch vụ ANIGLOBAL Account.</p>
    </AuthShell>
  );
}

function CopyButton({ value, label = 'Sao chép' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const copy = async () => {
    if (!value || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className={`copy-btn${copied ? ' copied' : ''}`} onClick={copy} aria-label={copied ? 'Đã sao chép' : label}>
      <Icon name={copied ? 'check' : 'copy'} size={14} />
      <span>{copied ? 'Đã chép' : label}</span>
    </button>
  );
}

function TwoFactorWizard({
  token,
  email,
  onClose,
  onVerified
}: {
  token: string;
  email: string;
  onClose: () => void;
  onVerified: () => void;
}) {
  const [step, setStep] = useState<'method' | 'qr' | 'done'>('method');
  const [method, setMethod] = useState<'authenticator'>('authenticator');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [recoverySaved, setRecoverySaved] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [busy, onClose]);

  const startSetup = async () => {
    if (!token) {
      setError('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${authUrl}/api/auth/2fa/setup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || `Không tạo được thiết lập 2FA (${response.status})`));
      const secret = String(data.secret || '');
      const uri = String(data.uri || '');
      if (!secret && !uri) throw new Error('Máy chủ không trả về mã thiết lập.');
      setSetup({ secret, uri, recoveryKey: String(data.recoveryKey || '') });
      setCode('');
      setRecoverySaved(false);
      setStep('qr');
    } catch (err) {
      setError(errorMessage(err, 'Không thể kết nối máy chủ. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  const verifySetup = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    const trimmed = code.trim();
    if (trimmed.length !== 6) {
      setError('Mã xác thực phải gồm 6 chữ số.');
      return;
    }
    if (!recoverySaved) {
      setError('Hãy xác nhận bạn đã lưu khóa khôi phục.');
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
      onVerified();
      setStep('done');
    } catch (err) {
      setError(errorMessage(err, 'Không thể kết nối máy chủ. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  const closeIfIdle = () => {
    if (!busy) onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) closeIfIdle(); }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="tfa-title">
        <button type="button" className="modal-close" aria-label="Đóng" onClick={closeIfIdle} disabled={busy}>
          <Icon name="x" size={18} />
        </button>

        {step === 'method' && (
          <>
            <div className="wizard-head">
              <span className="auth-step-tag">Bảo mật · Bước 1 / 3</span>
              <h2 id="tfa-title">Chọn phương thức xác thực</h2>
              <p>Chọn cách bạn muốn tạo mã xác thực hai lớp cho tài khoản ANIGLOBAL.</p>
            </div>
            <div className="method-list" role="radiogroup" aria-label="Phương thức xác thực">
              <button
                type="button"
                role="radio"
                aria-checked={method === 'authenticator'}
                className={`method-option${method === 'authenticator' ? ' selected' : ''}`}
                onClick={() => setMethod('authenticator')}
              >
                <span className="method-option-icon"><Icon name="smartphone" size={22} /></span>
                <span className="method-copy">
                  <strong>Ứng dụng xác thực (Authenticator)</strong>
                  <span className="method-description">
                    Quét mã QR bằng Google Authenticator, Microsoft Authenticator, 1Password, Authy hoặc ứng dụng TOTP tương thích.
                  </span>
                  <span className="method-tags">
                    <span>QR Code</span>
                    <span>TOTP 6 số</span>
                    <span>Hoạt động ngoại tuyến</span>
                  </span>
                </span>
                <span className="method-radio"><Icon name="check" size={13} /></span>
              </button>
            </div>
            <p className="method-note"><Icon name="info" size={14} /> Hiện tại chỉ có phương thức Authenticator. Các phương thức khác sẽ được bổ sung sau.</p>
            {error && (
              <div className="alert error" role="alert">
                <Icon name="alert" size={16} />
                <span>{error}</span>
              </div>
            )}
            <div className="wizard-actions">
              <button type="button" className="button ghost" onClick={closeIfIdle} disabled={busy}>Hủy</button>
              <button type="button" className="button" onClick={startSetup} disabled={busy} autoFocus>
                {busy ? <><span className="spinner" /> Đang tạo mã QR...</> : <>Tiếp tục với Authenticator <Icon name="arrow-right" /></>}
              </button>
            </div>
          </>
        )}

        {step === 'qr' && setup && (
          <>
            <div className="wizard-head">
              <span className="auth-step-tag">Bảo mật · Bước 2 / 3 · Ứng dụng xác thực</span>
              <h2 id="tfa-title">Quét mã QR để kết nối</h2>
              <p>Mở ứng dụng Authenticator trên điện thoại, chọn thêm tài khoản mới và quét mã bên dưới.</p>
            </div>
            <div className="qr-layout">
              <div className="qr-frame">
                {setup.uri ? (
                  <QRCodeSVG
                    value={setup.uri}
                    size={208}
                    bgColor="#ffffff"
                    fgColor="#07110d"
                    level="M"
                    marginSize={1}
                    title="Mã QR thiết lập 2FA ANIGLOBAL"
                  />
                ) : (
                  <div className="qr-fallback"><Icon name="qr" size={48} /><span>Không tạo được mã QR</span></div>
                )}
                <div className="qr-brand"><span className="qr-brand-dot" /> ANIGLOBAL Account</div>
              </div>
              <ol className="qr-steps">
                <li>
                  <span className="step-num">1</span>
                  <div><strong>Mở ứng dụng Authenticator</strong><span>Google Authenticator, Microsoft Authenticator, 1Password hoặc Authy.</span></div>
                </li>
                <li>
                  <span className="step-num">2</span>
                  <div><strong>Quét mã QR</strong><span>Hướng camera vào mã bên cạnh để thêm tài khoản ANIGLOBAL.</span></div>
                </li>
                <li>
                  <span className="step-num">3</span>
                  <div><strong>Nhập mã 6 số</strong><span>Dùng mã hiển thị trong ứng dụng để xác nhận bên dưới.</span></div>
                </li>
              </ol>
            </div>
            <details className="secret-details" open={!setup.uri}>
              <summary>
                <span><Icon name="key" size={14} /> Không quét được? Nhập mã thủ công</span>
                <span className="summary-arrow"><Icon name="chevron-down" size={15} /></span>
              </summary>
              <div className="secret-details-body">
                <div className="secret-code-row">
                  <code className="secret-code">{setup.secret || 'Không có'}</code>
                  <CopyButton value={setup.secret} />
                </div>
                <p className="field-hint">Chọn loại "Dựa trên thời gian", tài khoản {email} và nhập khóa bí mật ở trên.</p>
              </div>
            </details>
            <div className="recovery-box">
              <div className="recovery-title"><Icon name="key" size={15} /> Khóa khôi phục</div>
              <p>Đây là cách duy nhất để khôi phục tài khoản nếu bạn mất thiết bị. Khóa chỉ hiển thị một lần.</p>
              {setup.recoveryKey ? (
                <div className="secret-code-row">
                  <code className="secret-code">{setup.recoveryKey}</code>
                  <CopyButton value={setup.recoveryKey} />
                </div>
              ) : (
                <p>Máy chủ không trả về khóa khôi phục.</p>
              )}
              <label className="confirm-check">
                <input type="checkbox" checked={recoverySaved} onChange={(event) => setRecoverySaved(event.target.checked)} />
                <span className="checkbox-ui">{recoverySaved && <Icon name="check" size={13} />}</span>
                <span>Tôi đã lưu khóa khôi phục ở nơi an toàn.</span>
              </label>
            </div>
            <form className="wizard-form" onSubmit={verifySetup}>
              <div className="code-field">
                <label htmlFor="totp-code">Mã xác thực 6 chữ số</label>
                <input
                  id="totp-code"
                  className="code-input"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength={6}
                />
              </div>
              {error && (
                <div className="alert error" role="alert">
                  <Icon name="alert" size={16} />
                  <span>{error}</span>
                </div>
              )}
              <div className="wizard-actions">
                <button type="button" className="button ghost" onClick={closeIfIdle} disabled={busy}>Hủy</button>
                <button type="submit" className="button" disabled={busy || code.length !== 6 || !recoverySaved}>
                  {busy ? <><span className="spinner" /> Đang xác minh...</> : <>Xác minh và bật 2FA <Icon name="check" /></>}
                </button>
              </div>
            </form>
          </>
        )}

        {step === 'done' && (
          <div className="wizard-done">
            <span className="state-icon success"><Icon name="shield-check" size={30} /></span>
            <span className="auth-step-tag">Hoàn tất · Bước 3 / 3</span>
            <h2 id="tfa-title">2FA đã được bật</h2>
            <p>Tài khoản <strong>{email}</strong> đã được bảo vệ bằng ứng dụng xác thực. Từ lần đăng nhập ANIGLOBAL Admin tiếp theo, bạn sẽ cần nhập mã 6 số.</p>
            {setup?.recoveryKey && (
              <div className="recovery-box">
                <div className="recovery-title"><Icon name="key" size={15} /> Khóa khôi phục</div>
                <p>Hãy lưu khóa này ngay bây giờ. Bạn sẽ không xem lại được sau khi đóng cửa sổ này.</p>
                <div className="secret-code-row">
                  <code className="secret-code">{setup.recoveryKey}</code>
                  <CopyButton value={setup.recoveryKey} />
                </div>
              </div>
            )}
            <div className="wizard-actions">
              <button type="button" className="button" onClick={onClose}>Hoàn tất <Icon name="arrow-right" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AccountPage() {
  const { user, token, updateUser, logout } = useAuth();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) return null;

  const twoFactorOn = Boolean(user.authenticator_enabled || user.two_factor_enabled);
  const staff = isStaffRole(user.role);
  const initial = user.username?.trim().charAt(0).toUpperCase() || 'A';
  const closeWizard = useCallback(() => setWizardOpen(false), []);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    window.location.replace('/Aniglobal/login');
  };

  const handleVerified = () => {
    updateUser({ authenticator_enabled: true, two_factor_enabled: true });
    setNotice('2FA đã được bật thành công. Tài khoản của bạn đã được bảo vệ tốt hơn.');
  };

  return (
    <main className="page account-page">
      <div className="account-top">
        <div>
          <p className="eyebrow">ANIGLOBAL ACCOUNT</p>
          <h1>Xin chào, <span className="gradient-text">{user.username}</span>.</h1>
          <p className="lede">Quản lý danh tính, bảo mật và phiên đăng nhập ANIGLOBAL của bạn tại đây.</p>
        </div>
      </div>

      {notice && (
        <div className="alert success account-alert" role="status">
          <Icon name="shield-check" size={17} />
          <span>{notice}</span>
          <button type="button" className="alert-close" aria-label="Đóng thông báo" onClick={() => setNotice('')}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      <div className="account-grid">
        <section className="account-card profile-card">
          <div className="card-heading">
            <span className="card-icon"><Icon name="user" size={19} /></span>
            <div><p className="card-kicker">Hồ sơ</p><h2>Thông tin tài khoản</h2></div>
          </div>
          <div className="account-identity">
            <span className="big-avatar">{initial}</span>
            <div className="account-identity-name">
              <strong>{user.username}</strong>
              <span>{user.email}</span>
            </div>
            <span className={roleClass(user.role)}>{roleLabel(user.role)}</span>
          </div>
          <dl className="meta-list">
            <div><dt>Vai trò</dt><dd>{roleLabel(user.role)}</dd></div>
            <div><dt>Trạng thái</dt><dd><span className="status-chip"><span className="status-dot" /> Đang hoạt động</span></dd></div>
            <div><dt>Tên đăng nhập</dt><dd>{user.username}</dd></div>
          </dl>
        </section>

        <section className="account-card security-card">
          <div className="card-heading">
            <span className="card-icon"><Icon name="shield-check" size={19} /></span>
            <div><p className="card-kicker">Bảo mật</p><h2>Xác thực hai lớp (2FA)</h2></div>
          </div>
          <div className="security-state">
            <span className={`security-visual${twoFactorOn ? ' on' : ''}`}>
              <Icon name={twoFactorOn ? 'shield-check' : 'smartphone'} size={26} />
            </span>
            <div>
              <strong>{twoFactorOn ? '2FA đã được bật' : '2FA chưa được bật'}</strong>
              <p>
                {twoFactorOn
                  ? 'Tài khoản của bạn được bảo vệ bằng ứng dụng xác thực.'
                  : 'Thêm một lớp bảo vệ bằng ứng dụng xác thực và mã QR.'}
              </p>
            </div>
          </div>
          {twoFactorOn ? (
            <div className="security-note">
              <Icon name="check" size={15} />
              <span>Bạn sẽ cần mã 6 số từ ứng dụng Authenticator khi đăng nhập ANIGLOBAL Admin.</span>
            </div>
          ) : (
            <>
              <p className="card-text">
                {staff
                  ? `Vai trò ${roleLabel(user.role)} cần bật 2FA để đăng nhập ANIGLOBAL Admin. Quá trình thiết lập chỉ mất một phút.`
                  : 'Khi bật 2FA, bạn sẽ chọn phương thức xác thực và quét mã QR để kết nối ứng dụng Authenticator.'}
              </p>
              <div className="security-action">
                <button type="button" className="button" onClick={() => { setNotice(''); setWizardOpen(true); }}>
                  <Icon name="shield-check" size={17} /> Bật 2FA <Icon name="arrow-right" size={16} />
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="account-grid">
        <section className="account-card purpose-card">
          <div className="card-heading">
            <span className="card-icon"><Icon name="globe" size={19} /></span>
            <div><p className="card-kicker">Hệ sinh thái</p><h2>Một tài khoản, mọi nền tảng</h2></div>
          </div>
          <p className="card-text">
            ANIGLOBAL Account là danh tính trung tâm dùng để đăng nhập các nền tảng trong hệ sinh thái. Website này quản lý
            tài khoản và bảo mật; các tính năng nghiệp vụ sẽ nằm ở từng sản phẩm.
          </p>
          <a className="text-link" href="/Aniglobal/products">Khám phá các sản phẩm <Icon name="arrow-right" size={15} /></a>
        </section>

        <section className="account-card session-card">
          <div className="card-heading">
            <span className="card-icon"><Icon name="monitor" size={19} /></span>
            <div><p className="card-kicker">Phiên đăng nhập</p><h2>Thiết bị này</h2></div>
          </div>
          <p className="card-text">
            Phiên đăng nhập được lưu trên trình duyệt này để bạn không phải đăng nhập lại mỗi lần quay lại. Đăng xuất sẽ thu hồi
            phiên hiện tại trên máy chủ ANIGLOBAL Account.
          </p>
          <div className="session-actions">
            {staff && (
              <a className="button ghost" href="/Aniglobal_Admin/">
                <Icon name="shield-check" size={17} /> Mở ANIGLOBAL Admin <Icon name="arrow-up-right" size={15} />
              </a>
            )}
            {staff && !twoFactorOn && (
              <p className="security-hint"><Icon name="info" size={14} /> Bật 2FA trước khi đăng nhập ANIGLOBAL Admin.</p>
            )}
            <button type="button" className="button danger" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? <><span className="spinner" /> Đang đăng xuất...</> : <><Icon name="logout" size={17} /> Đăng xuất</>}
            </button>
          </div>
        </section>
      </div>

      {wizardOpen && token && (
        <TwoFactorWizard token={token} email={user.email} onClose={closeWizard} onVerified={handleVerified} />
      )}
    </main>
  );
}

function AuthContinue() {
  const { token } = useAuth();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const nextPath = useMemo(() => `/Aniglobal/auth/continue${window.location.search}`, []);
  const missingFields = ['client_id', 'redirect_uri', 'code_challenge'].filter((field) => !params.get(field));
  const requestError = missingFields.length > 0
    ? 'Yêu cầu đăng nhập không hợp lệ hoặc thiếu thông tin ủy quyền.'
    : !authUrl
      ? 'Auth URL chưa được cấu hình.'
      : '';
  const [error, setError] = useState(requestError);
  const [redirecting, setRedirecting] = useState(!requestError && !token);
  const startedRef = useRef(false);
  const loginRedirectRef = useRef(false);

  useEffect(() => {
    setError(requestError);
    if (requestError) return;
    if (!token) {
      setRedirecting(true);
      if (loginRedirectRef.current) return;
      loginRedirectRef.current = true;
      window.location.replace(`/Aniglobal/login?next=${encodeURIComponent(nextPath)}`);
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    setRedirecting(false);

    const authorize = async () => {
      try {
        const response = await fetch(`${authUrl}/api/oauth/authorize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            client_id: params.get('client_id') || '',
            redirect_uri: params.get('redirect_uri') || '',
            response_type: params.get('response_type') || 'code',
            scope: params.get('scope') || 'openid profile email',
            state: params.get('state') || '',
            code_challenge: params.get('code_challenge') || '',
            code_challenge_method: params.get('code_challenge_method') || 'S256'
          })
        });
        const data = await readJson(response);
        if (response.status === 401) {
          clearStoredAuth();
          window.location.replace(`/Aniglobal/login?next=${encodeURIComponent(nextPath)}`);
          return;
        }
        if (!response.ok) {
          throw new Error(String(data.error_description || data.error || `Không thể xác thực (${response.status})`));
        }
        const redirect = String(data.redirect || '');
        if (!redirect) throw new Error('Phản hồi ủy quyền không hợp lệ.');
        const target = new URL(redirect);
        if (target.protocol !== 'https:' && target.protocol !== 'http:') {
          throw new Error('Đường dẫn chuyển hướng không hợp lệ.');
        }
        window.location.replace(target.toString());
      } catch (err) {
        setRedirecting(false);
        setError(errorMessage(err, 'Không thể kết nối máy chủ. Vui lòng thử lại.'));
      }
    };

    void authorize();
  }, [nextPath, params, requestError, token]);

  return (
    <AuthShell>
      <div className="auth-card-head">
        <span className="auth-step-tag"><Icon name="shield-check" size={13} /> ANIGLOBAL Account</span>
        <h2>{error ? 'Không thể tiếp tục đăng nhập' : 'Đang hoàn tất đăng nhập'}</h2>
        <p>{error ? 'Yêu cầu đăng nhập chưa thể hoàn tất.' : 'Đang kết nối an toàn với ứng dụng của bạn.'}</p>
      </div>
      {error ? (
        <>
          <div className="alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
          <div className="session-actions">
            <button className="button ghost" type="button" onClick={() => window.location.reload()}>
              <Icon name="arrow-right" size={16} /> Thử lại
            </button>
            <a className="button ghost" href="/Aniglobal/"><Icon name="arrow-left" size={16} /> Về trang chủ</a>
          </div>
        </>
      ) : (
        <div className="alert info" role="status">
          <span className="spinner" />
          <span>{redirecting ? 'Đang chuyển đến trang đăng nhập...' : 'Đang tạo mã ủy quyền...'}</span>
        </div>
      )}
    </AuthShell>
  );
}

function NotFound() {
  return (
    <main className="page">
      <div className="empty-state">
        <span className="state-icon"><Icon name="globe" size={28} /></span>
        <p className="eyebrow">Lỗi 404</p>
        <h1>Không tìm thấy trang</h1>
        <p className="lede">Trang bạn đang tìm không tồn tại hoặc đã được di chuyển.</p>
        <a className="button" href="/Aniglobal/">Về trang chủ <Icon name="arrow-right" size={16} /></a>
      </div>
    </main>
  );
}

function AppRoutes() {
  const { user } = useAuth();
  const path = routePath();
  let content: ReactNode = <NotFound />;

  if (path === '/' || path === '/index.html') content = <Home />;
  else if (path === '/products') content = <Products />;
  else if (path.startsWith('/product/')) content = <ProductDetail slug={decodeURIComponent(path.split('/')[2] || '')} />;
  else if (path === '/about') content = <About />;
  else if (path === '/login') content = user ? <AccountPage /> : <Login />;
  else if (path === '/register') content = user ? <AccountPage /> : <Register />;
  else if (path === '/account') content = user ? <AccountPage /> : <Login />;
  else if (path === '/auth/continue') content = <AuthContinue />;

  return (
    <>
      <Header />
      {content}
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
