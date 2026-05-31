# 🎮 SKIN.LAND - CS:GO Skin Marketplace

![Skin.Land Banner](https://img.shields.io/badge/Skin.Land-Premium_Marketplace-140b20?style=for-the-badge&logo=counter-strike&logoColor=cyan)

**Đồ án Kết thúc học phần (KTHP) - Môn Phát triển Ứng dụng Web**

Skin.Land là nền tảng giao dịch, mua bán vật phẩm (skins) CS:GO mô phỏng các sàn giao dịch lớn trên thế giới. Ứng dụng cung cấp trải nghiệm giao dịch thời gian thực (Real-time), hệ thống thanh toán nạp/rút tiền, xác thực danh tính (KYC) và đăng nhập an toàn thông qua cổng Steam (Steam OpenID).

---

## 🌍 Trải nghiệm thực tế (Live Demo)
Web đã được nhóm triển khai lên Internet (Vercel & Railway), thầy cô có thể truy cập trực tiếp tại đường dẫn sau để trải nghiệm:
👉 **[Truy cập Skin.Land tại đây](https://ten-mien-cua-anh.vercel.app)**

---

## 👥 Nhóm Thực Hiện: Nhóm 4
1. **Lâm (Trưởng nhóm)** - *Thiết kế kiến trúc hệ thống, Backend Core, Đăng nhập Steam (Passport.js), Quản lý State (React Context).*
2. **Đức** - *Xây dựng UI/UX Frontend, Trang chủ, Chợ (Market), Giỏ hàng, Mã Giftcode.*
3. **Mạnh** - *Thiết kế cơ sở dữ liệu, API Giao dịch (Mua/Bán), Hệ thống Nạp/Rút tiền (Deposit/Withdraw), KYC.*
4. **Dũng** - *Kiểm thử (QA), Trang Đánh giá (Trustpilot style), Hệ thống Admin quản trị, Deploy dự án.*

---

## 🛠️ Công Nghệ Sử Dụng (Tech Stack)

### 💻 Giao diện (Frontend)
- **Framework:** React.js (khởi tạo với Vite).
- **Styling:** TailwindCSS, Lucide React (Icons).
- **Ngôn ngữ:** TypeScript.
- **Tính năng phụ:** Framer Motion (hiệu ứng), React Hot Toast (thông báo popup).

### ⚙️ Máy chủ (Backend)
- **Môi trường:** Node.js, Express.js.
- **Cơ sở dữ liệu:** MySQL (sử dụng thư viện `mysql2` với async/await).
- **Bảo mật & Xác thực:** Passport.js (Steam Strategy), JWT, Express Rate Limit.
- **Giao tiếp Real-time:** Socket.IO.

---

## 🚀 Hướng Dẫn Cài Đặt (Setup Instructions)

Yêu cầu môi trường: Đã cài đặt **Node.js** (phiên bản 18+), **MySQL Server**.

### Bước 1: Khởi tạo Cơ sở dữ liệu (Database)
1. Mở phần mềm quản lý MySQL (ví dụ: phpMyAdmin, MySQL Workbench, DBeaver hoặc Laragon).
2. Tạo một database mới tên là: `skinland`.
3. Import file `skinland_db.sql` (đính kèm ở thư mục ngoài cùng của dự án) vào database vừa tạo.

### Bước 2: Cài đặt & Chạy Backend
1. Mở terminal, đi vào thư mục `backend`:
   ```bash
   cd backend
   ```
2. Cài đặt các thư viện cần thiết:
   ```bash
   npm install
   ```
3. Tạo một file tên là `.env` (dựa trên mẫu `.env.example`) và điền thông số Database của bạn:
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_USER=root
   DB_PASS=mật_khẩu_mysql_của_bạn
   DB_NAME=skinland
   STEAM_API_KEY=key_steam_của_bạn (nếu có)
   ```
4. Khởi động server:
   ```bash
   npm run dev
   ```
   *Server sẽ chạy tại: http://localhost:5000*

### Bước 3: Cài đặt & Chạy Frontend
1. Mở một terminal mới, đi vào thư mục `client`:
   ```bash
   cd client
   ```
2. Cài đặt thư viện:
   ```bash
   npm install
   ```
3. Khởi động giao diện web:
   ```bash
   npm run dev
   ```
   *Web sẽ hiển thị tại: http://localhost:5173*

---

## 🌟 Các Tính Năng Nổi Bật (Key Features)
- **Đăng nhập Steam:** Xác thực người dùng an toàn 100% không cần lưu mật khẩu qua cổng API chính thức của Steam.
- **Hệ thống Nạp/Rút Tiền:** Hỗ trợ mô phỏng nạp qua Thẻ Tín dụng, Ví điện tử, Crypto và duyệt tự động.
- **Mua bán Real-time:** Cập nhật số dư và giỏ hàng ngay lập tức khi thực hiện giao dịch nhờ Context API.
- **Trang Quản trị (Admin Dashboard):** Thống kê dữ liệu, duyệt yêu cầu rút tiền và duyệt xác minh danh tính (KYC) của người dùng.

> 📝 *Dự án được xây dựng với mục đích học tập và mô phỏng hệ thống thương mại điện tử đặc thù (Gaming Marketplace).*
