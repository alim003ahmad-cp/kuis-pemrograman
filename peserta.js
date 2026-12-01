// ============================================================
// peserta.js - logika halaman PESERTA
//
// Alur: gabung (isi nama) -> menunggu -> jawab soal -> lihat hasil
//       -> ... -> layar pemenang final.
// Peserta hanya MEMBACA status kuis dari Firebase (room/state) dan
// MENULIS jawabannya sendiri (room/answers/<nomor soal>/<id peserta>).
// Penghitungan skor dilakukan oleh halaman operator.
// ============================================================

const app = document.getElementById("app");

let state = null;    // status kuis saat ini (fase, nomor soal, waktu mulai)
let players = null;  // daftar semua peserta
let myId = localStorage.getItem("kuisPlayerId"); // id disimpan agar refresh tidak membuat peserta baru
const myChoice = {}; // jawaban saya per nomor soal
let watchedQ = null; // nomor soal yang jawabannya sedang dipantau
let watchedRef = null;
let confettiDone = false;

// ---------- Mendengarkan perubahan data dari Firebase ----------
roomRef.child("state").on("value", (snap) => {
  state = snap.val() || { phase: "lobby", qIndex: 0 };
  if (state.phase === "question") watchMyAnswer(state.qIndex);
  render();
});

roomRef.child("players").on("value", (snap) => {
  players = snap.val() || {};
  render();
});

// Memantau jawaban saya sendiri (supaya setelah refresh jawaban tetap terkunci)
function watchMyAnswer(q) {
  if (!myId || watchedQ === q) return;
  if (watchedRef) watchedRef.off();
  watchedQ = q;
  watchedRef = roomRef.child("answers/" + q + "/" + myId);
  watchedRef.on("value", (snap) => {
    const v = snap.val();
    if (v) { myChoice[q] = v.choice; render(); }
  });
}

// Bersihkan data lokal (misalnya setelah operator mereset kuis)
function resetLocal() {
  localStorage.removeItem("kuisPlayerId");
  myId = null;
  Object.keys(myChoice).forEach((k) => delete myChoice[k]);
  if (watchedRef) watchedRef.off();
  watchedRef = null;
  watchedQ = null;
}

// ---------- Waktu tersisa untuk soal yang sedang berjalan (detik) ----------
function remaining() {
  return (state.startAt + state.duration * 1000 - serverNow()) / 1000;
}

// ---------- Menggambar tampilan sesuai fase ----------
function render() {
  if (state === null || players === null) {
    app.innerHTML = '<p class="muted">Memuat...</p>';
    return;
  }
  if (myId && !players[myId]) resetLocal(); // saya tidak ada di daftar -> kuis sudah direset
  if (!myId) { renderJoin(); return; }

  const ranking = getRanking(players);
  const me = ranking.find((p) => p.id === myId);

  switch (state.phase) {
    case "question": renderQuestion(); break;
    case "result":   renderResult(me, ranking); break;
    case "final":    renderFinal(me, ranking); break;
    default:         renderLobby(me, ranking.length);
  }
  if (state.phase !== "final") confettiDone = false;
}

function renderJoin() {
  if (document.getElementById("nameInput")) return; // jangan hapus nama yang sedang diketik
  app.innerHTML =
    '<h1>🎯 Kuis Dasar Pemrograman</h1>' +
    '<p class="muted">Masukkan namamu untuk bergabung.</p>' +
    '<input id="nameInput" maxlength="20" placeholder="Nama kamu" autocomplete="off">' +
    '<button id="joinBtn" class="btn">Gabung</button>';
  document.getElementById("joinBtn").onclick = join;
  document.getElementById("nameInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") join();
  });
}

function join() {
  const name = document.getElementById("nameInput").value.trim().slice(0, 20);
  if (!name) { alert("Nama tidak boleh kosong."); return; }
  const ref = roomRef.child("players").push(); // buat id peserta baru
  ref.set({ name: name, score: 0, joinedAt: firebase.database.ServerValue.TIMESTAMP });
  myId = ref.key;
  localStorage.setItem("kuisPlayerId", myId);
  if (state.phase === "question") watchMyAnswer(state.qIndex);
  render();
}

function renderLobby(me, count) {
  app.innerHTML =
    '<h1>🎯 Kuis Dasar Pemrograman</h1>' +
    `<p>Halo, <b>${esc(me.name)}</b>!</p>` +
    '<div class="wait">⏳ Menunggu operator memulai kuis…</div>' +
    `<p class="muted">${count} peserta sudah bergabung</p>`;
}

function renderQuestion() {
  const q = QUESTIONS[state.qIndex];
  const chosen = myChoice[state.qIndex];
  const locked = chosen !== undefined;

  app.innerHTML =
    `<div class="meta"><span>Soal ${state.qIndex + 1} / ${QUESTIONS.length}</span><span id="timerText"></span></div>` +
    '<div class="bar"><div id="timerBar"></div></div>' +
    `<h2>${esc(q.q)}</h2>` +
    '<div class="options">' +
    q.options.map((o, i) =>
      `<button class="opt ${chosen === i ? "chosen" : ""}" data-i="${i}" ${locked ? "disabled" : ""}>` +
      `${"ABCD"[i]}. ${esc(o)}</button>`
    ).join("") +
    "</div>" +
    `<p id="qStatus" class="muted">${locked ? "✅ Jawaban terkirim. Menunggu waktu habis…" : "Pilih jawabanmu!"}</p>`;
  tick();
}

function renderResult(me, ranking) {
  const q = QUESTIONS[state.qIndex];
  const winners = getWinners(ranking);
  app.innerHTML =
    `<div class="meta"><span>Hasil Soal ${state.qIndex + 1} / ${QUESTIONS.length}</span></div>` +
    `<h2>${esc(q.q)}</h2>` +
    `<div class="answerbox">Jawaban benar: <b>${esc(q.options[q.answer])}</b><p class="muted">${esc(q.explain)}</p></div>` +
    (me.lastCorrect
      ? `<div class="status ok">✅ Benar! +${me.lastGain} poin</div>`
      : '<div class="status no">❌ Belum tepat / tidak menjawab (+0)</div>') +
    `<div class="score">Skor kamu: <b>${me.score}</b> · Peringkat #${me.rank}</div>` +
    `<div class="leader">🏆 Pemenang sementara: <b>${winnersText(winners)}</b> (${winners[0].score} poin)</div>` +
    leaderboardHTML(ranking, 5, myId) +
    '<p class="muted">Menunggu operator lanjut ke soal berikutnya…</p>';
}

function renderFinal(me, ranking) {
  const winners = getWinners(ranking);
  const iWon = winners.some((p) => p.id === myId);
  if (!confettiDone) { confettiDone = true; celebrate(); }

  app.innerHTML =
    '<h1 style="text-align:center">🎉 Kuis Selesai!</h1>' +
    '<div class="winner"><div class="crown">👑</div>' +
    '<div class="muted">Pemenang Final</div>' +
    `<div class="winname">${winnersText(winners)}</div>` +
    `<div class="winscore">${winners[0].score} poin</div></div>` +
    `<p class="congrats">${iWon ? "Selamat, kamu juara! 🥳" : "Selamat kepada " + winnersText(winners) + "! 👏"}</p>` +
    `<div class="score">Skor kamu: <b>${me.score}</b> · Peringkat #${me.rank}</div>` +
    leaderboardHTML(ranking, 5, myId);
}

// ---------- Memilih jawaban ----------
app.addEventListener("click", (e) => {
  const btn = e.target.closest(".opt");
  if (btn && !btn.disabled) choose(Number(btn.dataset.i));
});

function choose(i) {
  const q = state.qIndex;
  if (myChoice[q] !== undefined) return; // sudah menjawab
  if (remaining() <= 0) return;          // waktu sudah habis
  myChoice[q] = i;
  // "ts" diisi waktu SERVER, jadi kecepatan menjawab adil untuk semua peserta
  db.ref("room/answers/" + q + "/" + myId).set({
    choice: i,
    ts: firebase.database.ServerValue.TIMESTAMP
  });
  render();
}

// ---------- Timer: diperbarui 5x per detik ----------
function tick() {
  if (!state || state.phase !== "question") return;
  const r = remaining();
  const t = document.getElementById("timerText");
  const b = document.getElementById("timerBar");
  if (t) t.textContent = "⏱ " + Math.max(0, Math.ceil(r)) + " detik";
  if (b) b.style.width = Math.max(0, Math.min(100, (r / state.duration) * 100)) + "%";
  if (r <= 0) {
    document.querySelectorAll(".opt").forEach((o) => (o.disabled = true));
    const s = document.getElementById("qStatus");
    if (s) s.textContent = "⌛ Waktu habis. Menunggu hasil…";
  }
}
setInterval(tick, 200);
