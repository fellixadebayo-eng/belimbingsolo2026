// =========================================================================
// app.js - Logika Utama Aplikasi Catatan Pengeluaran & Rundown
// Terintegrasi penuh dengan index.html dan config.js
// =========================================================================

// State Global
let currentUser = localStorage.getItem("dolan_current_user") || "";
let globalPeserta = [];
let globalPengeluaran = [];
let globalRundown = [];
let currentSplitMode = "rata"; // 'rata' atau 'makan'
let showAllTransfer = false;

// =========================================================================
// 1. INISIALISASI & UTILITY
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  initDarkMode();
  
  // Set tanggal hari ini secara default di form
  const inputTanggal = document.getElementById("inputTanggal");
  if (inputTanggal) inputTanggal.valueAsDate = new Date();

  // Cek apakah ada tab tersimpan (misal setelah submit/edit rundown)
  const savedTab = sessionStorage.getItem("activeTab");
  if (savedTab) {
    switchTab(savedTab);
    sessionStorage.removeItem("activeTab");
  } else if (typeof CONFIG !== "undefined" && CONFIG.TAB_DEFAULT) {
    switchTab(CONFIG.TAB_DEFAULT);
  }

  // Muat data awal dari Apps Script
  loadData();
});

const formatRupiah = (num) => {
  const locale = (typeof CONFIG !== "undefined" && CONFIG.KODE_LOKAL) ? CONFIG.KODE_LOKAL : "id-ID";
  const currency = (typeof CONFIG !== "undefined" && CONFIG.MATA_UANG) ? CONFIG.MATA_UANG : "IDR";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 0
  }).format(Math.round(num || 0));
};

const formatDate = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return isNaN(d) ? dateStr : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
};

function initDarkMode() {
  const isDark = localStorage.getItem("dolan_dark_mode") === "true";
  if (isDark) document.documentElement.classList.add("dark");
  updateDarkModeIcon(isDark);
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("dolan_dark_mode", isDark);
  updateDarkModeIcon(isDark);
}

function updateDarkModeIcon(isDark) {
  const btn = document.getElementById("btnDarkMode");
  if (btn) btn.innerText = isDark ? "☀️" : "🌙";
}

// =========================================================================
// 2. SISTEM LOGIN GATE (PILIH NAMA)
// =========================================================================
function checkLoginState() {
  const loginGate = document.getElementById("loginGate");
  const appContent = document.getElementById("appContent");

  if (currentUser && globalPeserta.includes(currentUser)) {
    loginGate.classList.add("hidden");
    appContent.classList.remove("hidden");
    document.getElementById("currentUserBadge").innerText = currentUser;
    document.getElementById("currentUserTransferLabel").innerText = currentUser;
    
    // Set default pembayar di form sesuai user yang login
    const pembayarSelect = document.getElementById("inputPembayar");
    if (pembayarSelect) pembayarSelect.value = currentUser;
    
    renderAllViews();
  } else {
    loginGate.classList.remove("hidden");
    appContent.classList.add("hidden");
  }
}

document.getElementById("loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const selectedName = document.getElementById("loginNameSelect").value;
  if (!selectedName) return;

  currentUser = selectedName;
  localStorage.setItem("dolan_current_user", currentUser);
  checkLoginState();
});

function logoutUser() {
  localStorage.removeItem("dolan_current_user");
  currentUser = "";
  document.getElementById("appContent").classList.add("hidden");
  document.getElementById("loginGate").classList.remove("hidden");
}

// =========================================================================
// 3. AMBIL DATA DARI GOOGLE APPS SCRIPT (GET)
// =========================================================================
async function loadData() {
  const loadingEl = document.getElementById("loading");
  const tableContainer = document.getElementById("tableContainer");
  
  if (loadingEl) loadingEl.classList.remove("hidden");
  if (tableContainer) tableContainer.classList.add("hidden");

  try {
    const res = await fetch(CONFIG.API_URL);
    const data = await res.json();

    globalPeserta = data.peserta || [];
    globalPengeluaran = data.pengeluaran || [];
    globalRundown = data.rundown || [];

    setupPeopleUI();

    // Tampilkan form login setelah nama selesai dimuat
    const loginLoading = document.getElementById("loginLoading");
    const loginForm = document.getElementById("loginForm");
    if (loginLoading) loginLoading.classList.add("hidden");
    if (loginForm) loginForm.classList.remove("hidden");

    checkLoginState();

    if (loadingEl) loadingEl.classList.add("hidden");
    if (tableContainer) tableContainer.classList.remove("hidden");
  } catch (err) {
    console.error("Error fetching data:", err);
    if (loadingEl) {
      loadingEl.innerText = "Gagal mengambil data. Pastikan URL API di config.js sudah benar.";
    }
    const loginLoading = document.getElementById("loginLoading");
    if (loginLoading) {
      loginLoading.innerText = "Gagal memuat daftar nama. Cek koneksi atau URL API.";
    }
  }
}

function setupPeopleUI() {
  const loginSelect = document.getElementById("loginNameSelect");
  const pembayarSelect = document.getElementById("inputPembayar");
  const checkboxContainer = document.getElementById("checkboxPesertaContainer");
  const makanContainer = document.getElementById("makanInputsContainer");

  if (loginSelect) loginSelect.innerHTML = '<option value="">-- Pilih namamu --</option>';
  if (pembayarSelect) pembayarSelect.innerHTML = '<option value="">-- Pilih yang membayar --</option>';
  if (checkboxContainer) checkboxContainer.innerHTML = "";
  if (makanContainer) makanContainer.innerHTML = "";

  globalPeserta.forEach((nama) => {
    // 1. Dropdown Login
    if (loginSelect) {
      const optLogin = document.createElement("option");
      optLogin.value = nama;
      optLogin.innerText = nama;
      loginSelect.appendChild(optLogin);
    }

    // 2. Dropdown Pembayar
    if (pembayarSelect) {
      const optBayar = document.createElement("option");
      optBayar.value = nama;
      optBayar.innerText = nama;
      pembayarSelect.appendChild(optBayar);
    }

    // 3. Checkbox Bagi Rata
    if (checkboxContainer) {
      const label = document.createElement("label");
      label.className = "flex items-center space-x-2 text-sm text-slate-700 cursor-pointer";
      label.innerHTML = `
        <input type="checkbox" name="pesertaCheck" value="${nama}" class="rounded text-blue-600 focus:ring-blue-500">
        <span>${nama}</span>
      `;
      checkboxContainer.appendChild(label);
    }

    // 4. Input Nominal per Orang (Mode Makan)
    if (makanContainer) {
      const rowDiv = document.createElement("div");
      rowDiv.className = "flex items-center justify-between gap-3 bg-white p-2 rounded-lg border border-slate-200";
      rowDiv.innerHTML = `
        <span class="text-sm font-medium text-slate-700 w-1/3 truncate">${nama}</span>
        <input type="number" data-makan-user="${nama}" oninput="hitungPreviewMakan()" 
          placeholder="0" min="0" 
          class="w-2/3 p-1.5 border border-slate-300 rounded text-sm text-right focus:outline-none focus:border-blue-500">
      `;
      makanContainer.appendChild(rowDiv);
    }
  });
}

function renderAllViews() {
  renderRincianTable();
  renderTransferRekap();
  renderRundownList();
}

// =========================================================================
// 4. NAVIGASI TAB & FORM PENGELUARAN
// =========================================================================
function switchTab(tabName) {
  const tabs = ["rincian", "transfer", "rundown"];
  tabs.forEach((t) => {
    const section = document.getElementById(`tab${t.charAt(0).toUpperCase() + t.slice(1)}`);
    const btn = document.getElementById(`tabBtn${t.charAt(0).toUpperCase() + t.slice(1)}`);
    
    if (section) section.classList.toggle("hidden", t !== tabName);
    if (btn) {
      if (t === tabName) {
        btn.classList.add("tab-active", "bg-white", "text-blue-600", "shadow-sm");
      } else {
        btn.classList.remove("tab-active", "bg-white", "text-blue-600", "shadow-sm");
      }
    }
  });
}

function toggleForm() {
  const form = document.getElementById("formSection");
  form.classList.toggle("hidden");
  if (!form.classList.contains("hidden") && currentUser) {
    document.getElementById("inputPembayar").value = currentUser;
  }
}

function onKategoriChange() {
  const kat = document.getElementById("inputKategori").value;
  if (kat === "Konsumsi") {
    setSplitMode("makan");
  }
}

function setSplitMode(mode) {
  currentSplitMode = mode;
  const btnRata = document.getElementById("btnModeRata");
  const btnMakan = document.getElementById("btnModeMakan");
  const rataSec = document.getElementById("rataSection");
  const makanSec = document.getElementById("makanSection");
  const nominalWrapper = document.getElementById("nominalWrapper");
  const inputNominal = document.getElementById("inputNominal");

  if (mode === "rata") {
    btnRata.className = "px-3 py-1 text-xs font-semibold rounded-md bg-white text-blue-600 shadow-sm transition";
    btnMakan.className = "px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900 transition";
    rataSec.classList.remove("hidden");
    makanSec.classList.add("hidden");
    nominalWrapper.classList.remove("hidden");
    inputNominal.required = true;
  } else {
    btnMakan.className = "px-3 py-1 text-xs font-semibold rounded-md bg-white text-blue-600 shadow-sm transition";
    btnRata.className = "px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900 transition";
    makanSec.classList.remove("hidden");
    rataSec.classList.add("hidden");
    nominalWrapper.classList.add("hidden");
    inputNominal.required = false;
    hitungPreviewMakan();
  }
}

function selectAllPeserta() {
  const checkboxes = document.querySelectorAll('input[name="pesertaCheck"]');
  const allChecked = Array.from(checkboxes).every((cb) => cb.checked);
  checkboxes.forEach((cb) => (cb.checked = !allChecked));
}

function toggleBiayaLain() {
  const checked = document.getElementById("checkBiayaLain").checked;
  const wrapper = document.getElementById("biayaLainWrapper");
  wrapper.classList.toggle("hidden", !checked);
  if (!checked) document.getElementById("inputBiayaLain").value = "";
  hitungPreviewMakan();
}

// Kalkulasi Real-time Mode Makan (Pesanan + PB1 + Service + Biaya Lain)
function calculateMakanBreakdown() {
  const inputs = document.querySelectorAll("input[data-makan-user]");
  const usePB1 = document.getElementById("checkPB1").checked;
  const useService = document.getElementById("checkService").checked;
  const useBiayaLain = document.getElementById("checkBiayaLain").checked;
  const biayaLainVal = useBiayaLain ? (Number(document.getElementById("inputBiayaLain").value) || 0) : 0;

  const pb1Rate = (typeof CONFIG !== "undefined" && CONFIG.PAJAK_PB1) ? CONFIG.PAJAK_PB1 : 0.10;
  const serviceRate = (typeof CONFIG !== "undefined" && CONFIG.BIAYA_SERVICE) ? CONFIG.BIAYA_SERVICE : 0.05;

  let activeEaters = [];
  let subtotalMakan = 0;

  inputs.forEach((inp) => {
    const val = Number(inp.value) || 0;
    if (val > 0) {
      activeEaters.push({ nama: inp.dataset.makanUser, base: val });
      subtotalMakan += val;
    }
  });

  const sharedBiayaLain = activeEaters.length > 0 ? (biayaLainVal / activeEaters.length) : 0;
  let grandTotal = 0;
  let rincianObj = {};

  activeEaters.forEach((person) => {
    const serviceCost = useService ? person.base * serviceRate : 0;
    // Umumnya PB1 10% dihitung dari (subtotal + service) atau subtotal; di sini dihitung proporsional
    const pb1Cost = usePB1 ? (person.base + serviceCost) * pb1Rate : 0;
    const totalPerson = Math.round(person.base + serviceCost + pb1Cost + sharedBiayaLain);
    
    rincianObj[person.nama] = totalPerson;
    grandTotal += totalPerson;
  });

  return { activeEaters, subtotalMakan, grandTotal, rincianObj };
}

function hitungPreviewMakan() {
  const { grandTotal, rincianObj } = calculateMakanBreakdown();
  document.getElementById("makanGrandTotal").innerText = formatRupiah(grandTotal);

  const entries = Object.entries(rincianObj);
  if (entries.length === 0) {
    document.getElementById("makanBreakdownText").innerText = "Masukkan nominal pesanan minimal 1 orang.";
  } else {
    document.getElementById("makanBreakdownText").innerText = entries
      .map(([nama, total]) => `${nama}: ${formatRupiah(total)}`)
      .join(" · ");
  }
}

// =========================================================================
// 5. SUBMIT DATA PENGELUARAN BARU (POST)
// =========================================================================
document.getElementById("expenseForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btnSubmit = document.getElementById("btnSubmit");
  const isLunas = document.getElementById("inputLunas").checked;
  const isTraktir = document.getElementById("inputTraktir").checked;
  const pembayar = document.getElementById("inputPembayar").value;

  let nominalFinal = 0;
  let pesertaString = "";
  let rincianJson = "";

  if (currentSplitMode === "rata") {
    const checkedBoxes = document.querySelectorAll('input[name="pesertaCheck"]:checked');
    const selectedPeserta = Array.from(checkedBoxes).map((cb) => cb.value);

    if (selectedPeserta.length === 0) {
      alert("Pilih minimal 1 orang peserta yang ikut patungan.");
      return;
    }

    nominalFinal = Number(document.getElementById("inputNominal").value) || 0;
    pesertaString = selectedPeserta.join(", ");
    
    // Simpan rincian bagi rata dalam format JSON agar konsisten saat dibaca
    const perPerson = nominalFinal / selectedPeserta.length;
    let mapRata = {};
    selectedPeserta.forEach((p) => (mapRata[p] = perPerson));
    rincianJson = JSON.stringify(mapRata);

  } else {
    const { activeEaters, grandTotal, rincianObj } = calculateMakanBreakdown();
    if (activeEaters.length === 0 || grandTotal <= 0) {
      alert("Masukkan nominal pesanan minimal untuk 1 orang.");
      return;
    }

    nominalFinal = grandTotal;
    pesertaString = activeEaters.map((a) => a.nama).join(", ");
    rincianJson = JSON.stringify(rincianObj);
  }

  btnSubmit.disabled = true;
  btnSubmit.innerText = "Menyimpan...";

  const payload = {
    action: "addPengeluaran",
    Tanggal: document.getElementById("inputTanggal").value,
    Item: document.getElementById("inputItem").value,
    Kategori: document.getElementById("inputKategori").value,
    Nominal: nominalFinal,
    Pembayar: pembayar,
    Peserta: pesertaString,
    Rincian: rincianJson,
    Lunas: isLunas ? "YA" : "TIDAK",
    Traktir: isTraktir ? "YA" : "TIDAK"
  };

  try {
    await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    document.getElementById("expenseForm").reset();
    document.getElementById("inputTanggal").valueAsDate = new Date();
    setSplitMode("rata");
    toggleForm();
    await loadData();
  } catch (err) {
    alert("Gagal menyimpan transaksi. Periksa koneksi internet kamu.");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = "Simpan Data";
  }
});

// =========================================================================
// 6. HELPER PARSING PORSI & RENDER TAB RINCIAN
// =========================================================================
function getRowShares(row) {
  const nominal = Number(row.Nominal) || 0;
  const pesertaList = String(row.Peserta || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  // Cek apakah kolom Rincian berisi JSON pembagian spesifik (mode makan)
  if (row.Rincian) {
    try {
      const parsed = typeof row.Rincian === "string" ? JSON.parse(row.Rincian) : row.Rincian;
      if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
        return parsed;
      }
    } catch (e) {
      // Fallback ke bagi rata jika bukan JSON valid
    }
  }

  let shares = {};
  if (pesertaList.length > 0) {
    const splitVal = nominal / pesertaList.length;
    pesertaList.forEach((p) => (shares[p] = splitVal));
  }
  return shares;
}

function renderRincianTable() {
  const tbody = document.getElementById("expenseList");
  if (!tbody) return;
  tbody.innerHTML = "";

  let globalTotal = 0;
  let personalTotal = 0;

  if (globalPengeluaran.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Belum ada catatan pengeluaran.</td></tr>';
    document.getElementById("totalAmount").innerText = "Rp 0";
    document.getElementById("personalTotalAmount").innerText = "Rp 0";
    return;
  }

  const reversedData = [...globalPengeluaran].reverse();

  reversedData.forEach((row) => {
    const nominal = Number(row.Nominal) || 0;
    const isLunas = String(row.Lunas || "").toUpperCase() === "YA" || row.Lunas === true;
    const isTraktir = String(row.Traktir || "").toUpperCase() === "YA" || row.Traktir === true;
    const shares = getRowShares(row);
    const pesertaList = Object.keys(shares);

    globalTotal += nominal;

    // Hitung beban personal user yang sedang login
    let userShare = 0;
    if (isTraktir) {
      // Jika ditraktir, yang nalangin (Pembayar) menanggung seluruh nominal
      userShare = row.Pembayar === currentUser ? nominal : 0;
    } else {
      userShare = Number(shares[currentUser]) || 0;
    }
    personalTotal += userShare;

    const isInvolved = pesertaList.includes(currentUser) || row.Pembayar === currentUser;
    const rowHighlight = isInvolved ? "bg-blue-50/70" : "hover:bg-slate-50";

    const tr = document.createElement("tr");
    tr.className = `${rowHighlight} transition`;
    tr.innerHTML = `
      <td class="py-3 px-2 whitespace-nowrap text-slate-500 align-top">${formatDate(row.Tanggal)}</td>
      <td class="py-3 px-2 align-top">
        <div class="font-medium text-slate-800">
          ${row.Item}
          <span class="text-[11px] font-normal px-1.5 py-0.5 bg-slate-200 rounded text-slate-600 ml-1">${row.Kategori}</span>
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Peserta: ${pesertaList.join(", ")}
          ${userShare > 0 && !isTraktir ? `<span class="text-blue-600 font-medium block sm:inline sm:ml-1">(Porsimu: ${formatRupiah(userShare)})</span>` : ""}
        </div>
      </td>
      <td class="py-3 px-2 text-slate-600 align-top whitespace-nowrap">${row.Pembayar}</td>
      <td class="py-3 px-2 text-center align-top">${isLunas ? "✅" : "-"}</td>
      <td class="py-3 px-2 text-center align-top">${isTraktir ? "🎁" : "-"}</td>
      <td class="py-3 px-2 text-right font-semibold text-slate-800 whitespace-nowrap align-top">${formatRupiah(nominal)}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("totalAmount").innerText = formatRupiah(globalTotal);
  document.getElementById("personalTotalAmount").innerText = formatRupiah(personalTotal);
}

// =========================================================================
// 7. REKAP TRANSFER (UTANG-PIUTANG PER ORANG)
// =========================================================================
function toggleShowAllTransfer() {
  showAllTransfer = !showAllTransfer;
  const btn = document.getElementById("btnToggleShowAllTransfer");
  btn.innerText = showAllTransfer ? "Tampilkan rincianku saja" : "Lihat semua orang";
  renderTransferRekap();
}

function renderTransferRekap() {
  const summaryContainer = document.getElementById("transferSummary");
  if (!summaryContainer) return;
  summaryContainer.innerHTML = "";

  // Matriks utang: debts[penghutang][penerima] = jumlah
  let debts = {};
  globalPeserta.forEach((p1) => {
    debts[p1] = {};
    globalPeserta.forEach((p2) => {
      debts[p1][p2] = 0;
    });
  });

  globalPengeluaran.forEach((row) => {
    const isLunas = String(row.Lunas || "").toUpperCase() === "YA" || row.Lunas === true;
    const isTraktir = String(row.Traktir || "").toUpperCase() === "YA" || row.Traktir === true;
    
    // Lewati transaksi yang sudah lunas atau ditraktir
    if (isLunas || isTraktir) return;

    const pembayar = row.Pembayar;
    const shares = getRowShares(row);

    Object.entries(shares).forEach(([peserta, amount]) => {
      if (peserta !== pembayar && debts[peserta] && debts[peserta][pembayar] !== undefined) {
        debts[peserta][pembayar] += Number(amount) || 0;
      }
    });
  });

  // Netting (saling potong utang dua arah antara A dan B)
  let transfers = [];
  for (let i = 0; i < globalPeserta.length; i++) {
    for (let j = i + 1; j < globalPeserta.length; j++) {
      const a = globalPeserta[i];
      const b = globalPeserta[j];
      const aOwesB = debts[a][b] - debts[b][a];

      if (aOwesB > 100) {
        transfers.push({ from: a, to: b, amount: aOwesB });
      } else if (aOwesB < -100) {
        transfers.push({ from: b, to: a, amount: Math.abs(aOwesB) });
      }
    }
  }

  const filteredTransfers = showAllTransfer
    ? transfers
    : transfers.filter((t) => t.from === currentUser || t.to === currentUser);

  if (filteredTransfers.length === 0) {
    summaryContainer.innerHTML = `
      <div class="bg-white p-6 rounded-xl shadow-sm border border-slate-200 text-center text-sm text-slate-500">
        Tidak ada tagihan transfer yang perlu diselesaikan.
      </div>`;
    return;
  }

  filteredTransfers.forEach((t) => {
    const isUserPaying = t.from === currentUser;
    const isUserReceiving = t.to === currentUser;
    const borderClass = isUserPaying ? "border-red-200 bg-red-50/30" : (isUserReceiving ? "border-emerald-200 bg-emerald-50/30" : "border-slate-200 bg-white");

    const card = document.createElement("div");
    card.className = `p-4 rounded-xl shadow-sm border ${borderClass} flex items-center justify-between gap-4`;
    card.innerHTML = `
      <div>
        <div class="text-sm text-slate-800">
          <b class="${isUserPaying ? "text-red-600" : ""}">${t.from}</b> 
          <span class="text-slate-400 mx-1">→ transfer ke →</span> 
          <b class="${isUserReceiving ? "text-emerald-600" : ""}">${t.to}</b>
        </div>
        <div class="text-xs text-slate-400 mt-0.5">
          ${isUserPaying ? "Kamu perlu transfer ke " + t.to : (isUserReceiving ? t.from + " perlu transfer ke kamu" : "Antar peserta")}
        </div>
      </div>
      <div class="text-base font-bold ${isUserPaying ? "text-red-600" : (isUserReceiving ? "text-emerald-600" : "text-slate-800")} whitespace-nowrap">
        ${formatRupiah(t.amount)}
      </div>
    `;
    summaryContainer.appendChild(card);
  });
}

// =========================================================================
// 8. TAB RUNDOWN (TAMBAH, EDIT, & AUTO-PERSIST TAB)
// =========================================================================
function openRundownForm(editData = null) {
  const form = document.getElementById("rundownForm");
  const title = document.getElementById("rundownFormTitle");
  form.classList.remove("hidden");

  if (editData) {
    title.innerText = "Edit Agenda";
    document.getElementById("rundownRow").value = editData.row || "";
    document.getElementById("rundownMulai").value = editData.Mulai || "";
    document.getElementById("rundownSelesai").value = editData.Selesai || "";
    document.getElementById("rundownAgenda").value = editData.Agenda || "";
    document.getElementById("rundownMaps").value = editData.Maps || "";
  } else {
    title.innerText = "Tambah Agenda Baru";
    form.reset();
    document.getElementById("rundownRow").value = "";
  }
}

function closeRundownForm() {
  const form = document.getElementById("rundownForm");
  form.reset();
  form.classList.add("hidden");
}

function renderRundownList() {
  const container = document.getElementById("rundownList");
  if (!container) return;
  container.innerHTML = "";

  if (globalRundown.length === 0) {
    container.innerHTML = '<div class="text-center py-6 text-sm text-slate-400">Belum ada agenda rundown.</div>';
    return;
  }

  globalRundown.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-3";
    
    const mapsLink = item.Maps 
      ? `<a href="${item.Maps}" target="_blank" rel="noopener" class="inline-flex items-center text-xs text-blue-600 hover:underline mt-1">📍 Buka Google Maps</a>` 
      : "";

    card.innerHTML = `
      <div class="flex items-start gap-3">
        <div class="bg-blue-100 text-blue-700 font-semibold text-xs px-2.5 py-1.5 rounded-md whitespace-nowrap">
          ${item.Mulai || "--:--"} - ${item.Selesai || "--:--"}
        </div>
        <div>
          <div class="font-semibold text-sm text-slate-800">${item.Agenda || "-"}</div>
          ${mapsLink}
        </div>
      </div>
      <button type="button" onclick='openRundownForm(${JSON.stringify({ ...item, row: item.row || idx + 2 })})' 
        class="text-xs text-slate-500 hover:text-blue-600 px-2 py-1 rounded hover:bg-slate-200 transition">
        Edit
      </button>
    `;
    container.appendChild(card);
  });
}

document.getElementById("rundownForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btnRundownSubmit");
  btn.disabled = true;
  btn.innerText = "Menyimpan...";

  const rowVal = document.getElementById("rundownRow").value;
  const payload = {
    action: rowVal ? "editRundown" : "addRundown",
    row: rowVal,
    Mulai: document.getElementById("rundownMulai").value,
    Selesai: document.getElementById("rundownSelesai").value,
    Agenda: document.getElementById("rundownAgenda").value,
    Maps: document.getElementById("rundownMaps").value
  };

  try {
    await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    closeRundownForm();
    // Simpan state tab rundown & muat ulang data langsung
    sessionStorage.setItem("activeTab", "rundown");
    await loadData();
    switchTab("rundown");
  } catch (err) {
    alert("Gagal menyimpan agenda rundown.");
  } finally {
    btn.disabled = false;
    btn.innerText = "Simpan Agenda";
  }
});
