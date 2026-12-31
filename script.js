/* =====================================================================
   SCRIPT.JS — Logic điều khiển Birthday Interactive Experience
   Mục lục:
     0. Cấu hình, tiện ích chung
     1. Điều hướng giữa 6 màn
     2. Bầu trời sao + sao băng (Canvas nền)
     3. Âm thanh: nhạc Happy Birthday + hiệu ứng (Web Audio API)
     4. Pháo giấy (confetti)
     5. MÀN 1 - Mở đầu, hiệu ứng gõ chữ
     6. MÀN 2 - Bánh kem & thắp nến
     7. MÀN 3 - Ước nguyện & thổi nến
     8. MÀN 4 - Pháo hoa (Canvas)
     9. MÀN 5 - Hộp quà
    10. MÀN 6 - Thiệp kết
    11. Khởi động
   ===================================================================== */

/* ---------- 0. Cấu hình, tiện ích chung ---------- */

// Lấy dữ liệu từ config.js (nếu thiếu thì dùng giá trị mặc định)
const CONFIG = window.BIRTHDAY_CONFIG || {};
const RECIPIENT = CONFIG.recipientName || "[Tên người nhận]";
const SENDER = CONFIG.senderName || "[Tên người chúc]";
const WISHES = CONFIG.introWishes || [];
const GIFT_MESSAGE = CONFIG.giftMessage || "";
const FINAL_LETTER = CONFIG.finalLetter || "";

// Giới hạn số nến trong khoảng 1..9 cho bánh không bị chật
const CANDLE_COUNT = Math.min(9, Math.max(1, Number(CONFIG.candleCount) || 5));

// Lấy một phần tử theo id cho gọn
function $(id) {
  return document.getElementById(id);
}

// Chờ một khoảng thời gian (ms). Dùng với await: await sleep(500)
function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

// Số ngẫu nhiên trong khoảng [min, max)
function random(min, max) {
  return Math.random() * (max - min) + min;
}

// Chọn ngẫu nhiên một phần tử trong mảng
function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Mỗi lần "Xem lại từ đầu", runId tăng lên.
// Các hiệu ứng đang chạy dở (gõ chữ, hẹn giờ) so sánh runId để tự dừng.
let runId = 0;

// Tỉ lệ điểm ảnh của màn hình (màn Retina = 2). Giới hạn 2 cho nhẹ máy.
function getDpr() {
  return Math.min(window.devicePixelRatio || 1, 2);
}

// Điền tên vào mọi phần tử có data-bind="recipientName" / "senderName"
function bindNames() {
  const values = {
    recipientName: RECIPIENT,
    senderName: SENDER,
  };
  const elements = document.querySelectorAll("[data-bind]");
  elements.forEach(function (el) {
    const key = el.dataset.bind;
    el.textContent = values[key] || "";
  });
}

// Thu nhỏ chữ tên trên bánh nếu tên dài, để không tràn ra ngoài tầng bánh.
// Đơn vị em: tầng dưới rộng 26em, chừa lề còn khoảng 22em cho chữ.
function fitCakeName() {
  const el = $("cake-name");
  const length = Array.from(RECIPIENT).length;
  // Chữ viết tay rộng trung bình khoảng 0.5 lần cỡ chữ mỗi ký tự
  const size = Math.min(3.8, 22 / (length * 0.5));
  el.style.fontSize = size + "em";
  // Giữ chữ nằm giữa chiều cao tầng bánh (khoảng 4.4em tính từ đỉnh)
  el.style.top = 4.4 / size - 0.5 + "em";
}

/* ---------- 1. Điều hướng giữa 6 màn ---------- */

let currentScene = 0;

function goToScene(number) {
  const oldScene = $("scene-" + currentScene);
  const newScene = $("scene-" + number);

  // Màn cũ: trượt lên và mờ dần
  if (oldScene) {
    oldScene.classList.remove("active");
    oldScene.classList.add("leaving");
    setTimeout(function () {
      oldScene.classList.remove("leaving");
    }, 1000);
    onLeaveScene(currentScene);
  }

  // Màn mới: hiện ra
  newScene.classList.add("active");
  newScene.scrollTop = 0;
  currentScene = number;
  updateProgress();
  updateAmbient(number);
  onEnterScene(number);
}

// Việc cần làm khi BƯỚC VÀO từng màn
function onEnterScene(number) {
  if (number === 1) {
    startIntro();
  }
  if (number === 2) {
    setupCakeScene();
  }
  if (number === 3) {
    setupWishScene();
  }
  if (number === 4) {
    startFireworks();
  }
  if (number === 5) {
    resetGift();
  }
  if (number === 6) {
    showFinalCard();
  }
}

// Việc cần làm khi RỜI khỏi từng màn
function onLeaveScene(number) {
  if (number === 4) {
    stopFireworks();
  }
}

// Cập nhật các chấm tiến trình phía trên
function updateProgress() {
  const dots = document.querySelectorAll("#progress span");
  dots.forEach(function (dot, index) {
    const sceneNumber = index + 1;
    dot.classList.toggle("current", sceneNumber === currentScene);
    dot.classList.toggle("done", sceneNumber < currentScene);
  });
}

/* ---------- 2. Bầu trời sao + sao băng ---------- */

const skyCanvas = $("sky");
const skyCtx = skyCanvas.getContext("2d");
let stars = [];
let shootingStars = [];
let nextShootingTime = 0;

// Tạo lại các ngôi sao theo kích thước màn hình
function createStars() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const count = Math.min(380, Math.floor((width * height) / 4200));
  stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: random(0.3, 1.5),
      baseAlpha: random(0.3, 0.9),
      speed: random(0.6, 2.2),
      phase: random(0, Math.PI * 2),
      // Một ít sao có ánh vàng hoặc hồng cho sinh động
      color: pick(["255,255,255", "255,255,255", "255,236,170", "255,200,230"]),
    });
  }
}

// Khởi tạo một ngôi sao băng mới ở nửa trên màn hình
function spawnShootingStar() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  shootingStars.push({
    x: random(width * 0.2, width * 1.1),
    y: random(-20, height * 0.35),
    vx: random(-9, -6),
    vy: random(3, 5),
    life: 1,
  });
}

/* ---- 2b. Kim tuyến lấp lánh bay lên & pháo hoa nhỏ phía xa ---- */

let glitter = [];
let ambientSparks = [];
// Pháo hoa nhỏ chỉ bắn ở một số màn (bật/tắt trong updateAmbient)
let ambientFireworksOn = false;
let nextAmbientBurst = 0;

const GLITTER_COLORS = ["255,215,0", "255,236,170", "255,182,213", "199,184,255"];

// Một hạt kim tuyến mới xuất hiện ở nửa dưới màn hình
function spawnGlitter() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  glitter.push({
    x: random(0, width),
    y: random(height * 0.6, height + 10),
    vx: random(-0.15, 0.15),
    vy: random(-0.7, -0.25),
    size: random(1, 2.6),
    phase: random(0, Math.PI * 2),
    life: 1,
    decay: random(0.002, 0.005),
    color: pick(GLITTER_COLORS),
  });
}

// Vẽ ngôi sao 4 cánh (hình dấu cộng sáng) – dùng cho kim tuyến
function drawSparkle(x, y, size, alpha, color) {
  skyCtx.strokeStyle = "rgba(" + color + "," + alpha + ")";
  skyCtx.lineWidth = 1;
  skyCtx.beginPath();
  skyCtx.moveTo(x - size * 3, y);
  skyCtx.lineTo(x + size * 3, y);
  skyCtx.moveTo(x, y - size * 3);
  skyCtx.lineTo(x, y + size * 3);
  skyCtx.stroke();
  skyCtx.beginPath();
  skyCtx.arc(x, y, size, 0, Math.PI * 2);
  skyCtx.fillStyle = "rgba(" + color + "," + alpha + ")";
  skyCtx.fill();
}

function drawGlitter(seconds) {
  // Giữ khoảng 50 hạt kim tuyến trên màn hình
  if (glitter.length < 50 && Math.random() < 0.3) {
    spawnGlitter();
  }
  for (const g of glitter) {
    g.x += g.vx + Math.sin(seconds * 1.5 + g.phase) * 0.25;
    g.y += g.vy;
    g.life -= g.decay;
    // Nhấp nháy: độ sáng dao động nhanh
    const twinkle = 0.5 + 0.5 * Math.sin(seconds * 6 + g.phase);
    const alpha = Math.max(0, g.life) * (0.3 + 0.7 * twinkle);
    if (twinkle > 0.85) {
      drawSparkle(g.x, g.y, g.size, alpha, g.color);
    } else {
      skyCtx.beginPath();
      skyCtx.arc(g.x, g.y, g.size * 0.8, 0, Math.PI * 2);
      skyCtx.fillStyle = "rgba(" + g.color + "," + alpha + ")";
      skyCtx.fill();
    }
  }
  glitter = glitter.filter(function (g) {
    return g.life > 0 && g.y > -20;
  });
}

// Một chùm pháo hoa nhỏ ở hai bên trời (tránh che chữ ở giữa)
function spawnAmbientBurst() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  let x = random(width * 0.04, width * 0.26);
  if (Math.random() < 0.5) {
    x = random(width * 0.74, width * 0.96);
  }
  const y = random(height * 0.08, height * 0.4);
  const hue = random(0, 360);
  const count = Math.floor(random(40, 65));
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2);
    const speed = Math.pow(Math.random(), 0.5) * 2.6;
    ambientSparks.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      hue: hue + random(-20, 20),
      alpha: 1,
      decay: random(0.012, 0.022),
      size: random(1, 1.8),
    });
  }
}

function drawAmbientFireworks(time) {
  if (ambientFireworksOn && time > nextAmbientBurst) {
    spawnAmbientBurst();
    nextAmbientBurst = time + random(1300, 2800);
  }
  // "lighter": màu chồng lên nhau thì sáng hơn, như ánh sáng thật
  skyCtx.globalCompositeOperation = "lighter";
  for (const s of ambientSparks) {
    s.vx *= 0.97;
    s.vy = s.vy * 0.97 + 0.025;
    s.x += s.vx;
    s.y += s.vy;
    s.alpha -= s.decay;
    // Vẽ thành vệt ngắn theo hướng bay để có cảm giác chuyển động
    skyCtx.beginPath();
    skyCtx.moveTo(s.x - s.vx * 4, s.y - s.vy * 4);
    skyCtx.lineTo(s.x, s.y);
    skyCtx.strokeStyle = "hsla(" + s.hue + ", 100%, 65%, " + Math.max(0, s.alpha) + ")";
    skyCtx.lineWidth = s.size;
    skyCtx.stroke();
  }
  skyCtx.globalCompositeOperation = "source-over";
  ambientSparks = ambientSparks.filter(function (s) {
    return s.alpha > 0;
  });
}

/* ---- 2c. Hàng nến lung linh dưới đáy màn hình ---- */

let candleRowCount = 0;

function createCandleRow() {
  // Số nến theo bề ngang màn hình: điện thoại ~5 cây, máy tính ~16 cây
  const count = Math.min(16, Math.max(5, Math.round(window.innerWidth / 80)));
  if (count === candleRowCount) {
    return;
  }
  candleRowCount = count;
  const row = $("candle-row");
  row.innerHTML = "";
  const colors = ["#ffd1e6", "#fff3d6", "#c7b8ff", "#ffe58a", "#b8f1ff"];
  for (let i = 0; i < count; i++) {
    const candle = document.createElement("div");
    candle.className = "tea-candle";
    candle.style.setProperty("--h", Math.round(random(24, 50)) + "px");
    candle.style.setProperty("--c", pick(colors));
    const flame = document.createElement("div");
    flame.className = "tea-flame";
    // Mỗi ngọn lửa lay động theo nhịp riêng cho tự nhiên
    flame.style.animationDuration = random(0.14, 0.3) + "s";
    flame.style.animationDelay = random(-2, 0) + "s";
    // Khi thổi: tắt lần lượt từ giữa ra hai bên
    const distance = Math.abs(i - (count - 1) / 2);
    flame.style.setProperty("--delay", distance * 0.12 + "s");
    candle.appendChild(flame);
    row.appendChild(candle);
  }
}

// Bật/tắt các hiệu ứng xung quanh theo từng màn
function updateAmbient(number) {
  const row = $("candle-row");
  // Màn 4 đã có pháo hoa lớn nên ẩn hàng nến cho thoáng
  row.classList.toggle("hidden", number === 4);
  // Ở các màn khác màn 3, hàng nến luôn được thắp lại
  if (number !== 3) {
    row.classList.remove("out");
  }
  // Pháo hoa nhỏ phía xa: không bắn ở màn 3 (lúc ước nguyện) và màn 4
  ambientFireworksOn = number !== 3 && number !== 4;
}

function drawSky(time) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const seconds = time / 1000;
  skyCtx.clearRect(0, 0, width, height);
  drawAmbientFireworks(time);
  drawGlitter(seconds);

  // Vẽ từng ngôi sao lấp lánh (độ sáng dao động theo hàm sin)
  for (const star of stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(seconds * star.speed + star.phase);
    const alpha = star.baseAlpha * (0.35 + 0.65 * twinkle);
    skyCtx.beginPath();
    skyCtx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    skyCtx.fillStyle = "rgba(" + star.color + "," + alpha + ")";
    skyCtx.fill();
  }

  // Thỉnh thoảng (3–7 giây) xuất hiện một sao băng
  if (time > nextShootingTime) {
    spawnShootingStar();
    nextShootingTime = time + random(3000, 7000);
  }

  // Vẽ sao băng: một vệt sáng có đuôi mờ dần
  for (const s of shootingStars) {
    const tailX = s.x - s.vx * 12;
    const tailY = s.y - s.vy * 12;
    const gradient = skyCtx.createLinearGradient(s.x, s.y, tailX, tailY);
    gradient.addColorStop(0, "rgba(255,255,255," + s.life + ")");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    skyCtx.strokeStyle = gradient;
    skyCtx.lineWidth = 2;
    skyCtx.beginPath();
    skyCtx.moveTo(s.x, s.y);
    skyCtx.lineTo(tailX, tailY);
    skyCtx.stroke();
    s.x += s.vx;
    s.y += s.vy;
    s.life -= 0.012;
  }
  shootingStars = shootingStars.filter(function (s) {
    return s.life > 0;
  });

  requestAnimationFrame(drawSky);
}

/* ---------- 3. Âm thanh (Web Audio API) ---------- */

let audioCtx = null;
let musicGain = null;
let musicTimer = null;
let musicOn = false;
// true nếu người dùng tự tay tắt nhạc → không tự bật lại nữa
let userMutedMusic = false;

// Tần số (Hz) của các nốt nhạc dùng trong bài
const NOTE = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
};

// Giai điệu Happy Birthday: [nốt, số phách]
const MELODY = [
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2],
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2],
  ["G4", 0.75], ["G4", 0.25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 2],
  ["F5", 0.75], ["F5", 0.25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 3],
];

// Hợp âm đệm: [phách bắt đầu, số phách, các nốt]
const CHORDS = [
  [1, 3, ["C3", "E3", "G3"]],
  [4, 3, ["G3", "B3", "D3"]],
  [7, 3, ["G3", "B3", "D3"]],
  [10, 3, ["C3", "E3", "G3"]],
  [13, 3, ["C3", "E3", "G3"]],
  [16, 3, ["F3", "A3", "C3"]],
  [19, 3, ["C3", "E3", "G3"]],
  [22, 1, ["G3", "B3", "D3"]],
  [23, 3, ["C3", "E3", "G3"]],
];

// Độ dài một phách (giây). Số càng lớn nhạc càng chậm.
const BEAT = 0.55;
const SONG_BEATS = 26;

// Tạo AudioContext (trình duyệt chỉ cho phép sau khi người dùng bấm)
function ensureAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

// Phát một nốt với tiếng mở nhẹ - tắt dần (envelope)
function playTone(destination, freq, startTime, duration, type, volume) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

// Lên lịch phát trọn một lượt bài hát, rồi hẹn giờ phát lại
function scheduleSong() {
  const start = audioCtx.currentTime + 0.15;
  let beat = 0;

  // Giai điệu chính: sóng tam giác + một chút sóng sin quãng 8 cho tiếng trong như chuông
  for (const item of MELODY) {
    const freq = NOTE[item[0]];
    const beats = item[1];
    const time = start + beat * BEAT;
    const length = beats * BEAT * 0.95;
    playTone(musicGain, freq, time, length, "triangle", 0.22);
    playTone(musicGain, freq * 2, time, length * 0.6, "sine", 0.04);
    beat += beats;
  }

  // Hợp âm đệm nhẹ phía dưới
  for (const chord of CHORDS) {
    const time = start + chord[0] * BEAT;
    const length = chord[1] * BEAT;
    for (const name of chord[2]) {
      playTone(musicGain, NOTE[name], time, length, "sine", 0.05);
    }
  }

  // Nghỉ 2 giây rồi phát lại từ đầu
  const loopMs = (SONG_BEATS * BEAT + 2) * 1000;
  musicTimer = setTimeout(scheduleSong, loopMs);
}

function startMusic() {
  ensureAudio();
  if (musicOn) {
    return;
  }
  musicOn = true;
  musicGain = audioCtx.createGain();
  musicGain.gain.value = 0.8;
  musicGain.connect(audioCtx.destination);
  scheduleSong();
  updateMusicButton();
}

function stopMusic() {
  if (!musicOn) {
    return;
  }
  musicOn = false;
  clearTimeout(musicTimer);
  // Giảm âm lượng thật nhanh rồi ngắt, để không bị tiếng "bụp"
  const oldGain = musicGain;
  oldGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
  setTimeout(function () {
    oldGain.disconnect();
  }, 500);
  updateMusicButton();
}

function updateMusicButton() {
  const button = $("music-toggle");
  button.classList.toggle("playing", musicOn);
  button.querySelector(".music-icon").textContent = musicOn ? "🎵" : "🔇";
}

// Tiếng "ting" khi thắp nến (chỉ kêu khi đang bật nhạc)
function playChime() {
  if (!musicOn) {
    return;
  }
  const now = audioCtx.currentTime;
  playTone(audioCtx.destination, random(1200, 1600), now, 0.5, "sine", 0.06);
}

// Tiếng "bùm" của pháo hoa: tiếng ồn trắng đi qua bộ lọc trầm
function playBoom() {
  if (!musicOn) {
    return;
  }
  const now = audioCtx.currentTime;
  const length = audioCtx.sampleRate * 0.8;
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = random(500, 900);
  const gain = audioCtx.createGain();
  gain.gain.value = 0.25;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start(now);
}

/* ---------- 4. Pháo giấy (confetti) ---------- */

const confettiCanvas = $("confetti");
const confettiCtx = confettiCanvas.getContext("2d");
let confettiPieces = [];
let confettiRunning = false;

const CONFETTI_COLORS = [
  "#ffd700", "#ff7eb6", "#ffb6d5", "#8ef3ff", "#c7b8ff", "#7dffb0", "#ffffff",
];

// Bắn count mảnh pháo giấy từ điểm (x, y)
function burstConfetti(x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = random(-Math.PI * 0.95, -Math.PI * 0.05);
    const speed = random(6, 15);
    confettiPieces.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      width: random(6, 11),
      height: random(9, 16),
      rotation: random(0, Math.PI * 2),
      spin: random(-0.25, 0.25),
      wobble: random(0, Math.PI * 2),
      color: pick(CONFETTI_COLORS),
      round: Math.random() < 0.25,
    });
  }
  if (!confettiRunning) {
    confettiRunning = true;
    requestAnimationFrame(drawConfetti);
  }
}

// Mưa pháo giấy rơi từ mép trên màn hình
function rainConfetti(count) {
  const width = window.innerWidth;
  for (let i = 0; i < count; i++) {
    confettiPieces.push({
      x: random(0, width),
      y: random(-200, -10),
      vx: random(-1, 1),
      vy: random(1, 3),
      width: random(6, 10),
      height: random(8, 14),
      rotation: random(0, Math.PI * 2),
      spin: random(-0.15, 0.15),
      wobble: random(0, Math.PI * 2),
      color: pick(CONFETTI_COLORS),
      round: Math.random() < 0.25,
    });
  }
  if (!confettiRunning) {
    confettiRunning = true;
    requestAnimationFrame(drawConfetti);
  }
}

function drawConfetti() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  confettiCtx.clearRect(0, 0, width, height);

  for (const p of confettiPieces) {
    // Vật lý đơn giản: lực cản không khí + trọng lực + lắc lư sang ngang
    p.vx *= 0.985;
    p.vy = p.vy * 0.985 + 0.22;
    p.wobble += 0.12;
    p.x += p.vx + Math.sin(p.wobble) * 0.8;
    p.y += p.vy;
    p.rotation += p.spin;

    confettiCtx.save();
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rotation);
    // Co giãn theo trục X để giả lập mảnh giấy đang lật
    confettiCtx.scale(Math.cos(p.wobble), 1);
    confettiCtx.fillStyle = p.color;
    if (p.round) {
      confettiCtx.beginPath();
      confettiCtx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      confettiCtx.fill();
    } else {
      confettiCtx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
    }
    confettiCtx.restore();
  }

  // Bỏ các mảnh đã rơi khỏi màn hình
  confettiPieces = confettiPieces.filter(function (p) {
    return p.y < height + 40;
  });

  if (confettiPieces.length > 0) {
    requestAnimationFrame(drawConfetti);
  } else {
    confettiRunning = false;
    confettiCtx.clearRect(0, 0, width, height);
  }
}

/* ---------- 5. MÀN 1 - Mở đầu, hiệu ứng gõ chữ ---------- */

// Gõ từng ký tự của text vào phần tử el. Trả về false nếu bị huỷ giữa chừng.
async function typeText(el, text, speed, myRunId) {
  el.classList.add("typing");
  // Array.from tách đúng cả emoji (emoji chiếm 2 "ký tự" trong JS)
  const characters = Array.from(text);
  for (const ch of characters) {
    if (myRunId !== runId) {
      return false;
    }
    el.textContent += ch;
    await sleep(speed);
  }
  el.classList.remove("typing");
  return true;
}

async function startIntro() {
  const myRunId = runId;
  const title = $("intro-title");
  const list = $("intro-wishes");
  const startButton = $("btn-start");

  title.textContent = "";
  list.innerHTML = "";
  startButton.classList.remove("show");

  await sleep(900);
  const ok = await typeText(title, "Chúc mừng sinh nhật, " + RECIPIENT + "!", 70, myRunId);
  if (!ok) {
    return;
  }
  await sleep(500);

  // Gõ lần lượt từng câu chúc
  for (const wish of WISHES) {
    const item = document.createElement("li");
    list.appendChild(item);
    const done = await typeText(item, wish, 40, myRunId);
    if (!done) {
      return;
    }
    await sleep(350);
  }

  startButton.classList.add("show");
}

/* ---------- 6. MÀN 2 - Bánh kem & thắp nến ---------- */

let litCount = 0;

// Tạo lại các cây nến chưa cháy
function createCandles() {
  const holder = $("candles");
  holder.innerHTML = "";
  for (let i = 0; i < CANDLE_COUNT; i++) {
    const candle = document.createElement("div");
    candle.className = "candle";
    // Nến so le cao thấp một chút cho tự nhiên
    candle.style.height = 4.4 + (i % 2) * 0.8 + "em";
    candle.innerHTML = '<div class="wick"></div><div class="flame"></div>';
    candle.addEventListener("click", function () {
      lightCandle(candle);
    });
    holder.appendChild(candle);
  }
}

function setupCakeScene() {
  // Đưa chiếc bánh về chỗ của màn 2
  $("cake-slot-2").appendChild($("cake"));
  $("cake").classList.remove("blowing");
  litCount = 0;
  createCandles();
  updateCandleState();
  $("btn-light-all").disabled = false;
}

function lightCandle(candle) {
  // Chỉ thắp ở màn 2, và nến chưa cháy
  if (currentScene !== 2) {
    return;
  }
  if (candle.classList.contains("lit")) {
    return;
  }
  candle.classList.add("lit");
  litCount += 1;
  playChime();
  updateCandleState();
}

// Nút "Thắp nến": thắp lần lượt các cây còn lại
async function lightAllCandles() {
  const myRunId = runId;
  $("btn-light-all").disabled = true;
  const candles = document.querySelectorAll("#candles .candle");
  for (const candle of candles) {
    if (myRunId !== runId || currentScene !== 2) {
      return;
    }
    if (!candle.classList.contains("lit")) {
      lightCandle(candle);
      await sleep(280);
    }
  }
}

function updateCandleState() {
  const cake = $("cake");
  // Bánh sáng dần theo tỉ lệ nến đã thắp
  cake.style.setProperty("--glow", litCount / CANDLE_COUNT);
  $("candle-counter").textContent = "Đã thắp " + litCount + "/" + CANDLE_COUNT + " nến";

  const wishButton = $("btn-wish");
  if (litCount >= CANDLE_COUNT) {
    $("candle-counter").textContent = "Tất cả nến đã sáng lung linh ✨";
    wishButton.classList.add("show");
    $("btn-light-all").disabled = true;
  } else {
    wishButton.classList.remove("show");
  }
}

/* ---------- 7. MÀN 3 - Ước nguyện & thổi nến ---------- */

let blowDone = false;
let blowHoldTimer = null;

function setupWishScene() {
  // Chuyển chiếc bánh (đang cháy nến) sang màn 3
  $("cake-slot-3").appendChild($("cake"));
  blowDone = false;
  $("btn-blow").disabled = false;
  const text = $("wish-text");
  text.textContent = "Hãy nhắm mắt lại và ước một điều thật đẹp nhé...";
  text.classList.remove("done");
}

// Bấm xuống: lửa bắt đầu nghiêng như có gió; giữ 1 giây thì tắt
function onBlowStart(event) {
  event.preventDefault();
  if (blowDone) {
    return;
  }
  $("cake").classList.add("blowing");
  blowHoldTimer = setTimeout(blowOutCandles, 1000);
}

// Thả tay ra (kể cả chỉ bấm nhanh) cũng thổi tắt luôn
function onBlowEnd() {
  if (blowDone) {
    return;
  }
  if (blowHoldTimer) {
    clearTimeout(blowHoldTimer);
    blowHoldTimer = null;
    blowOutCandles();
  }
}

async function blowOutCandles() {
  if (blowDone) {
    return;
  }
  blowDone = true;
  blowHoldTimer = null;
  const myRunId = runId;
  const cake = $("cake");
  $("btn-blow").disabled = true;

  // Tắt từng cây nến một, mỗi cây toả khói
  const candles = document.querySelectorAll("#candles .candle.lit");
  for (const candle of candles) {
    candle.classList.remove("lit");
    candle.classList.add("out");
    makeSmoke(candle);
    await sleep(180);
  }
  cake.classList.remove("blowing");
  cake.style.setProperty("--glow", 0);
  // Hàng nến dưới đáy cũng tắt theo, lan từ giữa ra hai bên
  $("candle-row").classList.add("out");

  const text = $("wish-text");
  text.textContent = "Điều ước đã bay tới các vì sao rồi đó ✨";
  text.classList.add("done");

  // Chờ khói bay rồi tự chuyển sang màn pháo hoa
  await sleep(2800);
  if (myRunId === runId && currentScene === 3) {
    goToScene(4);
  }
}

// Tạo 3 cụm khói nhỏ bay lên từ một cây nến
function makeSmoke(candle) {
  for (let i = 0; i < 3; i++) {
    const puff = document.createElement("div");
    puff.className = "smoke";
    puff.style.animationDelay = i * 0.25 + "s";
    puff.style.setProperty("--sway", random(-1.2, 1.2) + "em");
    candle.appendChild(puff);
    setTimeout(function () {
      puff.remove();
    }, 3500);
  }
}

/* ---------- 8. MÀN 4 - Pháo hoa (Canvas) ---------- */

const fwCanvas = $("fireworks");
const fwCtx = fwCanvas.getContext("2d");
const GRAVITY = 0.06;
let rockets = [];
let sparks = [];
let fireworksRunning = false;
let nextAutoLaunch = 0;
let nextSalvo = 0;

function resizeFireworks() {
  const dpr = getDpr();
  fwCanvas.width = window.innerWidth * dpr;
  fwCanvas.height = window.innerHeight * dpr;
  fwCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Phóng một quả pháo từ đáy màn hình bay tới điểm (targetX, targetY)
function launchRocket(targetX, targetY) {
  const height = window.innerHeight;
  const startX = targetX + random(-80, 80);
  const startY = height + 10;
  // Vận tốc thẳng đứng vừa đủ để lên tới targetY rồi dừng (công thức ném thẳng đứng)
  const vy = -Math.sqrt(2 * GRAVITY * (startY - targetY));
  // Số khung hình để lên tới đỉnh
  const frames = -vy / GRAVITY;
  rockets.push({
    x: startX,
    y: startY,
    vx: (targetX - startX) / frames,
    vy: vy,
    hue: random(0, 360),
    trail: [],
  });
}

// Pháo nổ: tạo nhiều tia sáng theo một trong các kiểu
function explode(x, y, hue) {
  const type = pick(["sphere", "sphere", "ring", "multi", "heart", "willow", "willow"]);
  const count = type === "heart" ? 90 : Math.floor(random(100, 160));
  playBoom();

  for (let i = 0; i < count; i++) {
    let vx = 0;
    let vy = 0;
    if (type === "ring") {
      // Vòng tròn đều
      const angle = (i / count) * Math.PI * 2;
      vx = Math.cos(angle) * 4.5;
      vy = Math.sin(angle) * 4.5;
    } else if (type === "heart") {
      // Phương trình đường cong trái tim
      const t = (i / count) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      vx = hx * 0.3;
      vy = hy * 0.3;
    } else {
      // Khối cầu: hướng ngẫu nhiên, tốc độ ngẫu nhiên
      const angle = random(0, Math.PI * 2);
      const speed = Math.pow(Math.random(), 0.5) * 6.5;
      vx = Math.cos(angle) * speed;
      vy = Math.sin(angle) * speed;
    }

    let sparkHue = hue + random(-15, 15);
    if (type === "multi") {
      sparkHue = random(0, 360);
    }
    if (type === "heart") {
      sparkHue = random(330, 360);
    }

    // Mặc định cho các kiểu pháo thường
    let decay = random(0.008, 0.016);
    let gravity = GRAVITY;
    if (type === "heart") {
      // Trái tim ít bị kéo rơi để giữ hình dáng lâu hơn
      gravity = GRAVITY * 0.35;
    }
    if (type === "willow") {
      // Pháo "liễu vàng": tàn lâu, rơi rủ xuống như cành liễu
      sparkHue = random(38, 50);
      decay = random(0.005, 0.008);
      gravity = GRAVITY * 1.3;
    }

    sparks.push({
      x: x,
      y: y,
      px: x,
      py: y,
      vx: vx,
      vy: vy,
      hue: sparkHue,
      alpha: 1,
      decay: decay,
      size: random(1.2, 2.6),
      gravity: gravity,
      // Khoảng 1/4 số tia để lại bụi lấp lánh khi bay
      glitter: Math.random() < 0.25,
    });
  }
}

function drawFireworks(time) {
  if (!fireworksRunning) {
    return;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;

  // Làm mờ khung hình cũ thay vì xoá hẳn → tạo vệt đuôi (trail).
  // "destination-out" xoá dần, nên vẫn nhìn thấy bầu trời sao phía sau.
  fwCtx.globalCompositeOperation = "destination-out";
  fwCtx.fillStyle = "rgba(0, 0, 0, 0.22)";
  fwCtx.fillRect(0, 0, width, height);
  // "lighter" làm các tia sáng chồng lên nhau sáng rực hơn
  fwCtx.globalCompositeOperation = "lighter";

  // Tự động phóng pháo theo nhịp (1–3 quả mỗi lần)
  if (time > nextAutoLaunch) {
    const howMany = Math.floor(random(1, 4));
    for (let i = 0; i < howMany; i++) {
      launchRocket(random(width * 0.1, width * 0.9), random(height * 0.1, height * 0.45));
    }
    nextAutoLaunch = time + random(450, 1000);
  }

  // Khoảng 8 giây một lần: loạt pháo bắn đồng loạt trải ngang bầu trời
  if (time > nextSalvo) {
    const shots = 6;
    for (let i = 0; i < shots; i++) {
      const x = width * (0.1 + (0.8 * i) / (shots - 1));
      launchRocket(x, random(height * 0.12, height * 0.3));
    }
    nextSalvo = time + 8000;
  }

  // Cập nhật & vẽ các quả pháo đang bay lên
  for (const r of rockets) {
    r.trail.push({ x: r.x, y: r.y });
    if (r.trail.length > 10) {
      r.trail.shift();
    }
    r.x += r.vx;
    r.y += r.vy;
    r.vy += GRAVITY;

    fwCtx.beginPath();
    fwCtx.moveTo(r.trail[0].x, r.trail[0].y);
    fwCtx.lineTo(r.x, r.y);
    fwCtx.strokeStyle = "hsla(" + r.hue + ", 100%, 75%, 0.9)";
    fwCtx.lineWidth = 2;
    fwCtx.stroke();

    // Lên tới đỉnh (vận tốc hết hướng lên) thì nổ
    if (r.vy >= 0) {
      r.exploded = true;
      explode(r.x, r.y, r.hue);
    }
  }
  rockets = rockets.filter(function (r) {
    return !r.exploded;
  });

  // Cập nhật & vẽ các tia sáng sau khi nổ
  for (const s of sparks) {
    s.px = s.x;
    s.py = s.y;
    s.vx *= 0.975;
    s.vy = s.vy * 0.975 + s.gravity;
    s.x += s.vx;
    s.y += s.vy;
    s.alpha -= s.decay;

    // Lấp lánh: thỉnh thoảng một tia loé trắng
    let lightness = 62;
    if (Math.random() < 0.08) {
      lightness = 92;
    }

    fwCtx.beginPath();
    fwCtx.moveTo(s.px, s.py);
    fwCtx.lineTo(s.x, s.y);
    fwCtx.strokeStyle = "hsla(" + s.hue + ", 100%, " + lightness + "%, " + s.alpha + ")";
    fwCtx.lineWidth = s.size;
    fwCtx.lineCap = "round";
    fwCtx.stroke();

    // Bụi lấp lánh: chấm trắng nhỏ loé lên rải rác quanh đường bay
    if (s.glitter && Math.random() < 0.4) {
      fwCtx.fillStyle = "rgba(255, 250, 220, " + s.alpha + ")";
      fwCtx.fillRect(s.x + random(-3, 3), s.y + random(-3, 3), 1.5, 1.5);
    }
  }
  sparks = sparks.filter(function (s) {
    return s.alpha > 0;
  });

  requestAnimationFrame(drawFireworks);
}

function startFireworks() {
  resizeFireworks();
  rockets = [];
  sparks = [];
  fireworksRunning = true;
  nextAutoLaunch = 0;
  // Loạt pháo đồng loạt đầu tiên bắn sau 3 giây
  nextSalvo = performance.now() + 3000;
  requestAnimationFrame(drawFireworks);
}

function stopFireworks() {
  fireworksRunning = false;
  // Đợi màn mờ đi rồi mới xoá canvas
  setTimeout(function () {
    if (!fireworksRunning) {
      fwCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }, 1000);
}

// Chạm vào trời đêm → bắn pháo tới đúng điểm chạm
function onFireworksClick(event) {
  launchRocket(event.clientX, event.clientY);
}

/* ---------- 9. MÀN 5 - Hộp quà ---------- */

let giftOpened = false;

function resetGift() {
  giftOpened = false;
  $("gift").classList.remove("open");
  document.querySelector(".gift-stage").classList.remove("revealed");
  $("btn-final").classList.remove("show");
  $("gift-hint").textContent = "Có một món quà dành cho bạn... chạm vào để mở nhé!";
}

async function openGift() {
  if (giftOpened) {
    return;
  }
  giftOpened = true;
  const myRunId = runId;
  const gift = $("gift");
  gift.classList.add("open");
  $("gift-hint").textContent = "Tèn ten! 🎉";
  playBoom();

  // Bắn pháo giấy từ miệng hộp
  const box = gift.getBoundingClientRect();
  const centerX = box.left + box.width / 2;
  const topY = box.top + box.height * 0.3;
  burstConfetti(centerX, topY, 160);

  await sleep(500);
  burstConfetti(centerX, topY, 80);

  // Tấm thiệp từ từ bay lên
  await sleep(300);
  if (myRunId !== runId) {
    return;
  }
  document.querySelector(".gift-stage").classList.add("revealed");

  await sleep(1600);
  if (myRunId === runId) {
    $("btn-final").classList.add("show");
  }
}

/* ---------- 10. MÀN 6 - Thiệp kết ---------- */

function showFinalCard() {
  $("final-letter").textContent = FINAL_LETTER;
  setTimeout(function () {
    rainConfetti(120);
  }, 600);
}

// Xem lại từ đầu: đặt lại mọi thứ rồi quay về màn 1
function replay() {
  runId += 1;
  stopFireworks();
  resetGift();
  setupCakeScene();
  goToScene(1);
}

/* ---------- 11. Khởi động ---------- */

function setupSkyCanvas() {
  const dpr = getDpr();
  skyCanvas.width = window.innerWidth * dpr;
  skyCanvas.height = window.innerHeight * dpr;
  skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  confettiCanvas.width = window.innerWidth * dpr;
  confettiCanvas.height = window.innerHeight * dpr;
  confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  createStars();
}

function init() {
  bindNames();
  fitCakeName();
  $("gift-message").textContent = GIFT_MESSAGE;
  setupSkyCanvas();
  createCandleRow();
  requestAnimationFrame(drawSky);

  // Khi xoay/đổi kích thước màn hình thì vẽ lại canvas cho nét
  window.addEventListener("resize", function () {
    setupSkyCanvas();
    createCandleRow();
    if (fireworksRunning) {
      resizeFireworks();
    }
  });

  // Nút nhạc
  $("music-toggle").addEventListener("click", function () {
    if (musicOn) {
      stopMusic();
      userMutedMusic = true;
    } else {
      startMusic();
      userMutedMusic = false;
    }
  });

  // Màn 1 → 2 (tự bật nhạc nếu người dùng chưa chủ động tắt)
  $("btn-start").addEventListener("click", function () {
    if (!userMutedMusic) {
      startMusic();
    }
    goToScene(2);
  });

  // Màn 2
  $("btn-light-all").addEventListener("click", lightAllCandles);
  $("btn-wish").addEventListener("click", function () {
    goToScene(3);
  });

  // Màn 3: hỗ trợ cả chuột và cảm ứng nhờ pointer events
  const blowButton = $("btn-blow");
  blowButton.addEventListener("pointerdown", onBlowStart);
  blowButton.addEventListener("pointerup", onBlowEnd);
  blowButton.addEventListener("pointerleave", onBlowEnd);

  // Màn 4
  fwCanvas.addEventListener("pointerdown", onFireworksClick);
  $("btn-gift").addEventListener("click", function () {
    goToScene(5);
  });

  // Màn 5: bấm chuột hoặc phím Enter/Space để mở quà
  $("gift").addEventListener("click", openGift);
  $("gift").addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      openGift();
    }
  });
  $("btn-final").addEventListener("click", function () {
    goToScene(6);
  });

  // Màn 6
  $("btn-replay").addEventListener("click", replay);

  // Chuẩn bị bánh và bắt đầu từ màn 1
  setupCakeScene();
  goToScene(1);
}

init();
