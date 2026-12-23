# Portfolio Tuấn Trần

Astro + Tailwind CSS + three.js, trang tĩnh, tiếng Việt (`/`) và tiếng Anh (`/en`).

```powershell
npm install
npm run dev      # http://localhost:4330
npm run verify   # kiểm tra kiểu, lint, build ra dist/
```

| Muốn sửa                               | File                              |
| -------------------------------------- | --------------------------------- |
| Liên hệ, mô tả trang                   | `src/config/site.ts`              |
| Nội dung dự án                         | `src/data/projects.ts`            |
| Tiêu đề, giới thiệu, con số            | `src/components/Hero.astro`       |
| Kinh nghiệm                            | `src/components/Experience.astro` |
| Dịch vụ                                | `src/components/About.astro`      |
| Công nghệ                              | `src/components/Tech.astro`       |
| Hình minh họa vẽ lại cho dự án công ty | `src/data/mocks.ts`               |
| Cảnh 3D đầu trang                      | `src/scripts/hero-scene.ts`       |
| Thẻ công nghệ trong vòng 3D            | `src/data/tech-cards.ts`          |
| Mã màu                                 | `src/styles/global.css`           |

Kênh liên hệ để trống không hiện trên bản build. Khi đưa lên mạng, đặt biến `SITE_URL` là địa chỉ thật trước khi build.
