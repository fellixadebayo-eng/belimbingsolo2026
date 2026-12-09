// ==========================================
// ZONA 1: KONFIGURASI & STATE GLOBAL
// ==========================================
if (typeof DOLAN_CONFIG === "undefined") {
  console.error("config.js belum dimuat! Cek <script src='config.js'> di index.html");
}
const API_URL = DOLAN_CONFIG.apiUrl;

const CURRENT_USER_KEY = "dolan_current_user_v1";
const DARK_MODE_KEY = "dolan_dark_mode_v1";
const OFFLINE_DATA_KEY = "dolan_offline_data_v1";

let globalPeserta = [];
let globalPengeluaran = [];
let globalRundown = [];
let globalTransfer = [];
let showAllTransfer = false;
let currentSplitMode = "rata";
let shownUser = null;
let lastPesertaSig = "";
let editRowId = null; // State untuk menyimpan ID baris yang sedang diedit

document.addEventListener("DOMContentLoaded", () => {
  initDarkMode();
  applyConfig();
  applyDynamicManifest(); 
  setOfflineUI(!navigator.onLine);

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
// ZONA 2: FUNGSI BANTUAN & MODE MALAM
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

// ==========================================
// FUNGSI BANTUAN: KALKULATOR INPUT (+ - * /)
// ==========================================
function evaluateMath(expr) {
  if (!expr) return 0;
  
  // Hapus spasi dan koma (jadi "40.000 + 5.000" -> "40000+5000")
  const cleaned = String(expr).replace(/[\s,]/g, "");
  
  // Jika isinya cuma angka murni
  if (/^[0-9.]+$/.test(cleaned)) {
    return Number(cleaned) || 0;
  }

  // Pastikan hanya berisi angka, titik, dan operator matematika dasar
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    return 0; // Tolak jika ada huruf/karakter aneh
  }

  try {
    // Evaluasi ekspresi matematika (aman karena sudah difilter ketat)
    const result = new Function("return (" + cleaned + ")")();
    return (typeof result === "number" && !isNaN(result) && isFinite(result)) ? result : 0;
  } catch (e) {
    return 0;
  }
}

function toggleForm() {
  const sec = document.getElementById("formSection");
  sec.classList.toggle("hidden");
  
  if (!sec.classList.contains("hidden")) {
    if (editRowId === null) {
      document.getElementById("expenseForm").reset();
      document.getElementById("inputTanggal").valueAsDate = new Date();
      const user = getCurrentUser();
      if (user && globalPeserta.includes(user)) document.getElementById("inputPembayar").value = user;
      document.querySelector("#expenseForm button[type='submit']").innerText = "Simpan Data";
    }
    onKategoriChange();
  } else {
    editRowId = null; // Reset jika form ditutup manual
  }
}

function selectAllPeserta() {
  const checkboxes = document.querySelectorAll('input[name="pesertaCheck"]');
  const allChecked = Array.from(checkboxes).every(cb => cb.checked);
  checkboxes.forEach(cb => cb.checked = !allChecked);
}


// ==========================================
// ZONA 2C: TERAPKAN KONFIGURASI (config.js)
// ==========================================
function applyConfig() {
  document.title = DOLAN_CONFIG.appTitle;
  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el && txt) el.innerText = txt;
  };
  setTxt("appHeaderTitle", DOLAN_CONFIG.appHeaderTitle);
  setTxt("loginTitle", DOLAN_CONFIG.loginTitle);
  setTxt("loginDescription", DOLAN_CONFIG.loginDescription);
  setTxt("loginSubmitBtn", DOLAN_CONFIG.loginButton);
  setTxt("tabBtnRincian", DOLAN_CONFIG.tabRincian);
  setTxt("tabBtnTransfer", DOLAN_CONFIG.tabTransfer);
  setTxt("tabBtnRundown", DOLAN_CONFIG.tabRundown);
  setTxt("rundownTitle", DOLAN_CONFIG.rundownTitle);
  setTxt("rundownSubtitle", DOLAN_CONFIG.rundownSubtitle);

  populateCategories();

  if (DOLAN_CONFIG.primaryColor) {
    document.documentElement.style.setProperty("--warna-utama", DOLAN_CONFIG.primaryColor);
  }
  if (DOLAN_CONFIG.backgroundColor) {
    document.documentElement.style.setProperty("--warna-latar", DOLAN_CONFIG.backgroundColor);
  }
}

function applyDynamicManifest() {
  const c = DOLAN_CONFIG;
  const baseUrl = window.location.href;
  
  const manifest = {
    name: c.appTitle || "Aplikasi",
    short_name: c.shortName || c.appTitle || "App",
    description: c.description || "Aplikasi catatan",
    start_url: new URL("./index.html", baseUrl).href,
    scope: new URL("./", baseUrl).href,
    display: "standalone",
    orientation: "portrait",
    background_color: c.backgroundColor || "#f1f5f9",
    theme_color: c.primaryColor || "#2563eb",
    lang: "id",
    icons: [
      { "src": new URL("assets/android-chrome-192x192.png", baseUrl).href, "sizes": "192x192", "type": "image/png", "purpose": "any" },
      { "src": new URL("assets/android-chrome-192x192.png", baseUrl).href, "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
      { "src": new URL("assets/android-chrome-512x512.png", baseUrl).href, "sizes": "512x512", "type": "image/png", "purpose": "any" },
      { "src": new URL("assets/android-chrome-512x512.png", baseUrl).href, "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
    ]
  };

  const blob = new Blob([JSON.stringify(manifest)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  let link = document.querySelector('link[rel="manifest"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "manifest";
    document.head.appendChild(link);
  }
  link.href = url;

  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = c.primaryColor || "#2563eb";
}

function populateCategories() {
  const sel = document.getElementById("inputKategori");
  if (!sel || !Array.isArray(DOLAN_CONFIG.categories)) return;

  sel.innerHTML = DOLAN_CONFIG.categories
    .map(c => `<option value="${escapeHtml(c.value)}">${escapeHtml(c.label)}</option>`)
    .join("");

  if (DOLAN_CONFIG.defaultCategory &&
      DOLAN_CONFIG.categories.some(c => c.value === DOLAN_CONFIG.defaultCategory)) {
    sel.value = DOLAN_CONFIG.defaultCategory;
  }
}


// ==========================================
// ZONA 2D: BANNER & UI MODE OFFLINE
// ==========================================
function showOfflineBanner(ts) {
  let el = document.getElementById("offlineBanner");
  if (!el) {
    el = document.createElement("div");
    el.id = "offlineBanner";
    el.className = "fixed top-0 left-0 right-0 z-[100] bg-amber-100 border-b border-amber-300 text-amber-800 text-xs px-4 py-2 text-center shadow-sm";
    document.body.prepend(el);
  }
  const d = ts ? new Date(ts) : null;
  const waktu = d ? d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) : "";
  el.innerText = waktu
    ? `Sedang Offline — menampilkan data terakhir dari ${waktu}. Perubahan tidak akan tersimpan.`
    : "Sedang Offline — menampilkan data terakhir yang tersimpan.";
}

function hideOfflineBanner() {
  const el = document.getElementById("offlineBanner");
  if (el) el.remove();
}

function setOfflineUI(isOffline) {
  const btnExpense = document.getElementById("btnToggleForm");
  const btnRundown = document.getElementById("btnToggleRundownForm");
  const tagExpense = document.getElementById("offlineTagExpense");
  const tagRundown = document.getElementById("offlineTagRundown");

  if (btnExpense) btnExpense.classList.toggle("hidden", isOffline);
  if (btnRundown) btnRundown.classList.toggle("hidden", isOffline);
  if (tagExpense) tagExpense.classList.toggle("hidden", !isOffline);
  if (tagRundown) tagRundown.classList.toggle("hidden", !isOffline);

  if (isOffline) {
    const formSec = document.getElementById("formSection");
    if (formSec && !formSec.classList.contains("hidden")) formSec.classList.add("hidden");
    closeRundownForm();
  }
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
    // Menggunakan evaluateMath agar support input 40000 + 5000
    const val = evaluateMath(inp.value);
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

function refreshViews(name) {
  const sig = globalPeserta.join("|");
  if (sig !== lastPesertaSig) {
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
  document.getElementById("formSection").classList.add("hidden");
  closeRundownForm();
  showGate();
}


// ==========================================
// ZONA 3: KOMUNIKASI API
// ==========================================
let isFetching = false;
let pendingReload = null;
let lastDataSig = "";

async function loadData(silent = false) {
  if (isFetching) {
    pendingReload = { silent: silent && (pendingReload ? pendingReload.silent : true) };
    return;
  }
  isFetching = true;

  const loadingEl = document.getElementById("loading");
  const tableEl = document.getElementById("tableContainer");

  if (!silent) {
    loadingEl.innerText = "Mengambil data terbaru dari Google Sheets...";
    loadingEl.classList.remove("hidden");
    tableEl.classList.add("hidden");
  }

  try {
    const res = await fetch(API_URL);
    const data = await res.json();

    if (silent && pendingTransferUpdates > 0) return;

    const sig = JSON.stringify([data.peserta, data.pengeluaran, data.rundown, data.transfer]);
    const appTampil = !document.getElementById("appContent").classList.contains("hidden");
    const tidakBerubah = silent && appTampil && sig === lastDataSig;
    lastDataSig = sig;

    hideOfflineBanner();
    setOfflineUI(false);

    if (!tidakBerubah) {
      globalPeserta = data.peserta || [];
      globalPengeluaran = data.pengeluaran || [];
      globalRundown = data.rundown || [];
      globalTransfer = data.transfer || [];

      try {
        localStorage.setItem(OFFLINE_DATA_KEY, JSON.stringify({
          peserta: globalPeserta,
          pengeluaran: globalPengeluaran,
          rundown: globalRundown,
          transfer: globalTransfer,
          ts: Date.now()
        }));
      } catch (e) {}

      const savedUser = getCurrentUser();
      if (savedUser && globalPeserta.includes(savedUser)) {
        if (appTampil && shownUser === savedUser) refreshViews(savedUser);
        else enterAs(savedUser);
      } else {
        setCurrentUser(null);
        shownUser = null;
        showGate();
      }

      loadingEl.classList.add("hidden");
      tableEl.classList.remove("hidden");
    }
  } catch (err) {
    if (navigator.onLine) console.error(err);

    let offline = null;
    try {
      const raw = localStorage.getItem(OFFLINE_DATA_KEY);
      if (raw) offline = JSON.parse(raw);
    } catch (e) {}

    if (offline && Array.isArray(offline.peserta) && offline.peserta.length > 0) {
      globalPeserta = offline.peserta;
      globalPengeluaran = offline.pengeluaran || [];
      globalRundown = offline.rundown || [];
      globalTransfer = offline.transfer || [];

      const savedUser = getCurrentUser();
      const appTampil = !document.getElementById("appContent").classList.contains("hidden");
      if (savedUser && globalPeserta.includes(savedUser)) {
        if (appTampil && shownUser === savedUser) refreshViews(savedUser);
        else enterAs(savedUser);
      } else {
        showGate();
      }

      loadingEl.classList.add("hidden");
      tableEl.classList.remove("hidden");
      showOfflineBanner(offline.ts);
      setOfflineUI(true);
    } else {
      if (!silent) {
        const pesan = navigator.onLine
          ? "Gagal memuat data. Pastikan URL API sudah benar."
          : "Kamu sedang offline dan belum ada data tersimpan. Sambungkan internet sekali untuk memuat data awal.";
        loadingEl.innerText = pesan;
        document.getElementById("loginLoading").innerText = pesan;
      }
      setOfflineUI(!navigator.onLine);
    }
  } finally {
    isFetching = false;
    if (pendingReload) {
      const p = pendingReload;
      pendingReload = null;
      loadData(p.silent);
    }
  }
}

const AUTO_REFRESH_MS = DOLAN_CONFIG.autoRefreshMs || 20000;
let lastAutoRefresh = 0;

function autoRefresh() {
  if (document.hidden) return;
  if (isFetching) return;
  if (document.getElementById("appContent").classList.contains("hidden")) return;
  const btn = document.getElementById("btnSubmit");
  if (btn && btn.disabled) return;
  if (pendingTransferUpdates > 0) return;
  lastAutoRefresh = Date.now();
  loadData(true);
}

setInterval(autoRefresh, AUTO_REFRESH_MS);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - lastAutoRefresh > 5000) autoRefresh();
});

window.addEventListener("online", () => {
  hideOfflineBanner();
  setOfflineUI(false);
  autoRefresh();
});

window.addEventListener("offline", () => {
  let ts = null;
  try {
    const raw = localStorage.getItem(OFFLINE_DATA_KEY);
    if (raw) ts = JSON.parse(raw).ts || null;
  } catch (e) {}
  showOfflineBanner(ts);
  setOfflineUI(true);
});

document.getElementById("expenseForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  let nominalFinal = 0;
  let pesertaFinalString = "";

  if (currentSplitMode === "makan") {
    const hasil = getHasilKalkulasiMakan();
    if (hasil.list.length === 0 || hasil.total <= 0) {
      alert("Isi nominal makanan minimal untuk 1 orang.");
      return;
    }
    nominalFinal = hasil.total;
    pesertaFinalString = hasil.list.map(item => `${item.nama}: ${item.jumlah}`).join(", ");
  } else {
    const checkedBoxes = document.querySelectorAll('input[name="pesertaCheck"]:checked');
    const selectedPeserta = Array.from(checkedBoxes).map(cb => cb.value);

    if (selectedPeserta.length === 0) {
      alert("Pilih minimal 1 orang peserta yang ikut menanggung biaya ini.");
      return;
    }
    nominalFinal = Number(document.getElementById("inputNominal").value) || 0;
    pesertaFinalString = selectedPeserta.join(", ");
  }

  const btnSubmit = document.getElementById("btnSubmit");
  btnSubmit.disabled = true;
  btnSubmit.innerText = "Menyimpan...";

  const payload = {
    action: editRowId ? "update" : "create",
    _row: editRowId ? Number(editRowId) : undefined,
    Tanggal: document.getElementById("inputTanggal").value,
    Item: document.getElementById("inputItem").value,
    Kategori: document.getElementById("inputKategori").value,
    Nominal: nominalFinal,
    Pembayar: document.getElementById("inputPembayar").value,
    Peserta: pesertaFinalString,
    Lunas: document.getElementById("inputLunas").checked ? "y" : "n",
    Traktir: document.getElementById("inputTraktir").checked ? "y" : "n"
  };

  try {
    await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    editRowId = null; // Reset setelah simpan/update
    document.getElementById("expenseForm").reset();
    document.getElementById("inputTanggal").valueAsDate = new Date();
    const userSaatIni = getCurrentUser();
    if (userSaatIni && globalPeserta.includes(userSaatIni)) {
      document.getElementById("inputPembayar").value = userSaatIni;
    }
    document.getElementById("biayaLainWrapper").classList.add("hidden");
    setSplitMode("rata");
    toggleForm();
    await loadData();
  } catch (err) {
    alert("Terjadi kesalahan saat menyimpan data. Cek koneksi internet kamu.");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = "Simpan Data";
  }
});


// ==========================================
// ZONA 4: RENDER TAMPILAN
// ==========================================
function setupPeopleUI() {
  const pembayarSelect = document.getElementById("inputPembayar");
  const checkboxContainer = document.getElementById("checkboxPesertaContainer");
  const makanContainer = document.getElementById("makanInputsContainer");
  const user = getCurrentUser();

  pembayarSelect.innerHTML = '<option value="">-- Pilih yang membayar --</option>';
  checkboxContainer.innerHTML = "";
  if (makanContainer) makanContainer.innerHTML = "";

  globalPeserta.forEach(nama => {
    const optBayar = document.createElement("option");
    optBayar.value = nama;
    optBayar.innerText = nama;
    pembayarSelect.appendChild(optBayar);

    const label = document.createElement("label");
    label.className = "flex items-center space-x-2 text-sm text-slate-700 cursor-pointer";
    label.innerHTML = `
      <input type="checkbox" name="pesertaCheck" value="${nama}" class="rounded text-blue-600 focus:ring-blue-500">
      <span>${nama}</span>
    `;
    checkboxContainer.appendChild(label);

    if (makanContainer) {
      const rowDiv = document.createElement("div");
      rowDiv.className = "flex items-center justify-between gap-3 bg-white px-3 py-2 rounded-lg border border-slate-200";
      rowDiv.innerHTML = `
        <span class="text-sm font-medium text-slate-700">${escapeHtml(nama)}</span>
        <div class="relative w-36 sm:w-44">
          <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">Rp</span>
          <input type="text" inputmode="numeric" data-nama="${escapeHtml(nama)}" oninput="hitungPreviewMakan()" placeholder="0 + 0" 
            class="makan-person-input w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-md text-sm text-right focus:outline-none focus:border-blue-500">
        </div>
      `;
      makanContainer.appendChild(rowDiv);
    }
  });

  if (user && globalPeserta.includes(user)) {
    pembayarSelect.value = user;
  }
}

function renderTable(highlightName) {
  const tbody = document.getElementById("expenseList");
  tbody.innerHTML = "";
  let grandTotal = 0;

  document.getElementById("totalLabel").innerText = "Total Pengeluaran Global";
  document.getElementById("amountColHeader").innerText = "Total";

  if (highlightName) {
    const personal = globalPengeluaran.reduce((s, r) => s + porsiOrang(r, highlightName), 0);
    document.getElementById("personalTotalAmount").innerText = formatRupiah(Math.round(personal));
  }

  if (globalPengeluaran.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-slate-400">Belum ada catatan pengeluaran.</td></tr>`;
    document.getElementById("totalAmount").innerText = "Rp 0";
    return;
  }

  const reversedData = [...globalPengeluaran].reverse();

  reversedData.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const detailPeserta = parsePesertaDetail(row);
    const pesertaList = detailPeserta.map(p => p.nama);
    const isCustomSplit = detailPeserta.some(p => p.custom !== null);
    const pembayar = String(row.Pembayar || "").trim();
    const lunas = isYes(row.Lunas);
    const traktir = isYes(row.Traktir);

    grandTotal += nominal;

    const isMine = highlightName && (pesertaList.includes(highlightName) || pembayar === highlightName);

    let catatan = "";
    if (traktir) {
      catatan = `<span class="text-amber-600 block sm:inline sm:ml-1">(Traktir oleh ${escapeHtml(pembayar)})</span>`;
    } else if (isCustomSplit) {
      catatan = `<span class="text-purple-600 block sm:inline sm:ml-1">(Beda per orang)</span>`;
    } else if (pesertaList.length > 1) {
      catatan = `<span class="text-blue-600 block sm:inline sm:ml-1">(Patungan ${pesertaList.length} org)</span>`;
    }

    const tampilanPeserta = isCustomSplit
      ? detailPeserta.map(p => `${p.nama} (${formatRupiah(p.custom)})`).join(", ")
      : pesertaList.join(", ");

    const penanda = (aktif, warna, label) => `
      <td class="py-3 px-1.5 text-center align-top" title="${label}: ${aktif ? "ya" : "tidak"}">
        ${aktif ? `<span class="font-bold ${warna}">&#10003;</span>` : `<span class="text-slate-300">&ndash;</span>`}
      </td>`;

    const tr = document.createElement("tr");
    tr.className = "transition " + (isMine ? "bg-blue-50 hover:bg-blue-100" : "hover:bg-slate-50");
    tr.innerHTML = `
      <td class="py-3 px-2 align-top">
        <div class="font-medium text-slate-800">
          <span class="text-[11px] font-normal text-slate-400 mr-1">${formatDate(row.Tanggal)}</span>
          ${escapeHtml(row.Item)}
          <span class="text-[11px] font-normal px-1.5 py-0.5 bg-slate-200 rounded text-slate-600 ml-1">${escapeHtml(row.Kategori)}</span>
          ${isMine ? '<span class="text-[10px] font-bold uppercase text-white bg-blue-500 px-1.5 py-0.5 rounded ml-1">Kamu</span>' : ""}
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Peserta: ${escapeHtml(tampilanPeserta)}
          ${catatan}
        </div>
      </td>
      <td class="py-3 px-2 text-slate-600 align-top whitespace-nowrap">${escapeHtml(row.Pembayar)}</td>
      <td class="py-3 px-2 text-right font-semibold text-slate-800 whitespace-nowrap align-top">${formatRupiah(nominal)}</td>
      ${penanda(lunas, "text-green-600", "Lunas")}
      ${penanda(traktir, "text-amber-600", "Traktir")}
      <td class="py-3 px-1.5 text-center align-top">
        <button onclick="editPengeluaran(${row._row})" class="text-blue-600 hover:text-blue-800 text-[11px] sm:text-xs font-medium block sm:inline">Edit</button>
        <button onclick="hapusPengeluaran(${row._row})" class="text-red-600 hover:text-red-800 text-[11px] sm:text-xs font-medium block sm:inline mt-0.5 sm:mt-0 sm:ml-2">Hapus</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("totalAmount").innerText = formatRupiah(grandTotal);
}

function editPengeluaran(rowNum) {
  const row = globalPengeluaran.find(r => Number(r._row) === Number(rowNum));
  if (!row) return;

  if (!confirm(`Yakin ingin mengedit pengeluaran "${row.Item}"?`)) return;

  editRowId = rowNum;
  const form = document.getElementById("expenseForm");
  
  document.getElementById("inputTanggal").value = row.Tanggal ? new Date(row.Tanggal).toISOString().split('T')[0] : "";
  document.getElementById("inputItem").value = row.Item || "";
  document.getElementById("inputKategori").value = row.Kategori || "Transport";
  document.getElementById("inputNominal").value = row.Nominal || 0;
  document.getElementById("inputPembayar").value = row.Pembayar || "";
  document.getElementById("inputLunas").checked = isYes(row.Lunas);
  document.getElementById("inputTraktir").checked = isYes(row.Traktir);

  document.querySelectorAll('input[name="pesertaCheck"]').forEach(cb => cb.checked = false);
  
  const detailPeserta = parsePesertaDetail(row);
  detailPeserta.forEach(p => {
    const cb = document.querySelector(`input[name="pesertaCheck"][value="${p.nama}"]`);
    if (cb) cb.checked = true;
  });

  document.querySelector("#expenseForm button[type='submit']").innerText = "Update Data";
  
  const sec = document.getElementById("formSection");
  sec.classList.remove("hidden");
  sec.scrollIntoView({ behavior: 'smooth' });
  onKategoriChange();
}

async function hapusPengeluaran(rowNum) {
  const row = globalPengeluaran.find(r => Number(r._row) === Number(rowNum));
  if (!row) return;

  if (!confirm(`Hapus pengeluaran "${row.Item}"? Data akan hilang permanen.`)) return;

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "delete", _row: Number(rowNum) })
    });
    const result = await res.json();
    if (result.status !== "success") throw new Error(result.message || "Gagal menghapus.");
    await loadData();
  } catch (err) {
    alert("Gagal menghapus data: " + err.message);
  }
}


// ==========================================
// ZONA 5: RUNDOWN
// ==========================================
function safeUrl(u) {
  const s = String(u || "").trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

function toMenit(jamStr) {
  const bagian = String(jamStr || "").split(":");
  if (bagian.length < 2) return null;
  return (Number(bagian[0]) * 60) + Number(bagian[1]);
}

function renderRundown() {
  const el = document.getElementById("rundownList");
  if (!el) return;

  if (!globalRundown || globalRundown.length === 0) {
    el.innerHTML = `<p class="text-center py-8 text-slate-400 text-sm">Belum ada rundown. Klik "+ Tambah Agenda" untuk mulai.</p>`;
    return;
  }

  const sorted = [...globalRundown].sort((a, b) =>
    String(a.mulai || "").localeCompare(String(b.mulai || ""))
  );

  el.innerHTML = sorted.map((r, idx) => {
    const mapsUrl = safeUrl(r.maps);
    const teksAgenda = r.agenda || r.tujuan || "-";

    const m1 = toMenit(r.mulai);
    const s1 = toMenit(r.selesai);
    const bentrok = (m1 !== null && s1 !== null) && sorted.some((lain, idxLain) => {
      if (idx === idxLain) return false;
      const m2 = toMenit(lain.mulai);
      const s2 = toMenit(lain.selesai);
      if (m2 === null || s2 === null) return false;
      return m1 < s2 && s1 > m2;
    });

    const cardStyle = bentrok 
      ? "bg-amber-50 border-amber-300" 
      : "bg-slate-50 border-slate-200";

    return `
      <div class="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-lg border ${cardStyle}">
        <div class="flex items-center gap-2 text-sm whitespace-nowrap shrink-0">
          <span class="font-bold ${bentrok ? "text-amber-700" : "text-blue-600"}">${escapeHtml(r.mulai || "--:--")}</span>
          <span class="text-slate-400">→</span>
          <span class="text-slate-600">${escapeHtml(r.selesai || "--:--")}</span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-medium text-slate-800 text-sm break-words">
            ${escapeHtml(teksAgenda)}
            ${bentrok ? `<span class="text-[10px] font-bold uppercase bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded ml-1">Waktu Bentrok</span>` : ""}
          </div>
          ${mapsUrl ? `<a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs text-blue-600 hover:underline">Buka di Maps ↗</a>` : ""}
        </div>
        <div class="flex gap-3 text-xs shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200">
          <button onclick="editRundown(${r._row})" class="text-blue-600 hover:underline font-medium">Edit</button>
          <button onclick="hapusRundown(${r._row})" class="text-red-600 hover:underline font-medium">Hapus</button>
        </div>
      </div>
    `;
  }).join("");
}

function openRundownForm() {
  resetRundownForm();
  const form = document.getElementById("rundownForm");
  if (form) form.classList.remove("hidden");
  const inputMulai = document.getElementById("rundownMulai");
  if (inputMulai) inputMulai.focus();
}

function closeRundownForm() {
  const form = document.getElementById("rundownForm");
  if (form) form.classList.add("hidden");
  resetRundownForm();
}

function resetRundownForm() {
  const elRow = document.getElementById("rundownRow");
  const elMulai = document.getElementById("rundownMulai");
  const elSelesai = document.getElementById("rundownSelesai");
  const elAgenda = document.getElementById("rundownAgenda");
  const elMaps = document.getElementById("rundownMaps");
  const elTitle = document.getElementById("rundownFormTitle");
  const elBtn = document.getElementById("btnRundownSubmit");

  if (elRow) elRow.value = "";
  if (elMulai) elMulai.value = "";
  if (elSelesai) elSelesai.value = "";
  if (elAgenda) elAgenda.value = "";
  if (elMaps) elMaps.value = "";
  if (elTitle) elTitle.innerText = "Tambah Agenda Baru";
  if (elBtn) elBtn.innerText = "Simpan Agenda";
}

function editRundown(rowNum) {
  const item = globalRundown.find(r => Number(r._row) === Number(rowNum));
  if (!item) return;

  document.getElementById("rundownRow").value = item._row;
  document.getElementById("rundownMulai").value = item.mulai || "";
  document.getElementById("rundownSelesai").value = item.selesai || "";
  document.getElementById("rundownAgenda").value = item.agenda || item.tujuan || "";
  document.getElementById("rundownMaps").value = item.maps || "";
  document.getElementById("rundownFormTitle").innerText = "Edit Agenda";
  document.getElementById("btnRundownSubmit").innerText = "Update Agenda";

  document.getElementById("rundownForm").classList.remove("hidden");
  document.getElementById("rundownAgenda").focus();
}

async function hapusRundown(rowNum) {
  const item = globalRundown.find(r => Number(r._row) === Number(rowNum));
  if (!item) return;
  const teksAgenda = item.agenda || item.tujuan || "agenda ini";
  if (!confirm(`Hapus "${teksAgenda}" dari rundown?`)) return;

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "deleteRundown", _row: Number(rowNum) })
    });
    const result = await res.json();
    if (result.status !== "success") throw new Error(result.message || "Gagal menghapus.");
    await loadData(true);
  } catch (err) {
    alert("Gagal menghapus rundown: " + err.message);
  }
}

async function submitRundownForm(e) {
  e.preventDefault();
  const btn = document.getElementById("btnRundownSubmit");
  const rowNum = document.getElementById("rundownRow").value;

  const payload = {
    action: rowNum ? "updateRundown" : "addRundown",
    _row: rowNum ? Number(rowNum) : undefined,
    mulai: document.getElementById("rundownMulai").value,
    selesai: document.getElementById("rundownSelesai").value,
    agenda: document.getElementById("rundownAgenda").value.trim(),
    maps: document.getElementById("rundownMaps").value.trim()
  };

  btn.disabled = true;
  btn.innerText = "Menyimpan...";

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    const result = await res.json();
    if (result.status !== "success") throw new Error(result.message || "Gagal menyimpan.");

    closeRundownForm();
    await loadData(true);
  } catch (err) {
    alert("Gagal menyimpan rundown: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = rowNum ? "Update Agenda" : "Simpan Agenda";
  }
}


// ==========================================
// ZONA 6: REKAP TRANSFER
// ==========================================
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function switchTab(tab) {
  const tabs = ["rincian", "transfer", "rundown"];
  tabs.forEach(t => {
    const key = t.charAt(0).toUpperCase() + t.slice(1);
    const el = document.getElementById("tab" + key);
    const btn = document.getElementById("tabBtn" + key);
    if (el) el.classList.toggle("hidden", t !== tab);
    if (btn) btn.classList.toggle("tab-active", t === tab);
  });
}

function parsePesertaDetail(row) {
  const raw = String(row.Peserta || "");
  return raw.split(",").map(item => {
    const bagian = item.trim();
    if (!bagian) return null;
    if (bagian.includes(":")) {
      const [namaPart, nomPart] = bagian.split(":");
      return {
        nama: namaPart.trim(),
        custom: Number(nomPart.trim()) || 0
      };
    }
    return { nama: bagian, custom: null };
  }).filter(Boolean);
}

function parsePeserta(row) {
  return parsePesertaDetail(row).map(p => p.nama);
}

function porsiOrang(row, nama) {
  const nominal = Number(row.Nominal) || 0;
  const pembayar = String(row.Pembayar || "").trim();
  if (isYes(row.Traktir)) return nama === pembayar ? nominal : 0;

  const details = parsePesertaDetail(row);
  if (details.length === 0) return 0;

  const found = details.find(d => d.nama === nama);
  if (!found) return 0;

  if (found.custom !== null) {
    return found.custom;
  }
  return nominal / details.length;
}

function hitungUtang() {
  const map = {};

  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pembayar = String(row.Pembayar || "").trim();
    const details = parsePesertaDetail(row);
    if (!nominal || !pembayar || details.length === 0) return;
    if (isYes(row.Lunas) || isYes(row.Traktir)) return;

    details.forEach(d => {
      if (d.nama === pembayar) return;
      const porsi = d.custom !== null ? Math.round(d.custom) : Math.round(nominal / details.length);
      if (porsi <= 0) return;

      const key = d.nama + "\u0000" + pembayar;
      if (!map[key]) map[key] = { dari: d.nama, ke: pembayar, items: [], total: 0 };
      map[key].items.push({ item: String(row.Item || "-"), jumlah: porsi });
      map[key].total += porsi;
    });
  });

  return Object.values(map);
}

function hitungPorsiPribadi() {
  const porsiMap = {};
  globalPeserta.forEach(n => porsiMap[n] = 0);

  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    if (!nominal) return;
    const pembayar = String(row.Pembayar || "").trim();
    const names = new Set([...parsePeserta(row), pembayar].filter(Boolean));
    names.forEach(n => porsiMap[n] = (porsiMap[n] || 0) + porsiOrang(row, n));
  });

  Object.keys(porsiMap).forEach(n => porsiMap[n] = Math.round(porsiMap[n]));
  return porsiMap;
}

const openSections = {};

let pendingTransferUpdates = 0;

function getTransferRecord(dari, ke) {
  return globalTransfer.find(r => r.dari === dari && r.ke === ke) || null;
}

function statusTransfer(g) {
  const rec = getTransferRecord(g.dari, g.ke);
  const cocok = !!rec && Number(rec.jumlah) === g.total;
  return {
    sudahTF: cocok && isYes(rec.sudahTF),
    sudahTerima: cocok && isYes(rec.sudahTerima),
    berubah: !!rec && !cocok && (isYes(rec.sudahTF) || isYes(rec.sudahTerima)),
    jumlahLama: rec ? Number(rec.jumlah) : 0
  };
}

function teksStatus(g, st) {
  if (st.sudahTF && st.sudahTerima) return { teks: "Selesai ✓ (sudah transfer dan sudah diterima)", warna: "text-green-600" };
  if (st.sudahTF) return { teks: `${g.dari} sudah transfer — menunggu ${g.ke} konfirmasi terima`, warna: "text-amber-600" };
  if (st.sudahTerima) return { teks: `${g.ke} menandai sudah menerima`, warna: "text-amber-600" };
  if (st.berubah) return { teks: `Jumlah berubah (sebelumnya ditandai ${formatRupiah(st.jumlahLama)}). Tandai ulang.`, warna: "text-amber-600" };
  return { teks: "Belum transfer", warna: "text-slate-400" };
}

function rincianBlock(namaLawan, g, warna, jenis, allowCheck) {
  const st = statusTransfer(g);
  const selesai = st.sudahTF && st.sudahTerima;
  const field = jenis === "keluar" ? "SudahTF" : "SudahTerima";
  const milikku = jenis === "keluar" ? st.sudahTF : st.sudahTerima;
  const labelCek = jenis === "keluar" ? "Sudah tf" : "Sudah terima";
  const info = teksStatus(g, st);

  const checkboxHtml = allowCheck ? `
    <label class="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer select-none">
      <input type="checkbox" class="tf-check rounded text-green-600 focus:ring-green-500"
        data-dari="${escapeHtml(g.dari)}" data-ke="${escapeHtml(g.ke)}" data-jumlah="${g.total}" data-field="${field}" ${milikku ? "checked" : ""}>
      <span>${labelCek}</span>
    </label>` : "";

  const rows = g.items.map(it => `
    <div class="flex justify-between gap-3 text-xs text-slate-500 py-0.5">
      <span>${escapeHtml(it.item)}</span>
      <span class="whitespace-nowrap">${formatRupiah(it.jumlah)}</span>
    </div>`).join("");

  return `
    <div class="tf-block py-3 ${selesai ? "tf-done" : ""}" data-done="${selesai ? 1 : 0}">
      <div class="flex items-center justify-between gap-3 mb-1">
        <div class="tf-name text-sm font-semibold text-slate-800">${escapeHtml(namaLawan)}</div>
        ${checkboxHtml}
      </div>
      <div class="tf-status text-xs mb-1 ${info.warna}">${escapeHtml(info.teks)}</div>
      ${rows}
      <div class="flex justify-between gap-3 text-sm font-bold mt-1.5 pt-1.5 border-t border-slate-100">
        <span class="text-slate-700">Total</span>
        <span class="${warna}">${formatRupiah(g.total)}</span>
      </div>
    </div>`;
}

function sectionBlock(nama, jenis, judul, groups, warna, allowCheck) {
  const skey = `${nama}|${jenis}`;
  const isOpen = openSections[skey] !== false;
  const total = groups.reduce((s, g) => s + g.total, 0);
  const rows = groups
    .map(g => rincianBlock(jenis === "keluar" ? g.ke : g.dari, g, warna, jenis, allowCheck))
    .join("");

  return `
    <details class="mt-4" data-skey="${escapeHtml(skey)}" ${isOpen ? "open" : ""}>
      <summary class="tf-summary flex items-center justify-between gap-3 cursor-pointer select-none">
        <span class="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
          <span class="tf-chevron">&#9656;</span>${judul}
        </span>
        <span class="text-xs text-slate-500">
          <span class="tf-progress"></span>
          <span class="font-bold text-sm text-slate-900 ml-1">${formatRupiah(total)}</span>
        </span>
      </summary>
      <div class="divide-y divide-slate-100 mt-1">${rows}</div>
    </details>`;
}

function personCard(nama, porsi, groups, allowCheck) {
  const keluar = groups.filter(g => g.dari === nama);
  const masuk = groups.filter(g => g.ke === nama);

  const border = keluar.length ? "border-red-200" : masuk.length ? "border-green-200" : "border-slate-200";

  // === HITUNG STATISTIK FINANSIAL TAMBAHAN ===
  let totalDibayar = 0;   // Berapa uang yang udah keluar (semua)
  let dibayarUnpaid = 0;  // Berapa uang yang udah keluar (khusus yang belum lunas/traktir)
  let bebanUnpaid = 0;    // Berapa jatah kita (khusus yang belum lunas/traktir)
  
  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    if (!nominal) return;
    
    const pembayar = String(row.Pembayar || "").trim();
    const lunas = isYes(row.Lunas);
    const traktir = isYes(row.Traktir);
    
    // 1. Total semua yang pernah kita bayar
    if (pembayar === nama) totalDibayar += nominal;
    
    // 2. Total untuk hitung status transfer (abaikan Lunas & Traktir)
    if (!lunas && !traktir) {
      if (pembayar === nama) dibayarUnpaid += nominal;
      bebanUnpaid += porsiOrang(row, nama);
    }
  });
  
  const saldo = Math.round(dibayarUnpaid - bebanUnpaid);
  const totalDibayarRound = Math.round(totalDibayar);
  
  // Tentukan teks dan warna status
  let statusTeks, statusWarna;
  if (saldo > 0) {
    statusTeks = `Terima ${formatRupiah(saldo)}`;
    statusWarna = "text-green-600"; // Hijau = masih ada yang harus transfer ke kita
  } else if (saldo < 0) {
    statusTeks = `Bayar ${formatRupiah(Math.abs(saldo))}`;
    statusWarna = "text-red-600"; // Merah = kita masih ada utang
  } else {
    statusTeks = "Lunas ✓";
    statusWarna = "text-slate-500"; // Abu-abu = sudah beres
  }

  let body = "";
  if (keluar.length) body += sectionBlock(nama, "keluar", "Transfer ke :", keluar, "text-red-600", allowCheck);
  if (masuk.length) body += sectionBlock(nama, "masuk", "Terima dari :", masuk, "text-green-600", allowCheck);
  if (!keluar.length && !masuk.length) {
    body = `<p class="mt-4 text-sm text-slate-400">Tidak ada transfer.</p>`;
  }

  return `
    <div class="bg-white p-6 rounded-xl shadow-sm border ${border}">
      
      <!-- Header: Nama & Total Beban Pribadi -->
      <div class="flex items-start justify-between gap-3">
        <h2 class="text-base font-bold text-slate-900">${escapeHtml(nama)}</h2>
        <div class="text-right">
          <div class="text-[11px] font-semibold uppercase text-slate-500">Total pengeluaran pribadi</div>
          <div class="text-lg font-bold text-blue-600">${formatRupiah(porsi)}</div>
        </div>
      </div>
      
      <!-- Kotak Ringkasan Finansial (BARU) -->
      <div class="grid grid-cols-2 gap-2 mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
        <div>
          <div class="text-[10px] font-semibold uppercase text-slate-500">💸 Total dibayar</div>
          <div class="text-sm font-bold text-slate-800">${formatRupiah(totalDibayarRound)}</div>
        </div>
        <div>
          <div class="text-[10px] font-semibold uppercase text-slate-500">📊 Status transfer</div>
          <div class="text-sm font-bold ${statusWarna}">${statusTeks}</div>
        </div>
      </div>
      
      <!-- List Transfer -->
      ${body}
    </div>`;
}

function refreshProgress() {
  document.querySelectorAll("#transferSummary details[data-skey]").forEach(d => {
    const el = d.querySelector(".tf-progress");
    if (!el) return;
    const blocks = d.querySelectorAll(".tf-block");
    const done = Array.from(blocks).filter(b => b.dataset.done === "1").length;
    const semua = blocks.length > 0 && done === blocks.length;
    el.textContent = semua ? "Semua selesai ✓" : `${done}/${blocks.length} selesai`;
    el.classList.toggle("text-green-600", semua);
    el.classList.toggle("font-semibold", semua);
  });
}

function renderTransfer() {
  const me = getCurrentUser();
  if (!me) return;

  const summary = document.getElementById("transferSummary");
  const porsiMap = hitungPorsiPribadi();
  const groups = hitungUtang();

  renderTidakDihitung();

  const lain = Object.keys(porsiMap).filter(n => n !== me).sort();
  const names = showAllTransfer ? [me, ...lain] : [me];

  summary.innerHTML = names
    .map(n => personCard(n, porsiMap[n] || 0, groups, n === me))
    .join("");
  refreshProgress();

  document.getElementById("currentUserTransferLabel").innerText =
    showAllTransfer ? "Semua orang (centang hanya di kartumu)" : me;

  const btn = document.getElementById("btnToggleShowAllTransfer");
  if (btn) {
    btn.innerText = showAllTransfer ? "Sembunyikan orang lain" : "Lihat semua orang";
  }
}

function toggleShowAllTransfer() {
  showAllTransfer = !showAllTransfer;
  renderTransfer();
}

document.getElementById("transferSummary").addEventListener("change", async (e) => {
  const cb = e.target;
  if (!cb.classList || !cb.classList.contains("tf-check")) return;

  const me = getCurrentUser();
  if (!me) return;

  const dari = cb.dataset.dari;
  const ke = cb.dataset.ke;
  const field = cb.dataset.field;
  const jumlah = Number(cb.dataset.jumlah);
  const nilai = cb.checked ? "y" : "n";

  const idx = globalTransfer.findIndex(r => r.dari === dari && r.ke === ke);
  const lama = idx >= 0 ? JSON.parse(JSON.stringify(globalTransfer[idx])) : null;

  let rec = idx >= 0 ? globalTransfer[idx] : null;
  if (!rec) {
    rec = { dari, ke, jumlah, sudahTF: "n", sudahTerima: "n", tfOleh: "", terimaOleh: "" };
    globalTransfer.push(rec);
  }
  if (Number(rec.jumlah) !== jumlah) {
    rec.jumlah = jumlah;
    rec.sudahTF = "n"; rec.sudahTerima = "n"; rec.tfOleh = ""; rec.terimaOleh = "";
  }
  if (field === "SudahTF") { rec.sudahTF = nilai; rec.tfOleh = cb.checked ? me : ""; }
  else { rec.sudahTerima = nilai; rec.terimaOleh = cb.checked ? me : ""; }
  renderTransfer();

  pendingTransferUpdates++;
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "setTransfer", dari, ke, jumlah, field, value: nilai, oleh: me })
    });
    const hasil = await res.json();
    if (hasil.status !== "success") throw new Error(hasil.message || "Gagal menyimpan.");
  } catch (err) {
    const i2 = globalTransfer.findIndex(r => r.dari === dari && r.ke === ke);
    if (lama) { if (i2 >= 0) globalTransfer[i2] = lama; else globalTransfer.push(lama); }
    else if (i2 >= 0) globalTransfer.splice(i2, 1);
    renderTransfer();
    alert("Gagal menyimpan status transfer: " + err.message);
  } finally {
    pendingTransferUpdates--;
    if (pendingTransferUpdates === 0) loadData(true);
  }
});

document.getElementById("tabTransfer").addEventListener("toggle", (e) => {
  const d = e.target;
  if (d && d.dataset && d.dataset.skey) openSections[d.dataset.skey] = d.open;
}, true);


// ---------- LUNAS & TRAKTIR ----------
function isYes(v) {
  if (v === true) return true;
  return ["y", "ya", "yes", "true", "1"].includes(String(v === undefined || v === null ? "" : v).trim().toLowerCase());
}

function renderTidakDihitung() {
  const el = document.getElementById("lunasSection");
  const list = globalPengeluaran.filter(r => isYes(r.Lunas) || isYes(r.Traktir));
  if (list.length === 0) { el.innerHTML = ""; return; }

  const isOpen = openSections["__tidakDihitung"] === true;
  const total = list.reduce((s, r) => s + (Number(r.Nominal) || 0), 0);
  const badge = (teks, warna) => `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded ${warna} ml-1">${teks}</span>`;

  const rows = [...list].reverse().map(r => `
    <div class="flex justify-between gap-3 py-2 text-sm">
      <div class="text-slate-700">
        ${escapeHtml(r.Item)}
        ${isYes(r.Lunas) ? badge("Lunas", "bg-green-100 text-green-700") : ""}
        ${isYes(r.Traktir) ? badge("Traktir", "bg-amber-100 text-amber-700") : ""}
        <div class="text-xs text-slate-400">Dibayar ${escapeHtml(r.Pembayar)}</div>
      </div>
      <div class="text-slate-500 whitespace-nowrap">${formatRupiah(Number(r.Nominal) || 0)}</div>
    </div>`).join("");

  el.innerHTML = `
    <details class="bg-white p-6 rounded-xl shadow-sm border border-slate-200" data-skey="__tidakDihitung" ${isOpen ? "open" : ""}>
      <summary class="tf-summary flex items-center justify-between gap-3 cursor-pointer select-none">
        <span class="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
          <span class="tf-chevron">&#9656;</span>Sudah lunas sebelum pergi/ditraktir (${list.length})
        </span>
        <span class="text-sm font-bold text-slate-900">${formatRupiah(total)}</span>
      </summary>
      <p class="text-xs text-slate-400 mt-2">Sudah lunas atau ditraktir. Tetap masuk total pengeluaran global.</p>
      <div class="divide-y divide-slate-100 mt-1">${rows}</div>
    </details>`;
}


// ==========================================
// ZONA 7: PWA INSTALL POPUP
// ==========================================
let deferredPrompt = null;
const INSTALL_HIDE_KEY = "dolan_hide_install_popup";

function isAppInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (!localStorage.getItem(INSTALL_HIDE_KEY) && !isAppInstalled()) {
    setTimeout(showInstallPopup, 3000);
  }
});

function showInstallPopup() {
  if (isAppInstalled()) return;
  const popup = document.getElementById("installPopup");
  if (!popup) return;
  
  if (isIOS) {
    document.getElementById("installBtnWrapper").classList.add("hidden");
    document.getElementById("iosGuide").classList.remove("hidden");
    document.getElementById("installTitle").innerText = "Install di iPhone";
  } else {
    document.getElementById("installBtnWrapper").classList.remove("hidden");
    document.getElementById("iosGuide").classList.add("hidden");
  }
  popup.classList.remove("hidden");
}

async function triggerInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') {
    closeInstallPopup();
  }
  deferredPrompt = null;
}

function closeInstallPopup() {
  document.getElementById("installPopup").classList.add("hidden");
  localStorage.setItem(INSTALL_HIDE_KEY, Date.now().toString()); 
}

window.addEventListener('appinstalled', () => {
  closeInstallPopup();
  deferredPrompt = null;
});

if (isIOS && !isAppInstalled()) {
  const hideTime = localStorage.getItem(INSTALL_HIDE_KEY);
  const isExpired = hideTime ? (Date.now() - Number(hideTime) > 7 * 24 * 60 * 60 * 1000) : true;
  if (isExpired) {
    setTimeout(showInstallPopup, 5000); 
  }
}
