import { useEffect, useMemo, useState } from 'react';

declare global {
  interface Window {
    ANIGLOBAL_CONFIG?: {
      adminApiUrl?: string;
      authUrl?: string;
    };
  }
}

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

function Login() {
  return (
    <main className="page narrow">
      <p className="eyebrow">ACCOUNT</p>
      <h1>Dang nhap ANIGLOBAL Account</h1>
      <p className="lede">
        Trang nay khong luu mat khau. Viec xac thuc duoc thuc hien tai dich vu ANIGLOBAL Account.
      </p>
      {authUrl ? (
        <a className="button" href={authUrl}>Mo ANIGLOBAL Account</a>
      ) : (
        <p className="error">Auth URL chua duoc cau hinh.</p>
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
