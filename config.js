// =========================================================================
// config.js - Pusat Konfigurasi Aplikasi Trip
// Ubah nilai di bawah ini saat berganti agenda/destinasi trip.
// =========================================================================

const CONFIG = {
  // 1. KONEKSI BACKEND (Google Apps Script Web App URL)
  API_URL:  "https://script.google.com/macros/s/AKfycbxtI6Op6wAwOQo-AuIis29we4RsHPYQ4EqsoGD52qpnrxjg5uiVmb25RPXn7TY0Mzso/exec",

  // 2. IDENTITAS TRIP (Otomatis menggantikan teks di Title, Login Gate, & Header)
  JUDUL_HALAMAN: "Catatan Pengeluaran Surakarta",
  SUBJUDUL_LOGIN: "Pilih namamu untuk masuk. Tidak perlu password.",
  
  // 3. DAFTAR KATEGORI (Persis sesuai value & label di index.html)
  KATEGORI: [
    { value: "Konsumsi", label: "Konsumsi (Makan/Minum)", default: false },
    { value: "Transport", label: "Transport (Tiket Kereta/Bensin/Tol/Parkir)", default: true },
    { value: "Tiket/Wisata", label: "Tiket / Wisata", default: false },
    { value: "Penginapan", label: "Penginapan", default: false },
    { value: "Lainnya", label: "Lainnya", default: false }
  ],

  // 4. PENGATURAN PAJAK & SPLIT BILL (Sesuai checkbox di form makan)
  PAJAK_PB1: 0.10,      // 10%
  BIAYA_SERVICE: 0.05,  // 5%

  // 5. PENGATURAN TAMPILAN & FORMAT
  MATA_UANG: "IDR",
  KODE_LOKAL: "id-ID",
  TAB_DEFAULT: "rincian" // Sesuai ID tab di index.html: 'rincian', 'transfer', atau 'rundown'
};

// =========================================================================
// FUNGSI PENERAP KONFIGURASI OTOMATIS KE INDEX.HTML
// =========================================================================
function applyConfig() {
  // 1. Ganti <title> tab browser
  document.title = CONFIG.JUDUL_HALAMAN;

  // 2. Ganti judul di layar Login Gate (#loginGate h1) & Header utama (header h1)
  const loginTitle = document.querySelector("#loginGate h1");
  if (loginTitle) loginTitle.innerText = CONFIG.JUDUL_HALAMAN;

  const headerTitle = document.querySelector("#appContent header h1");
  if (headerTitle) headerTitle.innerText = CONFIG.JUDUL_HALAMAN;

  // 3. Sinkronkan dropdown #inputKategori
  const kategoriSelect = document.getElementById("inputKategori");
  if (kategoriSelect && Array.isArray(CONFIG.KATEGORI)) {
    kategoriSelect.innerHTML = "";
    CONFIG.KATEGORI.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.value;
      opt.innerText = item.label;
      if (item.default) opt.selected = true;
      kategoriSelect.appendChild(opt);
    });
  }
}

// Jalankan otomatis begitu DOM selesai dimuat
document.addEventListener("DOMContentLoaded", applyConfig);
