// ==========================================
// ZONA 1: KONFIGURASI & STATE GLOBAL
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycby-DG3Bg0qZ3LcMi3cYSqEKRKhn_ME9PpOi9NqunChImcE3XbxQ1YGz1Ms3O2RI2MoF/exec";

let globalPeserta = [];
let globalPengeluaran = [];

// Inisialisasi awal saat halaman selesai dimuat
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
    renderTable(document.getElementById("personFilter").value);

    // [HOOK FITUR BARU]: Panggil fungsi kalkulasi tambahan di sini jika ada

    loadingEl.classList.add("hidden");
    tableEl.classList.remove("hidden");
  } catch (err) {
    loadingEl.innerText = "Gagal memuat data. Pastikan URL API sudah benar.";
  }
}

// Event Listener: Tambah Data Baru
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
  const transferSummaryEl = document.getElementById("personTransferSummary");
  
  tbody.innerHTML = "";
  transferSummaryEl.innerHTML = "";
  
  let grandTotal = 0;
  const hutangKe = {};     // Total yang harus ditransfer ke masing-masing pembayar
  const piutangDari = {};  // Total yang harus diterima jika orang ini ikut nalangin

  document.getElementById("totalLabel").innerText = selectedPerson === "ALL" 
    ? "Total Pengeluaran Global" 
    : `Total Beban ${selectedPerson}`;
  document.getElementById("amountColHeader").innerText = selectedPerson === "ALL" 
    ? "Total" 
    : `Porsi ${selectedPerson}`;

  if (globalPengeluaran.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">Belum ada catatan pengeluaran.</td></tr>`;
    document.getElementById("totalAmount").innerText = "Rp 0";
    transferSummaryEl.classList.add("hidden");
    return;
  }

  const reversedData = [...globalPengeluaran].reverse();

  reversedData.forEach(row => {
    const nominal = Number(row.Nominal) || 0;
    const pembayar = String(row.Pembayar || "").trim();
    const pesertaRaw = String(row.Peserta || "");
    const pesertaList = pesertaRaw.split(",").map(p => p.trim()).filter(Boolean);

    if (pesertaList.length === 0) return;
    const porsiPerOrang = nominal / pesertaList.length;

    // 1. Catat piutang jika selectedPerson nalangin item yang diikuti orang lain
    if (selectedPerson !== "ALL" && pembayar === selectedPerson) {
      pesertaList.forEach(peserta => {
        if (peserta !== selectedPerson) {
          piutangDari[peserta] = (piutangDari[peserta] || 0) + porsiPerOrang;
        }
      });
    }

    // Filter baris tabel: lewati jika selectedPerson tidak ikut dalam item ini
    if (selectedPerson !== "ALL" && !pesertaList.includes(selectedPerson)) {
      return;
    }

    // 2. Catat tanggungan transfer jika selectedPerson ditalangi oleh orang lain
    if (selectedPerson !== "ALL" && pembayar !== selectedPerson) {
      hutangKe[pembayar] = (hutangKe[pembayar] || 0) + porsiPerOrang;
    }

    const displayAmount = selectedPerson === "ALL" ? nominal : porsiPerOrang;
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
      <td class="py-3 px-2 text-slate-600 align-top whitespace-nowrap">${pembayar}</td>
      <td class="py-3 px-2 text-right font-semibold text-slate-800 whitespace-nowrap align-top">${formatRupiah(displayAmount)}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("totalAmount").innerText = formatRupiah(grandTotal);

  // 3. Susun tampilan list "Transfer ke :" tepat di bawah Total Beban
  if (selectedPerson === "ALL") {
    transferSummaryEl.classList.add("hidden");
  } else {
    let daftarTransfer = [];
    let daftarTerima = [];

    // Hitung selisih bersih (netting) agar tidak saling transfer bolak-balik
    Object.entries(hutangKe).forEach(([tujuan, jumlah]) => {
      const piutangBalik = piutangDari[tujuan] || 0;
      const selisih = jumlah - piutangBalik;

      if (selisih > 1) {
        daftarTransfer.push(`${tujuan} = <span class="font-bold">${formatRupiah(Math.round(selisih))}</span>`);
      }
    });

    Object.entries(piutangDari).forEach(([pengirim, jumlah]) => {
      const hutangBalik = hutangKe[pengirim] || 0;
      const selisih = jumlah - hutangBalik;

      if (selisih > 1) {
        daftarTerima.push(`${pengirim} = <span class="font-bold">${formatRupiah(Math.round(selisih))}</span>`);
      }
    });

    let summaryHTML = "";

    if (daftarTransfer.length > 0) {
      summaryHTML += `<div class="font-semibold text-slate-600">Transfer ke :</div>`;
      daftarTransfer.forEach(baris => {
        summaryHTML += `<div class="text-rose-600">${baris}</div>`;
      });
    }

    if (daftarTerima.length > 0) {
      summaryHTML += `<div class="font-semibold text-slate-600 mt-1.5">Terima dari :</div>`;
      daftarTerima.forEach(baris => {
        summaryHTML += `<div class="text-emerald-600">${baris}</div>`;
      });
    }

    if (summaryHTML === "") {
      summaryHTML = `<div class="text-slate-400 italic">Status impas (tidak ada transfer)</div>`;
    }

    transferSummaryEl.innerHTML = summaryHTML;
    transferSummaryEl.classList.remove("hidden");
  }
}


// ==========================================
// ZONA 5: SLOT FITUR EKSTENSI (MASA DEPAN)
// ==========================================
// Tulis fungsi fitur tambahan kamu di bawah baris ini
