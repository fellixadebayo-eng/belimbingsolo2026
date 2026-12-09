// ==========================================
// ZONA 1: KONFIGURASI & STATE GLOBAL
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbxtI6Op6wAwOQo-AuIis29we4RsHPYQ4EqsoGD52qpnrxjg5uiVmb25RPXn7TY0Mzso/exec";

const CURRENT_USER_KEY = "dolan_current_user_v1";
const DARK_MODE_KEY = "dolan_dark_mode_v1";

let globalPeserta = [];
let globalPengeluaran = [];
let globalRundown = [];
let globalTransfer = [];   // status sudah transfer / sudah terima (sheet "Transfer")
let showAllTransfer = false;
let currentSplitMode = "rata"; // "rata" atau "makan"
let shownUser = null;      // nama yang sedang tampil di aplikasi
let lastPesertaSig = "";   // penanda daftar peserta terakhir (untuk deteksi perubahan)

document.addEventListener("DOMContentLoaded", () => {
  initDarkMode();

  document.getElementById("inputTanggal").valueAsDate = new Date();

  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("loginNameSelect").value;
    if (!name) return;
    enterAs(name);
  });

  const rundownForm = document.getElementById("rundownForm");
  if (rundownForm) {
    rundownForm.addEventListener("submit", submitRundownForm);
  }

  loadData();
});


// ==========================================
// ZONA 2: FUNGSI BANTUAN & MODE MALAM (HELPERS)
// ==========================================
function initDarkMode() {
  let isDark = false;
  try {
    isDark = localStorage.getItem(DARK_MODE_KEY) === "1";
  } catch (e) {}
  document.documentElement.classList.toggle("dark", isDark);
  const btn = document.getElementById("btnDarkMode");
  if (btn) btn.innerText = isDark ? "☀️" : "🌙";
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem(DARK_MODE_KEY, isDark ? "1" : "0");
  } catch (e) {}
  const btn = document.getElementById("btnDarkMode");
  if (btn) btn.innerText = isDark ? "☀️" : "🌙";
}

const formatRupiah = (num) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
};

const formatDate = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return isNaN(d) ? dateStr : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
};

function toggleForm() {
  const sec = document.getElementById("formSection");
  sec.classList.toggle("hidden");
  if (!sec.classList.contains("hidden")) {
    onKategoriChange();
  }
}

function selectAllPeserta() {
  const checkboxes = document.querySelectorAll('input[name="pesertaCheck"]');
  const allChecked = Array.from(checkboxes).every(cb => cb.checked);
  checkboxes.forEach(cb => cb.checked = !allChecked);
}


// ==========================================
// ZONA 2A: MODE SPLIT BILL / FORM MAKAN
// ==========================================
function onKategoriChange() {
  const kat = document.getElementById("inputKategori").value;
  if (kat === "Konsumsi") {
    setSplitMode("makan");
  } else {
    setSplitMode("rata");
  }
}

function setSplitMode(mode) {
  currentSplitMode = mode;
  const btnRata = document.getElementById("btnModeRata");
  const btnMakan = document.getElementById("btnModeMakan");
  const rataSec = document.getElementById("rataSection");
  const makanSec = document.getElementById("makanSection");
  const nominalWrap = document.getElementById("nominalWrapper");
  const inputNominal = document.getElementById("inputNominal");
  const itemGrid = document.getElementById("itemNominalGrid");

  if (mode === "makan") {
    btnMakan.className = "px-3 py-1 text-xs font-semibold rounded-md bg-white text-blue-600 shadow-sm transition";
    btnRata.className = "px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900 transition";
    rataSec.classList.add("hidden");
    makanSec.classList.remove("hidden");
    nominalWrap.classList.add("hidden");
    inputNominal.required = false;
    itemGrid.classList.remove("sm:grid-cols-2");
    hitungPreviewMakan();
  } else {
    btnRata.className = "px-3 py-1 text-xs font-semibold rounded-md bg-white text-blue-600 shadow-sm transition";
    btnMakan.className = "px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900 transition";
    makanSec.classList.add("hidden");
    rataSec.classList.remove("hidden");
    nominalWrap.classList.remove("hidden");
    inputNominal.required = true;
    itemGrid.classList.add("sm:grid-cols-2");
  }
}

function toggleBiayaLain() {
  const checked = document.getElementById("checkBiayaLain").checked;
  const wrap = document.getElementById("biayaLainWrapper");
  if (checked) {
    wrap.classList.remove("hidden");
    document.getElementById("inputBiayaLain").focus();
  } else {
    wrap.classList.add("hidden");
    document.getElementById("inputBiayaLain").value = "";
  }
  hitungPreviewMakan();
}

function getHasilKalkulasiMakan() {
  const inputs = document.querySelectorAll(".makan-person-input");
  const pemakan = [];

  inputs.forEach(inp => {
    const val = Number(inp.value) || 0;
    if (val > 0) {
      pemakan.push({ nama: inp.dataset.nama, base: val });
    }
  });

  if (pemakan.length === 0) {
    return { total: 0, list: [] };
  }

  const pakaiPB1 = document.getElementById("checkPB1").checked;
  const pakaiService = document.getElementById("checkService").checked;
  const pakaiBiayaLain = document.getElementById("checkBiayaLain").checked;
  const nominalBiayaLain = pakaiBiayaLain ? (Number(document.getElementById("inputBiayaLain").value) || 0) : 0;

  const persenTambahan = (pakaiPB1 ? 0.10 : 0) + (pakaiService ? 0.05 : 0);
  const biayaLainPerOrang = nominalBiayaLain / pemakan.length;

  let grandTotal = 0;
  const listAkhir = pemakan.map(p => {
    const akhir = Math.round(p.base + (p.base * persenTambahan) + biayaLainPerOrang);
    grandTotal += akhir;
    return { nama: p.nama, jumlah: akhir };
  });

  return { total: grandTotal, list: listAkhir };
}

function hitungPreviewMakan() {
  const hasil = getHasilKalkulasiMakan();
  const totalEl = document.getElementById("makanGrandTotal");
  const breakdownEl = document.getElementById("makanBreakdownText");

  totalEl.innerText = formatRupiah(hasil.total);

  if (hasil.list.length === 0) {
    breakdownEl.innerText = "Belum ada nominal yang diisi.";
  } else {
    breakdownEl.innerText = hasil.list
      .map(item => `${item.nama}: ${formatRupiah(item.jumlah)}`)
      .join(" · ");
  }
}


// ==========================================
// ZONA 2B: LOGIN GATE
// ==========================================
function getCurrentUser() {
  try { return localStorage.getItem(CURRENT_USER_KEY) || null; } catch (e) { return null; }
}

function setCurrentUser(name) {
  try {
    if (name) localStorage.setItem(CURRENT_USER_KEY, name);
    else localStorage.removeItem(CURRENT_USER_KEY);
  } catch (e) {}
}

function fillLoginDropdown() {
  const sel = document.getElementById("loginNameSelect");
  sel.innerHTML = '<option value="">-- Pilih namamu --</option>';
  globalPeserta.forEach(nama => {
    const opt = document.createElement("option");
    opt.value = nama;
    opt.innerText = nama;
    sel.appendChild(opt);
  });
  document.getElementById("loginLoading").classList.add("hidden");
  document.getElementById("loginForm").classList.remove("hidden");
}

function showGate() {
  fillLoginDropdown();
  document.getElementById("loginGate").classList.remove("hidden");
  document.getElementById("appContent").classList.add("hidden");
}

function enterAs(name) {
  setCurrentUser(name);
  showAllTransfer = false;
  shownUser = name;
  lastPesertaSig = globalPeserta.join("|");

  document.getElementById("currentUserBadge").innerText = name;
  document.getElementById("currentUserFilterLabel").innerText = "Semua Transaksi";
  document.getElementById("currentUserTransferLabel").innerText = name;

  document.getElementById("loginGate").classList.add("hidden");
  document.getElementById("appContent").classList.remove("hidden");

  setupPeopleUI();
  renderTable(name);
  renderTransfer();
  renderRundown();
}

// Perbarui isi tampilan setelah data dimuat ulang, TANPA mereset pilihan pengguna
// (mode "Lihat semua orang" tetap, dan form yang sedang diisi tidak terhapus).
function refreshViews(name) {
  const sig = globalPeserta.join("|");
  if (sig !== lastPesertaSig) {   // form hanya dibangun ulang kalau daftar nama berubah
    setupPeopleUI();
    lastPesertaSig = sig;
  }
  document.getElementById("currentUserBadge").innerText = name;
  renderTable(name);
  renderTransfer();
  renderRundown();
}

function logoutUser() {
  const pesan =
    "Yakin mau keluar?\n\n" +
    "Peringatan:\n" +
    "• Data transaksi dan centang transfer di Google Sheets tetap aman (tidak terhapus).\n" +
    "• Rundown juga tetap aman (tersimpan di Google Sheets).\n\n" +
    "Klik OK untuk keluar, atau Cancel untuk tetap di sini.";

  if (!confirm(pesan)) return;

  setCurrentUser(null);
  showAllTransfer = false;
  shownUser = null;

  document.getElementById("loginNameSelect").value = "";
  document.getElementById("formSection").classList.ad
