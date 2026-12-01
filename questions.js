// ============================================================
// questions.js
// Daftar soal kuis. Untuk mengganti topik, cukup edit file ini.
// answer = nomor pilihan yang benar (0 = A, 1 = B, 2 = C, 3 = D)
// ============================================================

const QUESTION_DURATION = 15; // waktu tiap soal (detik)

const QUESTIONS = [
  /*
  {
    q: "Apa fungsi utama variabel dalam pemrograman?",
    options: [
      "Menyimpan data sementara di memori",
      "Mempercepat koneksi internet",
      "Mengubah warna layar",
      "Menghapus program yang error"
    ],
    answer: 0,
    explain: "Variabel adalah wadah bernama untuk menyimpan data yang nilainya bisa dipakai dan diubah saat program berjalan."
  },
  {
    q: "Tipe data apa yang cocok untuk menyimpan nilai benar (true) atau salah (false)?",
    options: ["String", "Integer", "Boolean", "Float"],
    answer: 2,
    explain: "Boolean hanya memiliki dua nilai, yaitu true dan false, dan sering dipakai dalam pengecekan kondisi."
  },
  {
    q: "Struktur kontrol yang dipakai untuk mengambil keputusan berdasarkan suatu kondisi adalah...",
    options: ["Perulangan (loop)", "Percabangan (if-else)", "Array", "Fungsi"],
    answer: 1,
    explain: "Percabangan seperti if-else menjalankan blok kode tertentu hanya jika kondisinya terpenuhi."
  },
  {
    q: "Struktur yang menjalankan blok kode berulang kali selama kondisi tertentu terpenuhi disebut...",
    options: ["Variabel", "Komentar", "Operator", "Perulangan (loop)"],
    answer: 3,
    explain: "Perulangan seperti for dan while menghindarkan kita menulis kode yang sama berkali-kali."
  },
  {
    q: "Pada sebagian besar bahasa pemrograman, indeks pertama sebuah array dimulai dari angka...",
    options: ["1", "-1", "0", "10"],
    answer: 2,
    explain: "Penomoran indeks array umumnya dimulai dari 0, sehingga elemen pertama berada di indeks 0."
  },
  */
  {
    q: "Blok kode yang diberi nama dan bisa dipanggil berulang kali disebut...",
    options: ["Variabel", "Fungsi", "Komentar", "Tipe data"],
    answer: 1,
    explain: "Fungsi membantu membuat kode lebih rapi dan bisa dipakai ulang tanpa menulis ulang isinya."
  },
  {
    q: "Proses mencari dan memperbaiki kesalahan (bug) pada program disebut...",
    options: ["Compiling", "Deploying", "Formatting", "Debugging"],
    answer: 3,
    explain: "Debugging adalah menelusuri penyebab error atau perilaku salah pada program, lalu memperbaikinya."
  },
  {
    q: "Langkah-langkah logis dan berurutan untuk menyelesaikan suatu masalah disebut...",
    options: ["Algoritma", "Database", "Browser", "Protokol"],
    answer: 0,
    explain: "Algoritma adalah urutan langkah penyelesaian masalah yang kemudian diterjemahkan menjadi kode program."
  },
  {
    q: "Berapakah hasil dari 7 % 3 pada sebagian besar bahasa pemrograman?",
    options: ["0", "2", "3", "1"],
    answer: 3,
    explain: "Operator % (modulo) menghasilkan sisa pembagian. 7 dibagi 3 sama dengan 2 sisa 1."
  },
  {
    q: "Bahasa pemrograman yang berjalan di browser dan membuat website menjadi interaktif adalah...",
    options: ["HTML", "JavaScript", "CSS", "SQL"],
    answer: 1,
    explain: "HTML menyusun struktur halaman dan CSS mengatur tampilan, sedangkan JavaScript menangani interaksi dan logika."
  }
];
