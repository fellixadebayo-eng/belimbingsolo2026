// ==========================================
// ZONA 1: KONFIGURASI & STATE GLOBAL
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycby-DG3Bg0qZ3LcMi3cYSqEKRKhn_ME9PpOi9NqunChImcE3XbxQ1YGz1Ms3O2RI2MoF/exec";

let globalPeserta = [];
let globalPengeluaran = [];

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("inputTanggal").valueAsDate = new Date();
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
// ZONA 3: KOMUNIKASI API (GET & POST)
// ==========================================
async function loadData() {
  const loadingEl = document.getElementById("loading");
  const tableEl = document.getElementById("tableContainer");

  loadingEl.innerText = "Mengambil data terbaru dari Google Sheets...";
  loadingEl.classList.remove("hidden");
  tableEl.classList.add("hidden");

  try {
    const res = await fetch(API_URL);
    const data = await res.json();
    
    globalPeserta = data.peserta || [];
    globalPengeluaran = data.pengeluaran || [];

    setupPeopleUI();
    setupMeSelect();
    renderTable(document.getElementById("personFilter").value);
    renderTransfer();

    loadingEl.classList.add("hidden");
    tableEl.classList.remove("hidden");
  } catch (err) {
    loadingEl.innerText = "Gagal memuat data. Pastikan URL API sudah benar.";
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
    Peserta: selectedPeserta.join(", ")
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
  const filterSelect = document.getElementById("personFilter");
  const pembayarSelect = document.getElementById("inputPembayar");
  const checkboxContainer = document.getElementById("checkboxPesertaContainer");
  const currentFilter = filterSelect.value;

  filterSelect.innerHTML = '<option value="ALL">Semua Pengeluaran (Global)</option>';
  pembayarSelect.innerHTML = '<option value="">-- Pilih yang membayar --</option>';
  checkboxContainer.innerHTML = "";

  globalPeserta.forEach(nama => {
    const optFilter = document.createElement("option");
    optFilter.value = nama;
    optFilter.innerText = `Rincian: ${nama}`;
    filterSelect.appendChild(optFilter);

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

  if (globalPeserta.includes(currentFilter)) {
    filterSelect.value = currentFilter;
  }
}

document.getElementById("personFilter").addEventListener("change", (e) => {
  renderTable(e.target.value);
});

function renderTable(selectedPerson) {
  const tbody = document.getElementById("expenseList");
  tbody.innerHTML = "";
  let grandTotal = 0;

  document.getElementById("totalLabel").innerText = selectedPerson === "ALL" 
    ? "Total Pengeluaran Global" 
    : `Total Beban ${selectedPerson}`;
  document.getElementById("amountColHeader").innerText = selectedPerson === "ALL" 
    ? "Total" 
    : `Porsi ${selectedPerson}`;

  if (globalPengeluaran.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">Belum ada catatan pengeluaran.</td></tr>`;
    document.getElementById("totalAmount").innerText = "Rp 0";
    return;
  }

  const reversedData = [...globalPengeluaran].reverse();

  reversedData.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pesertaRaw = String(row.Peserta || "");
    const pesertaList = pesertaRaw.split(",").map(p => p.trim()).filter(Boolean);

    if (selectedPerson !== "ALL" && !pesertaList.includes(selectedPerson)) {
      return;
    }

    const displayAmount = selectedPerson === "ALL" 
      ? nominal 
      : (nominal / pesertaList.length);

    grandTotal += displayAmount;

    const tr = document.createElement("tr");
    tr.className = "hover:bg-slate-50 transition";
    tr.innerHTML = `
      <td class="py-3 px-2 whitespace-nowrap text-slate-500 align-top">${formatDate(row.Tanggal)}</td>
      <td class="py-3 px-2 align-top">
        <div class="font-medium text-slate-800">
          ${row.Item} 
          <span class="text-[11px] font-normal px-1.5 py-0.5 bg-slate-200 rounded text-slate-600 ml-1">${row.Kategori}</span>
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Peserta: ${pesertaList.join(", ")}
          ${selectedPerson !== "ALL" && pesertaList.length > 1 ? `<span class="text-blue-600 block sm:inline sm:ml-1">(Patungan ${pesertaList.length} org dari ${formatRupiah(nominal)})</span>` : ""}
        </div>
      </td>
      <td class="py-3 px-2 text-slate-600 align-top whitespace-nowrap">${row.Pembayar}</td>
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

function setupMeSelect() {
  const sel = document.getElementById("meSelect");
  const current = sel.value;
  sel.innerHTML = '<option value="ALL">Lihat semua orang</option>';
  globalPeserta.forEach(nama => {
    const opt = document.createElement("option");
    opt.value = nama;
    opt.innerText = nama;
    sel.appendChild(opt);
  });
  if (globalPeserta.includes(current)) sel.value = current;
}

document.getElementById("meSelect").addEventListener("change", renderTransfer);

// Total porsi pribadi tiap orang (jumlah bagian yang ia tanggung dari semua pengeluaran)
function hitungPorsiPribadi() {
  const porsiMap = {};
  globalPeserta.forEach(n => porsiMap[n] = 0);

  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pesertaList = String(row.Peserta || "").split(",").map(p => p.trim()).filter(Boolean);
    if (!nominal || pesertaList.length === 0) return;
    const porsi = nominal / pesertaList.length;
    pesertaList.forEach(p => porsiMap[p] = (porsiMap[p] || 0) + porsi);
  });

  Object.keys(porsiMap).forEach(n => porsiMap[n] = Math.round(porsiMap[n]));
  return porsiMap;
}

function rincianBlock(namaLawan, g, warna) {
  const rows = g.items.map(it => `
    <div class="flex justify-between gap-3 text-xs text-slate-500 py-0.5">
      <span>${escapeHtml(it.item)}</span>
      <span class="whitespace-nowrap">${formatRupiah(it.jumlah)}</span>
    </div>`).join("");

  return `
    <div class="py-3">
      <div class="text-sm font-semibold text-slate-800 mb-1">${escapeHtml(namaLawan)}</div>
      ${rows}
      <div class="flex justify-between gap-3 text-sm font-bold mt-1.5 pt-1.5 border-t border-slate-100">
        <span class="text-slate-700">Total</span>
        <span class="${warna}">${formatRupiah(g.total)}</span>
      </div>
    </div>`;
}

function personCard(nama, porsi, groups) {
  const keluar = groups.filter(g => g.dari === nama);
  const masuk = groups.filter(g => g.ke === nama);

  const border = keluar.length ? "border-red-200" : masuk.length ? "border-green-200" : "border-slate-200";

  let body = "";
  if (keluar.length) {
    const total = keluar.reduce((s, g) => s + g.total, 0);
    body += `
      <div class="mt-4">
        <div class="text-xs font-semibold uppercase text-slate-500">Transfer ke :</div>
        <div class="divide-y divide-slate-100">
          ${keluar.map(g => rincianBlock(g.ke, g, "text-red-600")).join("")}
        </div>
        ${keluar.length > 1 ? `<div class="flex justify-between pt-2 border-t-2 border-slate-200 text-sm font-bold text-slate-900"><span>Total semua transfer</span><span>${formatRupiah(total)}</span></div>` : ""}
      </div>`;
  }
  if (masuk.length) {
    const total = masuk.reduce((s, g) => s + g.total, 0);
    body += `
      <div class="mt-4">
        <div class="text-xs font-semibold uppercase text-slate-500">Terima dari :</div>
        <div class="divide-y divide-slate-100">
          ${masuk.map(g => rincianBlock(g.dari, g, "text-green-600")).join("")}
        </div>
        ${masuk.length > 1 ? `<div class="flex justify-between pt-2 border-t-2 border-slate-200 text-sm font-bold text-slate-900"><span>Total semua diterima</span><span>${formatRupiah(total)}</span></div>` : ""}
      </div>`;
  }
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

function renderTransfer() {
  const me = document.getElementById("meSelect").value;
  const summary = document.getElementById("transferSummary");

  const porsiMap = hitungPorsiPribadi();
  const groups = hitungUtang();

  const names = me === "ALL" ? Object.keys(porsiMap) : [me];
  if (names.length === 0) {
    summary.innerHTML = `<div class="bg-white p-6 rounded-xl shadow-sm border border-slate-200 text-center text-slate-400 text-sm">Belum ada data.</div>`;
    return;
  }

  summary.innerHTML = names.map(n => personCard(n, porsiMap[n] || 0, groups)).join("");
}
