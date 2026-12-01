// ============================================================
// firebase-config.js
// Berisi: konfigurasi Firebase + fungsi bantu yang dipakai
// bersama oleh halaman peserta dan halaman operator.
// ============================================================

// 1) Konfigurasi Firebase.
// databaseURL dan projectId sudah diisi dari proyekmu.
// Untuk apiKey dan appId: Firebase Console > Project settings (ikon roda gigi)
// > bagian "Your apps" > tambah aplikasi Web (</>) > salin isi firebaseConfig.
// (Untuk Realtime Database mode test, biasanya hanya databaseURL yang wajib,
//  tapi lebih aman kalau semuanya diisi.)
const firebaseConfig = {
  apiKey: "ISI_API_KEY_DARI_FIREBASE",
  authDomain: "kuis-ddp.firebaseapp.com",
  databaseURL: "https://kuis-ddp-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kuis-ddp",
  appId: "ISI_APP_ID_DARI_FIREBASE"
};

// 2) PIN untuk membuka halaman operator.
// Catatan: ini hanya pengaman sederhana (kode terlihat di browser),
// cukup untuk tugas kuliah.
const OPERATOR_PIN = "1234";

// 3) Inisialisasi Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const roomRef = db.ref("room"); // semua data kuis disimpan di node "room"

// 4) Sinkronisasi waktu dengan server Firebase.
// Dipakai agar timer di semua HP sama, walau jam HP berbeda-beda.
let serverOffset = 0;
db.ref(".info/serverTimeOffset").on("value", (s) => {
  serverOffset = s.val() || 0;
});
function serverNow() {
  return Date.now() + serverOffset;
}

// 5) Fungsi bantu

// Mencegah nama peserta dibaca sebagai kode HTML
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// Mengurutkan peserta dari skor tertinggi. Skor sama -> yang lebih dulu bergabung di atas.
function getRanking(players) {
  const list = Object.entries(players || {}).map(([id, p]) => ({
    id,
    name: p.name,
    score: p.score || 0,
    joinedAt: p.joinedAt || 0,
    lastGain: p.lastGain || 0,
    lastCorrect: !!p.lastCorrect
  }));
  list.sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  list.forEach((p) => {
    p.rank = 1 + list.filter((o) => o.score > p.score).length; // skor sama = peringkat sama
  });
  return list;
}

// Pemenang = semua peserta dengan skor tertinggi (bisa lebih dari satu kalau seri)
function getWinners(ranking) {
  if (!ranking.length) return [];
  const top = ranking[0].score;
  return ranking.filter((p) => p.score === top);
}

function winnersText(winners) {
  return winners.map((p) => esc(p.name)).join(" &amp; ");
}

// Papan skor sederhana
function leaderboardHTML(ranking, limit, meId) {
  return '<div class="board">' + ranking.slice(0, limit).map((p) =>
    `<div class="row ${p.id === meId ? "me" : ""}">` +
    `<span class="rk">#${p.rank}</span>` +
    `<span class="nm">${esc(p.name)}</span>` +
    `<span class="pt">${p.score}</span></div>`
  ).join("") + "</div>";
}

// Efek confetti untuk ucapan selamat
function celebrate() {
  if (typeof confetti !== "function") return;
  const end = Date.now() + 3500;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 } });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 } });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
