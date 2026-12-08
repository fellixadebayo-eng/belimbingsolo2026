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
      <input type="checkbox" name="pesertaCheck" value="${nama}" class="rounded text-blue-600 focus:ring-blue-
