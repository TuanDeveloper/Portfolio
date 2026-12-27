/**
 * Tạo khóa chủ nhà mới: gửi thẳng lên Cloudflare và để một lối tắt ngoài màn hình.
 * Mở lối tắt là vào nhà với quyền xóa khách. Chạy lại thì khóa cũ hết hiệu lực.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const key = randomBytes(24).toString('hex');
const put = spawnSync('npx wrangler secret put CHU_NHA', {
  input: key,
  shell: true,
  stdio: ['pipe', 'inherit', 'inherit'],
});
if (put.status) process.exit(put.status);
const file = join(homedir(), 'Desktop', 'Quản lý khách.url');
writeFileSync(file, `[InternetShortcut]\r\nURL=https://tuanmentor.com/nha#chu-nha=${key}\r\n`);
console.log('Đã tạo lối tắt:', file);
