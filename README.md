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

## Sổ khách và phòng game

Thư mục `khach/` là một Cloudflare Worker riêng, giữ tên khách và báo ngay cho mọi người đang xem. Khách trong phòng cũng thấy nhân vật của nhau qua dịch vụ này; vị trí không được lưu.

Worker này cũng chạy phòng game bắn súng ở trang `/game`: ba bản đồ ở `khach/src/san.js` (mỗi trận đổi một cái, hình dựng ở `src/scripts/game/arena.ts`), thông số súng, dao, bom, hộp máu cũng ở đó, luật chơi ở `khach/src/tran.js`, phần hình và điều khiển ở `src/scripts/game/`. Điểm chỉ giữ trong trận.

Sửa `khach/` thì chạy `npm run deploy` trước khi đẩy trang lên.

```powershell
cd khach
npm install
npm run dev      # chạy ở máy, trang dev tự nối vào
npm test         # chạy khi npm run dev đang mở
npm run deploy   # đưa lên mạng
npm run khoa     # tạo khóa chủ nhà mới, để lối tắt "Quản lý khách" ngoài màn hình
```

Mở lối tắt đó để xóa lời chúc, chữ ký hoặc khách ngay trong khung "Khách ghé nhà". Ai có đường dẫn này đều xóa được, nên không gửi cho người khác. Lộ thì chạy lại `npm run khoa`. Khi thử ở máy, đặt `CHU_NHA` trong `khach/.dev.vars`.
