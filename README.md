# 🎂 Birthday Interactive Experience

Thiệp sinh nhật tương tác gồm 6 màn: Lời chúc → Thắp nến → Thổi nến → Pháo hoa → Mở quà → Thiệp kết.
Viết bằng HTML/CSS/JS thuần, không cần cài đặt gì.

## Cá nhân hoá

Chỉ cần sửa **`config.js`**:

| Trường          | Ý nghĩa                                  |
| --------------- | ---------------------------------------- |
| `recipientName` | Tên người được chúc                      |
| `senderName`    | Tên người chúc (ký ở thiệp cuối)         |
| `candleCount`   | Số nến trên bánh (1–9)                   |
| `introWishes`   | Các câu chúc gõ chữ ở màn 1              |
| `giftMessage`   | Lời nhắn trong hộp quà                   |
| `finalLetter`   | Lá thư dài ở màn cuối                    |

## Chạy thử

Nhấp đúp `index.html` để mở bằng trình duyệt.

## Đưa lên GitHub Pages

1. Tạo repository mới trên GitHub, tải 4 file `index.html`, `style.css`, `config.js`, `script.js` lên.
2. Vào **Settings → Pages**, chọn nhánh `main`, thư mục `/ (root)`, bấm **Save**.
3. Sau khoảng 1 phút, trang có địa chỉ dạng `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## Tuỳ chỉnh thêm

- Màu sắc: biến trong `:root` đầu file `style.css`.
- Tốc độ nhạc: hằng `BEAT` trong `script.js` (mục 3).
- Lực rơi pháo hoa: hằng `GRAVITY` trong `script.js` (mục 8).
