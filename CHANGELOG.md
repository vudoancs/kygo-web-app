# Changelog

Mọi thay đổi đáng kể của `kygo-web-app` được ghi ở đây.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning: [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Chi tiết đơn hàng hiển thị khoản giảm giá trước tổng thanh toán để dễ đối chiếu số tiền cuối cùng.

### Added

- Số điện thoại dùng khi đặt hàng thành công được lưu vào hồ sơ tài khoản để tự điền ở lần thanh toán sau; khách có thể sửa số đã điền trước khi đặt hàng.

### Fixed

- Quay lại từ chi tiết sản phẩm sẽ mở đúng trang danh sách đã xem.

- **Đăng nhập bằng tài khoản nội bộ:** backend giờ từ chối tài khoản web-admin (nhân viên) ở website bằng 403; màn đăng nhập báo rõ "Tài khoản nội bộ không dùng để đăng nhập website…" thay vì lỗi chung. Đăng nhập Google hiện thông báo từ backend. Web-app không cần gửi header `X-Kygo-Client` (thiếu header = `web`).

### Changed

- Thẻ sản phẩm hiển thị giá thuê tại web bằng 88% giá thuê hiện tại trên cả máy tính và điện thoại.

- Bộ lọc Màu sắc và Loại váy hiển thị tên lựa chọn bằng tiếng Anh và tiếng Hàn trên trang danh sách sản phẩm.

- **Commit `package-lock.json`:** CI và Docker build cài đúng phiên bản dependency như máy dev (trước đây thiếu lockfile nên CI cài plugin ESLint mới hơn và lệch mốc lint). Thêm / nâng dependency thì commit lockfile cùng thay đổi.
- **CI lint (`.github/workflows/ci.yml`):** mỗi PR / push chạy `npm run lint:ci`, fail khi số lỗi hoặc cảnh báo ESLint vượt mốc trong `.eslint-baseline.json` — code cũ giữ nguyên, nhưng không thêm vi phạm mới. Dọn bớt thì chạy `node scripts/lint-baseline.mjs --update` để hạ mốc.
- **Lint:** cảnh báo `no-console` (trừ `warn`/`error`); để mức cảnh báo vì `ProductCard` còn một `console.log` giữ chỗ cho nút thêm giỏ hàng.
- Không còn hiện data mẫu khi gọi API thất bại (hoặc chưa cấu hình `NEXT_PUBLIC_API_URL`): `/products` (danh sách, filter brand/tag), `/product/[id]` (chi tiết, lịch thuê, SP tương tự), Home (Hàng mới / Nổi bật), `/events`, `/style-tips` hiện `QueryErrorCard` ("Không tải được dữ liệu" + nút "Tải lại" gọi `refetch`). Bỏ banner "đang hiển thị dữ liệu mẫu". `/product/[id]` lỗi 404 → "Không tìm thấy sản phẩm", lỗi khác → card lỗi. Menu header và chip danh mục tĩnh giữ nguyên.
- `/post/[slug]`: lỗi tải (mạng / 5xx) hiện "Không tải được bài viết" thay vì "Không tìm thấy bài viết" (chỉ 404).
- `/events/[slug]` và `/style-tips/[id]` chuyển hướng vĩnh viễn (308) sang `/post/[slug]` (bài viết CMS).

### Removed

- Data mẫu `src/data/events.ts`, `src/data/styleTips.ts`, mảng `products` trong `src/data/products.ts` (giữ interface `Product` và lookup dịp / phong cách); màn `EventDetail`, `StyleTipDetail`.

- Giá thuê trên thẻ sản phẩm (desktop / mobile) và trang chi tiết: nhãn "Giá thuê" (bỏ "/ 1 lần"; EN "Rent Price", KO "대여 가격"). Khi có khuyến mãi, giá thuê ban đầu đậm, màu đen (gạch ngang) cạnh nhãn; dòng dưới "Chỉ còn: <giá KM> −x%". `ProductPriceLine` thêm prop `promoLabel`.

### Added

- Trang `/account/profile` (**Thông tin tài khoản**; link trong menu mobile, "Đơn hàng của tôi" và nút quay lại của trang Đổi mật khẩu): ảnh đại diện (xem trước trước khi lưu, đổi / gỡ; JPEG/PNG/WebP, giới hạn theo `avatarPolicy` backend; tài khoản Google: ảnh tải lên thay ảnh Google, gỡ → dùng lại ảnh Google), họ tên (bắt buộc), email chỉ đọc kèm giải thích, SĐT (chuẩn hoá như backend), quốc gia / tỉnh-thành / quận-huyện. Mục "Đăng nhập và bảo mật": phương thức đăng nhập; có mật khẩu → link Đổi mật khẩu, chỉ Google → hướng dẫn Google. "Lưu thay đổi" / "Hủy" (tắt khi không đổi hoặc đang lưu), lỗi cạnh field (client + `fieldErrors` backend), giữ giá trị khi lỗi, cảnh báo `beforeunload` khi có thay đổi chưa lưu, thông báo "Cập nhật thông tin tài khoản thành công.". Sau khi lưu cập nhật app-state → avatar ở header + tên/ảnh trong menu mobile. API: `GET/PATCH /auth/me`, `POST/DELETE /auth/me/avatar`.
- HTTP client giữ `fieldErrors` trong `HttpError.body`.
- Hiển thị ưu đãi đặt web 12% trên thẻ sản phẩm, giỏ hàng và thanh toán. Giá thuê 1 ngày không cộng thêm ưu đãi này.
- Trang `/account/change-password` (**Đổi mật khẩu**; link từ "Đơn hàng của tôi" và menu mobile khi đã đăng nhập): mật khẩu hiện tại / mới / xác nhận, hiện/ẩn, `autocomplete` `current-password` / `new-password`, chính sách 8–12 ký tự không khoảng trắng và khác mật khẩu hiện tại, chặn gửi trùng khi đang xử lý, cảnh báo đăng xuất khỏi mọi thiết bị. Lỗi theo `code` backend (sai mật khẩu hiện tại, mật khẩu không hợp lệ, quá nhiều lần thử). Tài khoản chỉ Google (`hasPassword=false`) → hướng dẫn đăng nhập Google thay cho form. Thành công → xoá token, app-state, cache react-query và form, chuyển `/login?passwordChanged=1` ("Đổi mật khẩu thành công. Vui lòng đăng nhập lại."). API: `POST /auth/change-password`, `GET /auth/password-status`.


### Added

- Form đăng nhập email / mật khẩu trên `/login` gọi `POST /auth/login` thật (trước đây chỉ là giao diện): validate email + mật khẩu, trạng thái đang đăng nhập, lưu token như đăng nhập Google (`persistAuthSession`), cập nhật app-state và chuyển về `?redirect=`. Lỗi hiển thị chung "Email hoặc mật khẩu không đúng." (không phân biệt tài khoản tồn tại).
- Quên / đặt lại mật khẩu: link **Quên mật khẩu?** trên `/login` → `/forgot-password` (xác nhận chung chung, đếm ngược gửi lại 60s, hướng dẫn cho tài khoản đăng ký bằng Google) và `/reset-password` (token từ `#token=`, xoá khỏi URL ngay sau khi đọc, không lưu localStorage; hiện/ẩn mật khẩu; chính sách 8–12 ký tự không khoảng trắng; trạng thái liên kết không hợp lệ / hết hạn). Thành công → `/login?reset=success`. Header `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `noindex`. API: `POST /auth/forgot-password`, `POST /auth/reset-password`.

### Changed

- Giá thuê giảm + giá gốc gạch ngang chỉ hiển thị khi giảm giá đang hiệu lực (server tính theo lịch); trước/sau lịch hiển thị giá gốc — card, chi tiết, listing, khuyến mãi.
- Giỏ hàng / thanh toán làm mới giá dòng thuê theo API khi mở trang và báo khi giá thay đổi; lỗi `order.price_stale` khi đặt → tải lại giá và nhắc khách kiểm tra lại.

### Added

- Giá thuê hiệu lực từ API `pricing` (strike, %, hết KM); badge SALE trên card; cart/checkout hiện giá gốc khi có KM.
- Home «Đang khuyến mãi» gọi `homepageOnly=true`.

### Added

- Header: mục **Đang khuyến mãi** (sau Trẻ em/Kids, trước Bí quyết mặc đẹp) → `/products?onPromotion=1`.
- Home: mục **Đang khuyến mãi** (giữa Hàng mới về và Xu hướng); “Xem tất cả” → `/products?onPromotion=1` gọi `GET /web/products/on-promotion`.

### Changed

- Chi tiết sản phẩm (thuê): chỉ hiện giờ nhận/trả sau khi chọn ngày; mặc định nhận sau **08:00**, trả trước **21:30** (giỏ hàng và checkout gửi cùng giờ).
- Danh sách sản phẩm (mock/offline): sort và lọc khoảng giá theo giá thuê/mua hiển thị (giá KM nếu có).
- Home: ẩn section **Đang khuyến mãi** khi không có sản phẩm (không hiện empty state).
- Home **Đang khuyến mãi**: không fallback mock data khi thiếu API / lỗi — chỉ hiện SP từ `GET /web/products/on-promotion`.

### Changed

- Filter **Loại váy**: nguồn options từ `GET /web/products/tags` (master API), bỏ hardcode làm nguồn chính; vẫn nhóm UI (dress type / neck-shoulder / silhouette).
