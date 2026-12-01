// ============================================================
// operator.js - logika halaman OPERATOR
//
// Operator memegang kendali kuis:
//   - menekan Mulai / Soal Berikutnya
//   - menghitung skor saat waktu soal habis
//   - menentukan pemenang sementara dan pemenang final
// PENTING: buka halaman operator di SATU tab saja, supaya skor
// tidak dihitung dua kali.
//
// Rumus skor: jawaban benar = 500 poin + bonus kecepatan (maks 500 poin).
// ============================================================

const app = document.getElementById("app");

let state = null;
let players = null;
let answers = {};          // jawaban untuk soal yang sedang berjalan
let watchedQ = null;
let watchedRef = null;
let finishedFor = -1;      // nomor soal yang sudah dihitung skornya (mencegah hitung ganda)
let confettiDone = false;
let started = false;

// ---------- Gerbang PIN ----------
document.getElementById("pinBtn").onclick = tryPin;
document.getElementById("pin").addEventListener("keydown", (e) => {
  if (e.key === "Enter") tryPin();
});
if (sessionStorage.getItem("opAuth") === "1") start();

function tryPin() {
  if (document.getElementById("pin").value === OPERATOR_PIN) {
    sessionStorage.setItem("opAuth", "1");
    start();
  } else {
    document.getElementById("pinErr").textContent = "PIN salah.";
  }
}

function start() {
  if (started) return;
  started = true;
  document.getElementById("gate").style.display = "none";
  app.style.display = "block";

  roomRef.child("state").on("value", (snap) => {
    state = snap.val() || { phase: "lobby", qIndex: 0 };
    if (state.phase === "question") watchAnswers(state.qIndex);
    render();
  });
  roomRef.child("players").on("value", (snap) => {
    players = snap.val() || {};
    render();
  });
  setInterval(tick, 250);
}

// Memantau jawaban peserta untuk soal yang sedang berjalan
function watchAnswers(q) {
  if (watchedQ === q) return;
  if (watchedRef) watchedRef.off();
  watchedQ = q;
  answers = {};
  watchedRef = roomRef.child("answers/" + q);
  watchedRef.on("value", (snap) => { answers = snap.val() || {}; });
}

// ---------- Aksi operator ----------
function startQuestion(i) {
  finishedFor = -1;
  answers = {};
  roomRef.child("state").set({
    phase: "question",
    qIndex: i,
    startAt: firebase.database.ServerValue.TIMESTAMP, // waktu mulai = waktu server
    duration: QUESTION_DURATION
  });
}

// Menghitung skor semua peserta untuk soal yang baru selesai
async function finishQuestion() {
  if (!state || state.phase !== "question" || finishedFor === state.qIndex) return;
  const q = state.qIndex;
  finishedFor = q; // tandai agar tidak dihitung dua kali

  const [aSnap, pSnap] = await Promise.all([
    roomRef.child("answers/" + q).once("value"),
    roomRef.child("players").once("value")
  ]);
  const ans = aSnap.val() || {};
  const ps = pSnap.val() || {};

  const durMs = state.duration * 1000;
  const deadline = state.startAt + durMs + 1500; // toleransi 1,5 detik untuk jaringan lambat
  const correctIdx = QUESTIONS[q].answer;
  const updates = {};

  Object.keys(ps).forEach((id) => {
    const a = ans[id];
    let gained = 0;
    let correct = false;
    if (a && a.choice === correctIdx && a.ts <= deadline) {
      correct = true;
      const elapsed = Math.max(0, a.ts - state.startAt);
      const speed = Math.max(0, 1 - elapsed / durMs); // 1 = sangat cepat, 0 = di detik terakhir
      gained = Math.round(500 + 500 * speed);
    }
    updates["players/" + id + "/score"] = (ps[id].score || 0) + gained;
    updates["players/" + id + "/lastGain"] = gained;
    updates["players/" + id + "/lastCorrect"] = correct;
  });

  // Soal terakhir -> langsung ke layar pemenang final
  updates["state/phase"] = q >= QUESTIONS.length - 1 ? "final" : "result";
  await roomRef.update(updates);
}

async function resetRoom() {
  if (!confirm("Reset kuis? Semua peserta dan skor akan dihapus.")) return;
  finishedFor = -1;
  answers = {};
  await roomRef.set({ state: { phase: "lobby", qIndex: 0 } });
}

app.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "startBtn") startQuestion(0);
  else if (b.id === "nextBtn") startQuestion(state.qIndex + 1);
  else if (b.id === "endBtn") finishQuestion();
  else if (b.id === "resetBtn") resetRoom();
});

// ---------- Timer operator: memperbarui tampilan & mengakhiri soal otomatis ----------
function tick() {
  if (!state || !players || state.phase !== "question") return;
  const rem = (state.startAt + state.duration * 1000 - serverNow()) / 1000;
  const total = Object.keys(players).length;
  const n = Object.keys(answers).length;

  const t = document.getElementById("timerText");
  const b = document.getElementById("timerBar");
  const c = document.getElementById("ansCount");
  if (t) t.textContent = Math.max(0, Math.ceil(rem)) + " detik";
  if (b) b.style.width = Math.max(0, Math.min(100, (rem / state.duration) * 100)) + "%";
  if (c) c.textContent = n + " / " + total;

  // Soal berakhir kalau waktu habis ATAU semua peserta sudah menjawab
  if (finishedFor !== state.qIndex && (rem <= 0 || (total > 0 && n >= total))) {
    finishQuestion();
  }
}

// ---------- Menggambar tampilan ----------
function render() {
  if (state === null || players === null) {
    app.innerHTML = '<p class="muted">Memuat...</p>';
    return;
  }
  const ranking = getRanking(players);
  const total = QUESTIONS.length;
  let html =
    '<div class="ophead"><h1>🎛️ Panel Operator</h1>' +
    `<span class="muted">${ranking.length} peserta</span></div>`;

  if (state.phase === "question") {
    const q = QUESTIONS[state.qIndex];
    html +=
      `<div class="meta"><span>Soal ${state.qIndex + 1} / ${total}</span><span>Terjawab: <b id="ansCount">0</b></span></div>` +
      '<div class="bar"><div id="timerBar"></div></div>' +
      '<div class="bigtimer" id="timerText"></div>' +
      `<h2>${esc(q.q)}</h2>` +
      q.options.map((o, i) => `<div class="opdisplay">${"ABCD"[i]}. ${esc(o)}</div>`).join("") +
      '<button id="endBtn" class="btn ghost">Akhiri soal sekarang</button>';

  } else if (state.phase === "result") {
    const q = QUESTIONS[state.qIndex];
    const winners = getWinners(ranking);
    html +=
      `<div class="meta"><span>Hasil Soal ${state.qIndex + 1} / ${total}</span></div>` +
      `<h2>${esc(q.q)}</h2>` +
      `<div class="answerbox">Jawaban benar: <b>${esc(q.options[q.answer])}</b><p class="muted">${esc(q.explain)}</p></div>` +
      `<div class="leader">🏆 Pemenang sementara: <b>${winnersText(winners)}</b> (${winners[0].score} poin)</div>` +
      leaderboardHTML(ranking, 10, null) +
      '<button id="nextBtn" class="btn green">Soal berikutnya ▶</button>';

  } else if (state.phase === "final") {
    const winners = getWinners(ranking);
    if (!confettiDone) { confettiDone = true; celebrate(); }
    html +=
      '<h2 style="text-align:center">🎉 Kuis Selesai!</h2>' +
      '<div class="winner"><div class="crown">👑</div>' +
      '<div class="muted">Pemenang Final</div>' +
      `<div class="winname">${winnersText(winners)}</div>` +
      `<div class="winscore">${winners[0].score} poin</div></div>` +
      `<p class="congrats">Selamat kepada ${winnersText(winners)}! 👏</p>` +
      leaderboardHTML(ranking, 10, null);

  } else {
    // Lobby: menunggu peserta
    const joinUrl = new URL("index.html", location.href).href;
    html +=
      "<h2>Ruang tunggu</h2>" +
      '<p class="muted">Bagikan link ini ke peserta:</p>' +
      `<div class="linkbox">${esc(joinUrl)}</div>` +
      '<div class="chips">' +
      (ranking.length
        ? ranking.map((p) => `<span class="chip">${esc(p.name)}</span>`).join("")
        : '<span class="muted">Belum ada peserta bergabung…</span>') +
      "</div>" +
      `<p class="muted">Kuis terdiri dari ${total} soal, ${QUESTION_DURATION} detik per soal.</p>` +
      `<button id="startBtn" class="btn green" ${ranking.length ? "" : "disabled"}>▶ Mulai kuis</button>`;
  }

  html += '<footer><button id="resetBtn" class="btn ghost">Reset kuis</button></footer>';
  app.innerHTML = html;
  tick();
}
