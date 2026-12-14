# ANIGLOBAL Website

Website gioi thieu he sinh thai ANIGLOBAL, doc danh sach san pham cong khai tu ANIGLOBAL Admin API.

## Stack

- React + TypeScript + Vite
- Deploy GitHub Pages tai `https://aniglobal.github.io/Aniglobal/`
- API config tai `public/api-config.js`

## Commands

```bash
npm install
npm run dev
npm run build
```

## Deploy

Push lên `main` để GitHub Actions build và deploy GitHub Pages. Workflow nằm tại
`.github/workflows/pages.yml`; site public tại `https://aniglobal.github.io/Aniglobal/`.

## Routes

- `/Aniglobal/` - trang chu
- `/Aniglobal/products` - danh sach san pham
- `/Aniglobal/product/:slug` - chi tiet san pham
- `/Aniglobal/about` - gioi thieu
- `/Aniglobal/login` - loi vao ANIGLOBAL Account
- `/Aniglobal/auth/continue` - diem tiep nhan OAuth callback
