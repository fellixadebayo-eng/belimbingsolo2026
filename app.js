// ==========================================
// ZONA 1: KONFIGURASI & STATE GLOBAL
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycby-DG3Bg0qZ3LcMi3cYSqEKRKhn_ME9PpOi9NqunChImcE3XbxQ1YGz1Ms3O2RI2MoF/exec";

const CURRENT_USER_KEY = "dolan_current_user_v1";
const GENERAL_CHECK = "General Check"; // nama khusus untuk audit (lihat semua)

let globalPeserta = [];
let globalPengeluaran = [];

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("inputTanggal").valueAsDate = new Date();

  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("loginNameSelect").value;
    if (!name) return;
    enterAs(name);
  });

  document.getElementById("personFilter").addEventListener("change", (e) => {
    const user = getCurrentUser();
    const highlight = (user && user !== GENERAL_CHECK) ? user : null;
    renderTable(e.target.value, highlight);
  });

  loadData();
});


// ==========================================
// ZONA 2: FUNGSI BANTUAN (HELPERS)
// ==========================================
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
  document.getElementById("formSection").classList.toggle("hidden");
}

function selectAllPeserta() {
  const checkboxes = document.querySelectorAll('input[name="pesertaCheck"]');
  const allChecked = Array.from(checkboxes).every(cb => cb.checked);
  checkboxes.forEach(cb => cb.checked = !allChecked);
}


// ==========================================
// ZONA 2B: LOGIN GATE (SIAPA YANG MASUK)
// ==========================================
function getCurrentUser() {
  try { return localStorage.getItem(CURRENT_USER_KEY) || null; } catch (e) { return null; }
}

function setCurrentUser(name) {
  try {
    if (name) localStorage.setItem(CURRENT_USER_KEY, name);
    else localStorage.removeItem(CURRENT_USER_KEY);
  } catch (e) { /* private mode / storage penuh */ }
}

function fillLoginDropdown() {
  const sel = document.getElementById("loginNameSelect");
  sel.innerHTML = '<option value="">-- Pilih namamu --</option>';

  const grpPeserta = document.createElement("optgroup");
  grpPeserta.label = "Peserta";
  globalPeserta.forEach(nama => {
    const opt = document.createElement("option");
    opt.value = nama;
    opt.innerText = nama;
    grpPeserta.appendChild(opt);
  });
  sel.appendChild(grpPeserta);

  const grpAudit = document.createElement("optgroup");
  grpAudit.label = "Audit (lihat semua)";
  const optAudit = document.createElement("option");
  optAudit.value = GENERAL_CHECK;
  optAudit.innerText = "🔍 General Check";
  grpAudit.appendChild(optAudit);
  sel.appendChild(grpAudit);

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
  const isAudit = name === GENERAL_CHECK;

  // Badge di header
  const badge = document.getElementById("currentUserBadge");
  if (isAudit) {
    badge.innerHTML = '<span class="bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-xs font-semibold mr-1">AUDIT</span>General Check';
  } else {
    badge.innerText = name;
  }

  const pf            = document.getElementById("personFilter");
  const noteEl        = document.getElementById("rincianNote");
  const personalLabel = document.getElementById("personalTotalLabel");
  const headerLabel   = document.getElementById("rincianHeaderLabel");
  const userLabel     = document.getElementById("currentUserFilterLabel");

  let viewFilter;
  let highlightName;

  if (isAudit) {
    headerLabel.innerText = "Filter Tampilan (Audit)";
    userLabel.classList.add("hidden");
    noteEl.classList.add("hidden");
    personalLabel.classList.add("hidden");
    pf.classList.remove("hidden");

    const savedFilter = pf.value;
    pf.innerHTML = '<option value="ALL">Semua Pengeluaran (Global)</option>';
    globalPeserta.forEach(nama => {
      const opt = document.createElement("option");
      opt.value = nama;
      opt.innerText = `Rincian: ${nama}`;
      pf.appendChild(opt);
    });
    pf.value = (savedFilter === "ALL" || globalPeserta.includes(savedFilter)) ? savedFilter : "ALL";

    viewFilter = pf.value;
    highlightName = null;

    document.getElementById("currentUserTransferLabel").innerText = "Semua orang (audit)";
  } else {
    headerLabel.innerText = "Rincian Pengeluaran";
    userLabel.classList.remove("hidden");
    userLabel.innerText = "Semua Transaksi";
    noteEl.classList.remove("hidden");
    personalLabel.classList.remove("hidden");
    pf.classList.add("hidden");

    viewFilter = "ALL";
    highlightName = name;

    document.getElementById("currentUserTransferLabel").innerText = name;
  }

  document.getElementById("loginGate").classList.add("hidden");
  document.getElementById("appContent").classList.remove("hidden");

  setupPeopleUI();
  renderTable(viewFilter, highlightName);
  renderTransfer();
}

function logoutUser() {
  if (!confirm("Yakin mau ganti pengguna? Kamu harus pilih nama lagi.")) return;
  setCurrentUser(null);
  document.getElementById("loginNameSelect").value = "";
  document.getElementById("formSection").classList.add("hidden");
  showGate();
}


// ==========================================
// ZONA 3: KOMUNIKASI API (GET & POST)
// ==========================================
async function loadData(silent = false) {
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

    globalPeserta = data.peserta || [];
    globalPengeluaran = data.pengeluaran || [];

    const savedUser = getCurrentUser();
    if (savedUser && (globalPeserta.includes(savedUser) || savedUser === GENERAL_CHECK)) {
      enterAs(savedUser);
    } else {
      setCurrentUser(null);
      showGate();
    }

    loadingEl.classList.add("hidden");
    tableEl.classList.remove("hidden");
  } catch (err) {
    console.error(err);
    if (!silent) {
      loadingEl.innerText = "Gagal memuat data. Pastikan URL API sudah benar.";
      document.getElementById("loginLoading").innerText = "Gagal memuat daftar nama. Coba refresh halaman.";
    }
  }
}

document.getElementById("expenseForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const checkedBoxes = document.querySelectorAll('input[name="pesertaCheck"]:checked');
  const selectedPeserta = Array.from(checkedBoxes).map(cb => cb.value);

  if (selectedPeserta.length === 0) {
    alert("Pilih minimal 1 orang peserta yang ikut menanggung biaya ini.");
    return;
  }

  const btnSubmit = document.getElementById("btnSubmit");
  btnSubmit.disabled = true;
  btnSubmit.innerText = "Menyimpan...";

  const payload = {
    action: "create",
    Tanggal: document.getElementById("inputTanggal").value,
    Item: document.getElementById("inputItem").value,
    Kategori: document.getElementById("inputKategori").value,
    Nominal: document.getElementById("inputNominal").value,
    Pembayar: document.getElementById("inputPembayar").value,
    Peserta: selectedPeserta.join(", "),
    Lunas: document.getElementById("inputLunas").checked ? "y" : "n",
    Traktir: document.getElementById("inputTraktir").checked ? "y" : "n"
  };

  try {
    await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    document.getElementById("expenseForm").reset();
    document.getElementById("inputTanggal").valueAsDate = new Date();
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
// ZONA 4: RENDER TAMPILAN (DOM MANIPULATION)
// ==========================================
function setupPeopleUI() {
  const pembayarSelect = document.getElementById("inputPembayar");
  const checkboxContainer = document.getElementById("checkboxPesertaContainer");
  const user = getCurrentUser();

  pembayarSelect.innerHTML = '<option value="">-- Pilih yang membayar --</option>';
  checkboxContainer.innerHTML = "";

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
  });

  // Default pembayar = user yang login (kecuali audit, biar kosong dan dipilih manual)
  if (user && user !== GENERAL_CHECK && globalPeserta.includes(user)) {
    pembayarSelect.value = user;
  }
}

function renderTable(viewFilter, highlightName) {
  const tbody = document.getElementById("expenseList");
  tbody.innerHTML = "";
  let grandTotal = 0;
  const showAll = viewFilter === "ALL";

  document.getElementById("totalLabel").innerText = showAll
    ? "Total Pengeluaran Global"
    : `Total Beban ${viewFilter}`;
  document.getElementById("amountColHeader").innerText = showAll
    ? "Total"
    : `Porsi ${viewFilter}`;

  // Total pribadi untuk user yang di-highlight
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
    const pesertaList = parsePeserta(row);
    const pembayar = String(row.Pembayar || "").trim();
    const lunas = isYes(row.Lunas);
    const traktir = isYes(row.Traktir);

    // Filter untuk mode audit (lihat 1 orang)
    if (!showAll && !pesertaList.includes(viewFilter) && !(traktir && pembayar === viewFilter)) {
      return;
    }

    const displayAmount = showAll ? nominal : porsiOrang(row, viewFilter);
    grandTotal += displayAmount;

    // "Ada namanya" = muncul sebagai peserta ATAU sebagai pembayar
    const isMine = highlightName && (pesertaList.includes(highlightName) || pembayar === highlightName);

    let catatan = "";
    if (traktir) {
      const teks = showAll || pembayar === viewFilter
        ? `Traktir oleh ${pembayar}`
        : `Ditraktir ${pembayar}`;
      catatan = `<span class="text-amber-600 block sm:inline sm:ml-1">(${escapeHtml(teks)})</span>`;
    } else if (!showAll && pesertaList.length > 1) {
      catatan = `<span class="text-blue-600 block sm:inline sm:ml-1">(Patungan ${pesertaList.length} org dari ${formatRupiah(nominal)})</span>`;
    }

    const penanda = (aktif, warna, label) => `
      <td class="py-3 px-2 text-center align-top" title="${label}: ${aktif ? "ya" : "tidak"}">
        ${aktif ? `<span class="font-bold ${warna}">&#10003;</span>` : `<span class="text-slate-300">&ndash;</span>`}
      </td>`;

    const tr = document.createElement("tr");
    tr.className = "transition " + (isMine ? "bg-blue-50 hover:bg-blue-100" : "hover:bg-slate-50");
    tr.innerHTML = `
      <td class="py-3 px-2 whitespace-nowrap align-top ${isMine ? "text-blue-700 font-semibold" : "text-slate-500"}">${formatDate(row.Tanggal)}</td>
      <td class="py-3 px-2 align-top">
        <div class="font-medium text-slate-800">
          ${escapeHtml(row.Item)}
          <span class="text-[11px] font-normal px-1.5 py-0.5 bg-slate-200 rounded text-slate-600 ml-1">${escapeHtml(row.Kategori)}</span>
          ${isMine ? '<span class="text-[10px] font-bold uppercase text-white bg-blue-500 px-1.5 py-0.5 rounded ml-1">Kamu</span>' : ""}
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Peserta: ${escapeHtml(pesertaList.join(", "))}
          ${catatan}
        </div>
      </td>
      <td class="py-3 px-2 text-slate-600 align-top whitespace-nowrap">${escapeHtml(row.Pembayar)}</td>
      ${penanda(lunas, "text-green-600", "Lunas")}
      ${penanda(traktir, "text-amber-600", "Traktir")}
      <td class="py-3 px-2 text-right font-semibold text-slate-800 whitespace-nowrap align-top">${formatRupiah(displayAmount)}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("totalAmount").innerText = formatRupiah(grandTotal);
}


// ==========================================
// ZONA 5: SLOT FITUR EKSTENSI (MASA DEPAN)
// ==========================================

// ---------- FITUR: REKAP TRANSFER (SETTLEMENT) ----------
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function switchTab(tab) {
  const isRincian = tab === "rincian";
  document.getElementById("tabRincian").classList.toggle("hidden", !isRincian);
  document.getElementById("tabTransfer").classList.toggle("hidden", isRincian);
  document.getElementById("tabBtnRincian").classList.toggle("tab-active", isRincian);
  document.getElementById("tabBtnTransfer").classList.toggle("tab-active", !isRincian);
}

// Utang apa adanya per pengeluaran: tiap peserta (selain pembayar) berutang porsinya ke pembayar.
// Tidak ada saling potong antar pengeluaran. Hasil dikelompokkan per pasangan dari -> ke.
function hitungUtang() {
  const map = {};

  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pembayar = String(row.Pembayar || "").trim();
    const pesertaList = String(row.Peserta || "").split(",").map(p => p.trim()).filter(Boolean);
    if (!nominal || !pembayar || pesertaList.length === 0) return;
    if (isYes(row.Lunas) || isYes(row.Traktir)) return;

    const porsi = Math.round(nominal / pesertaList.length);
    pesertaList.forEach(p => {
      if (p === pembayar) return;
      const key = p + "\u0000" + pembayar;
      if (!map[key]) map[key] = { dari: p, ke: pembayar, items: [], total: 0 };
      map[key].items.push({ item: String(row.Item || "-"), jumlah: porsi });
      map[key].total += porsi;
    });
  });

  return Object.values(map);
}

// Total porsi pribadi tiap orang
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

// ---------- Status "sudah transfer" (disimpan di browser ini) ----------
const PAID_STORAGE_KEY = "dolan_sudah_tf_v1";
const openSections = {};

function loadPaid() {
  try { return JSON.parse(localStorage.getItem(PAID_STORAGE_KEY)) || {}; } catch (e) { return {}; }
}
function savePaid(obj) {
  try { localStorage.setItem(PAID_STORAGE_KEY, JSON.stringify(obj)); } catch (e) {}
}
const paidKey = (g) => `${g.dari}>${g.ke}|${g.total}`;

function rincianBlock(namaLawan, g, warna, paid, labelCek) {
  const key = paidKey(g);
  const done = !!paid[key];
  const rows = g.items.map(it => `
    <div class="flex justify-between gap-3 text-xs text-slate-500 py-0.5">
      <span>${escapeHtml(it.item)}</span>
      <span class="whitespace-nowrap">${formatRupiah(it.jumlah)}</span>
    </div>`).join("");

  return `
    <div class="tf-block py-3 ${done ? "tf-done" : ""}">
      <div class="flex items-center justify-between gap-3 mb-1">
        <div class="tf-name text-sm font-semibold text-slate-800">${escapeHtml(namaLawan)}</div>
        <label class="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer select-none">
          <input type="checkbox" class="tf-check rounded text-green-600 focus:ring-green-500" data-paykey="${escapeHtml(key)}" ${done ? "checked" : ""}>
          <span>${labelCek}</span>
        </label>
      </div>
      ${rows}
      <div class="flex justify-between gap-3 text-sm font-bold mt-1.5 pt-1.5 border-t border-slate-100">
        <span class="text-slate-700">Total</span>
        <span class="${warna}">${formatRupiah(g.total)}</span>
      </div>
    </div>`;
}

function sectionBlock(nama, jenis, judul, groups, sisi, warna, labelCek, paid) {
  const skey = `${nama}|${jenis}`;
  const isOpen = openSections[skey] !== false;
  const total = groups.reduce((s, g) => s + g.total, 0);
  const rows = groups.map(g => rincianBlock(sisi === "ke" ? g.ke : g.dari, g, warna, paid, labelCek)).join("");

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

function personCard(nama, porsi, groups, paid) {
  const keluar = groups.filter(g => g.dari === nama);
  const masuk = groups.filter(g => g.ke === nama);

  const border = keluar.length ? "border-red-200" : masuk.length ? "border-green-200" : "border-slate-200";

  let body = "";
  if (keluar.length) body += sectionBlock(nama, "keluar", "Transfer ke :", keluar, "ke", "text-red-600", "Sudah tf", paid);
  if (masuk.length) body += sectionBlock(nama, "masuk", "Terima dari :", masuk, "dari", "text-green-600", "Sudah terima", paid);
  if (!keluar.length && !masuk.length) {
    body = `<p class="mt-4 text-sm text-slate-400">Tidak ada transfer.</p>`;
  }

  return `
    <div class="bg-white p-6 rounded-xl shadow-sm border ${border}">
      <div class="flex items-start justify-between gap-3">
        <h2 class="text-base font-bold text-slate-900">${escapeHtml(nama)}</h2>
        <div class="text-right">
          <div class="text-[11px] font-semibold uppercase text-slate-500">Total pengeluaran pribadi</div>
          <div class="text-lg font-bold text-blue-600">${formatRupiah(porsi)}</div>
        </div>
      </div>
      ${body}
    </div>`;
}

function refreshProgress() {
  document.querySelectorAll("#transferSummary details[data-skey]").forEach(d => {
    const checks = d.querySelectorAll(".tf-check");
    const done = Array.from(checks).filter(c => c.checked).length;
    const el = d.querySelector(".tf-progress");
    if (!el) return;
    el.textContent = done === checks.length ? "Semua selesai \u2713" : `${done}/${checks.length} selesai`;
    el.classList.toggle("text-green-600", done === checks.length);
    el.classList.toggle("font-semibold", done === checks.length);
  });
}

function renderTransfer() {
  const me = getCurrentUser();
  if (!me) return;

  const isAudit = me === GENERAL_CHECK;
  const summary = document.getElementById("transferSummary");
  const porsiMap = hitungPorsiPribadi();
  const groups = hitungUtang();
  const paid = loadPaid();

  renderTidakDihitung();

  // Reguler: cuma kartu sendiri. Audit: kartu semua orang (urut nama).
  const names = isAudit ? Object.keys(porsiMap).sort() : [me];
  summary.innerHTML = names.map(n => personCard(n, porsiMap[n] || 0, groups, paid)).join("");
  refreshProgress();
}

document.getElementById("transferSummary").addEventListener("change", (e) => {
  const cb = e.target;
  if (!cb.classList || !cb.classList.contains("tf-check")) return;

  const key = cb.dataset.paykey;
  const paid = loadPaid();
  if (cb.checked) paid[key] = true; else delete paid[key];
  savePaid(paid);

  document.querySelectorAll("#transferSummary .tf-check").forEach(o => {
    if (o.dataset.paykey === key) {
      o.checked = cb.checked;
      o.closest(".tf-block").classList.toggle("tf-done", cb.checked);
    }
  });
  refreshProgress();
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

function parsePeserta(row) {
  return String(row.Peserta || "").split(",").map(p => p.trim()).filter(Boolean);
}

function porsiOrang(row, nama) {
  const nominal = Number(row.Nominal) || 0;
  if (isYes(row.Traktir)) return nama === String(row.Pembayar || "").trim() ? nominal : 0;
  const peserta = parsePeserta(row);
  return peserta.includes(nama) && peserta.length ? nominal / peserta.length : 0;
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
          <span class="tf-chevron">&#9656;</span>Tidak dihitung sebagai utang (${list.length})
        </span>
        <span class="text-sm font-bold text-slate-900">${formatRupiah(total)}</span>
      </summary>
      <p class="text-xs text-slate-400 mt-2">Sudah lunas atau ditraktir. Tetap masuk total pengeluaran global.</p>
      <div class="divide-y divide-slate-100 mt-1">${rows}</div>
    </details>`;
}
