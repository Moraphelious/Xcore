# Xcore
Mạng xã hội mang đến trải nghiệm tốt nhất cho game thủ.

## Kiến trúc Dự án (ReactJS + Node/Express + PostgreSQL/PostGIS)

Dự án **Xcore** được thiết kế cho giai đoạn thí điểm tại Việt Nam (**Hà Nội · TP.HCM · Đà Nẵng**), hỗ trợ song song cả **Game PC** (VALORANT, LMHT, CS2, PUBG PC) và **Game Mobile / Đa nền tảng** (Liên Quân Mobile, Tốc Chiến, Free Fire, PUBG Mobile, Genshin Impact):

- **Frontend (`src/`)**: ReactJS 19 + TypeScript + Vite + Vanilla CSS Design System + Bản đồ Vector Việt Nam.
- **Backend API (`server/` & `api/index.ts`)**: Node.js + Express + `pg` chạy mượt cả dưới local lẫn **Vercel Serverless Functions**.
- **Cơ sở dữ liệu không gian (`db/init/` + `docker-compose.yml`)**: PostgreSQL 16 + PostGIS 3.4:
  - Chống spam trùng địa điểm trong bán kính `45m` bằng `ST_DWithin`.
  - **Thuật toán duyệt Tích Xanh Cộng Đồng (`Community Verified`)**: Bắt buộc tối thiểu **2 lượt GPS Check-in thực tế tại quán** (`ST_Distance <= 200m`), tối thiểu **3 game thủ đã liên kết tài khoản game**, và tổng điểm trọng số uy tín `TrustScore >= 180`.
  - Tối ưu đặc thù địa chỉ Việt Nam: phân loại `Mặt tiền`, `Ngõ ô tô`, `Ngõ xe máy`, `Hẻm/Kiệt sâu`, chỉ dẫn gửi xe, đơn vị `VNĐ/giờ` & `Combo đêm`, cùng khu **Sofa Wi-Fi 6 cho Game Mobile**.

## Khởi chạy Local

```bash
# 1. Khởi động PostgreSQL 16 + PostGIS (tự động nạp schema & dữ liệu mẫu HN / HCM / ĐN)
npm run db:up

# 2. Cài đặt dependencies & chạy kiểm thử không gian PostGIS
npm install
npm run test:postgis

# 3. Chạy WebApp + API tại http://localhost:5173
npm run dev
```

## Triển khai lên Vercel (Kèm Supabase hoặc Neon PostGIS Miễn Phí)

1. **Tạo Cloud PostgreSQL + PostGIS (Miễn phí):**
   - **Cách A — Neon (Nhanh nhất trên Vercel):** Vào dashboard Vercel → tab **Storage** → **Create Database** → chọn **Neon Serverless Postgres** (tự động gắn biến `DATABASE_URL` vào project Vercel).
   - **Cách B — Supabase (Ping Việt Nam cực thấp):** Tạo project mới tại Supabase (chọn Region **Southeast Asia - Singapore**) → vào *Project Settings → Database* copy chuỗi **Transaction Pooler URI (Port 6543)**.
2. **Nạp Schema PostGIS & Dữ liệu Thí điểm Việt Nam:**
   - Mở **SQL Editor** trên Supabase/Neon, copy toàn bộ nội dung file `db/supabase_neon_full_setup.sql` và bấm **Run** (hoặc chạy từ máy: `DATABASE_URL="postgresql://..." npm run db:init-cloud`).
3. **Deploy trên Vercel:**
   - Vào **Vercel → Add New → Project** → Import repo `Moraphelious/Xcore`.
   - Vercel tự động nhận cấu hình từ `vercel.json` (`Framework: Vite`, `Output: dist`, Serverless API tại `api/index.ts`).
   - Thêm biến môi trường `DATABASE_URL` (nếu dùng Supabase) rồi bấm **Deploy**!
