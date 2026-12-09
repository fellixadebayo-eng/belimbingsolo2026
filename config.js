// ==========================================
// KONFIGURASI WEBSITE
// ==========================================
// Semua yang bisa kamu ubah-ubah ada di sini.
// Setelah edit, simpan file lalu refresh halaman (Ctrl+F5 / tarik-refresh di HP).

const DOLAN_CONFIG = {

  // ---------- IDENTITAS APLIKASI ----------
  appTitle: "Catatan Pengeluaran Surakarta",     // judul tab browser
  appHeaderTitle: "Catatan Pengeluaran Surakarta", // judul besar di header
  shortName: "Surakarta", // shortname buat PWA
  description: "Catatan pengeluaran, rekap transfer, dan rundown perjalanan.", // deskripsi buat PWA
  // ---------- LAYAR LOGIN ----------
  loginTitle: "Catatan Pengeluaran Surakarta",
  loginDescription: "Pilih namamu untuk masuk. Tidak perlu password.",
  loginButton: "Login",

  // ---------- LABEL TAB NAVIGASI ----------
  tabRincian: "Rincian",
  tabTransfer: "Rekap Transfer",
  tabRundown: "Run Down",

  // ---------- KATEGORI PENGELUARAN ----------
  // "value" = yang disimpan ke Google Sheets, "label" = yang tampil di dropdown.
  // Tambah/hapus/rename bebas di sini.
  categories: [
    { value: "Konsumsi",    label: "Konsumsi (Makan/Minum)" },
    { value: "Transport",   label: "Transport (Tiket Kereta/Bensin/Tol/Parkir)" },
    { value: "Tiket/Wisata", label: "Tiket / Wisata" },
    { value: "Penginapan",  label: "Penginapan" },
    { value: "Lainnya",     label: "Lainnya" }
  ],
  defaultCategory: "Transport",   // kategori yang otomatis terpilih saat form dibuka

  // ---------- BAGIAN RUNDOWN ----------
  rundownTitle: "Run Down Perjalanan",
  rundownSubtitle: "Tersinkron langsung dengan sheet Rundown",

  // ---------- TEMA WARNA ----------
  // Catatan: ini hanya mengubah variabel CSS (--warna-utama & --warna-latar).
  // Beberapa tombol memakai class Tailwind biru (bg-blue-600, dll) yang
  // tetap biru. Kalau mau ganti semua warna biru, edit style.css.
  primaryColor: "#2563eb",
  backgroundColor: "#f1f5f9",

  // ---------- API & SINKRONISASI ----------
  apiUrl: "https://script.google.com/macros/s/AKfycbxtI6Op6wAwOQo-AuIis29we4RsHPYQ4EqsoGD52qpnrxjg5uiVmb25RPXn7TY0Mzso/exec",
  autoRefreshMs: 20000   // interval auto refresh (ms). 20000 = 20 detik.
};
