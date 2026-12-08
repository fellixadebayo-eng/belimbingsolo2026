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

// Saldo positif = harus menerima, negatif = harus membayar
function hitungSaldo() {
  const saldo = {};
  globalPeserta.forEach(n => saldo[n] = 0);

  globalPengeluaran.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pembayar = String(row.Pembayar || "").trim();
    const pesertaList = String(row.Peserta || "").split(",").map(p => p.trim()).filter(Boolean);
    if (!nominal || pesertaList.length === 0) return;

    const porsi = nominal / pesertaList.length;
    if (pembayar) saldo[pembayar] = (saldo[pembayar] || 0) + nominal;
    pesertaList.forEach(p => saldo[p] = (saldo[p] || 0) - porsi);
  });

  Object.keys(saldo).forEach(n => saldo[n] = Math.round(saldo[n]));
  return saldo;
}

// Greedy: pasangkan orang yang paling berutang dengan yang paling dipiutangi
function hitungTransfer(saldo) {
  const debtors = [];
  const creditors = [];
  Object.entries(saldo).forEach(([nama, v]) => {
    if (v < 0) debtors.push({ nama, jumlah: -v });
    else if (v > 0) creditors.push({ nama, jumlah: v });
  });
  debtors.sort((a, b) => b.jumlah - a.jumlah);
  creditors.sort((a, b) => b.jumlah - a.jumlah);

  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const jumlah = Math.min(debtors[i].jumlah, creditors[j].jumlah);
    if (jumlah > 0) transfers.push({ dari: debtors[i].nama, ke: creditors[j].nama, jumlah });
    debtors[i].jumlah -= jumlah;
    creditors[j].jumlah -= jumlah;
    if (debtors[i].jumlah === 0) i++;
    if (creditors[j].jumlah === 0) j++;
  }
  return transfers;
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

function transferLine(label, jumlah, warna) {
  return `
    <div class="flex items-center justify-between py-2 gap-3 text-sm">
      <span class="text-slate-700">${escapeHtml(label)}</span>
      <span class="font-semibold whitespace-nowrap ${warna}">${formatRupiah(jumlah)}</span>
    </div>`;
}

function personCard(nama, porsi, transfers) {
  const keluar = transfers.filter(t => t.dari === nama);
  const masuk = transfers.filter(t => t.ke === nama);

  const border = keluar.length ? "border-red-200" : masuk.length ? "border-green-200" : "border-slate-200";

  let body = "";
  if (keluar.length) {
    const total = keluar.reduce((s, t) => s + t.jumlah, 0);
    body += `
      <div class="mt-4">
        <div class="text-xs font-semibold uppercase text-slate-500 mb-1">Transfer ke :</div>
        <div class="divide-y divide-slate-100">
          ${keluar.map(t => transferLine(t.ke, t.jumlah, "text-red-600")).join("")}
        </div>
        ${keluar.length > 1 ? `<div class="flex justify-between pt-2 mt-1 border-t border-slate-200 text-sm font-bold text-slate-800"><span>Total transfer</span><span>${formatRupiah(total)}</span></div>` : ""}
      </div>`;
  }
  if (masuk.length) {
    const total = masuk.reduce((s, t) => s + t.jumlah, 0);
    body += `
      <div class="mt-4">
        <div class="text-xs font-semibold uppercase text-slate-500 mb-1">Terima dari :</div>
        <div class="divide-y divide-slate-100">
          ${masuk.map(t => transferLine(t.dari, t.jumlah, "text-green-600")).join("")}
        </div>
        ${masuk.length > 1 ? `<div class="flex justify-between pt-2 mt-1 border-t border-slate-200 text-sm font-bold text-slate-800"><span>Total diterima</span><span>${formatRupiah(total)}</span></div>` : ""}
      </div>`;
  }
  if (!keluar.length && !masuk.length) {
    body = `<p class="mt-4 text-sm text-slate-400">Impas, tidak perlu transfer.</p>`;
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

  const saldo = hitungSaldo();
  const porsiMap = hitungPorsiPribadi();
  const transfers = hitungTransfer(saldo);

  const names = me === "ALL" ? Object.keys(saldo) : [me];
  if (names.length === 0) {
    summary.innerHTML = `<div class="bg-white p-6 rounded-xl shadow-sm border border-slate-200 text-center text-slate-400 text-sm">Belum ada data.</div>`;
    return;
  }

  summary.innerHTML = names.map(n => personCard(n, porsiMap[n] || 0, transfers)).join("");
}
