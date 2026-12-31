/* =====================================================================
   CONFIG.JS — NƠI DUY NHẤT BẠN CẦN SỬA ĐỂ CÁ NHÂN HOÁ MÓN QUÀ
   ---------------------------------------------------------------------
   - Chỉ sửa phần chữ nằm giữa hai dấu nháy "..." hoặc `...`.
   - Muốn xuống dòng trong thư: dùng dấu nháy ngược `...` và gõ Enter
     như bình thường (xem finalLetter bên dưới).
   - Lưu file rồi mở lại index.html là thấy thay đổi.
   ===================================================================== */

window.BIRTHDAY_CONFIG = {
  // Tên người được chúc (hiện ở màn 1, màn 4, màn 5)
  recipientName: "Diệu Anh",

  // Tên người chúc (hiện ở chữ ký màn 6)
  senderName: "Văn Đức",

  // Số cây nến trên bánh (nên để từ 1 đến 9)
  candleCount: 5,

  // Các câu chúc ngắn, được gõ lần lượt từng câu ở màn 1
  introWishes: [
    "Chúc bạn tuổi mới thật nhiều niềm vui 🎉",
    "Luôn khoẻ mạnh, luôn rạng rỡ như ánh sao 🌟",
    "Mọi ước mơ đều sớm thành hiện thực 💫",
    "Và luôn được yêu thương thật nhiều 💖",
  ],

  // Thông điệp bí mật bên trong hộp quà (màn 5)
  // Lưu ý: chỗ nào bạn bấm Enter thì trên thiệp cũng xuống dòng đúng chỗ đó,
  // nên mỗi đoạn văn hãy viết liền trên MỘT dòng (trình duyệt tự ngắt cho vừa).
  giftMessage: `Món quà nhỏ này là một lời hứa:
năm nay mình sẽ luôn ở bên, cùng bạn đi qua mọi ngày vui và cả những ngày mệt mỏi. 🎁`,

  // Lá thư dài ở màn cuối (màn 6). Để một dòng trống giữa các đoạn.
  finalLetter: `Gửi bạn thân mến,

Cảm ơn bạn vì đã xuất hiện và làm cho thế giới của mình trở nên rực rỡ hơn. Mỗi khoảnh khắc bên bạn đều là một món quà quý giá.

Trong tuổi mới, mong bạn luôn giữ được nụ cười thật tươi, trái tim thật ấm và đủ dũng cảm để theo đuổi mọi điều bạn yêu thích.

Chúc bạn một sinh nhật thật hạnh phúc — hôm nay và mãi mãi về sau!`,
};
