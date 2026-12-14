/* Fungsi bantu murni (seleksi DOM, format, ekspor) */

// Seleksi
const qs = (selector, konteks = document) => konteks.querySelector(selector);
const qsa = (selector, konteks = document) => Array.from(konteks.querySelectorAll(selector));
const param = nama => new URLSearchParams(location.search).get(nama);

// Format angka dan tanggal
const rupiah = nilai => 'Rp ' + Math.round(Number(nilai) || 0).toLocaleString('id-ID');

function ringkas(nilai) {
  switch (true) {
    case nilai >= 1000000: return (nilai / 1000000).toFixed(1).replace('.0', '') + ' jt';
    case nilai >= 1000: return Math.round(nilai / 1000) + ' rb';
    default: return String(Math.round(nilai));
  }
}

const formatWaktu = iso => new Date(iso).toLocaleString('id-ID', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const waktuHTML = iso => `<time datetime="${iso}">${formatWaktu(iso)}</time>`;

// Tanggal "YYYY-MM-DD" untuk perbandingan dan filter
function tanggalKey(nilai) {
  const d = new Date(nilai);
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${bulan}-${hari}`;
}

// Mencegah HTML dari data pengguna ikut tereksekusi saat dimasukkan ke innerHTML
const esc = teks => String(teks ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Status stok
const STATUS_STOK = {
  habis:   { label: 'Habis',   kelas: 'badge-bahaya',     warna: '#dc2626' },
  menipis: { label: 'Menipis', kelas: 'badge-peringatan', warna: '#d97706' },
  aman:    { label: 'Aman',    kelas: 'badge-sukses',     warna: '#16a34a' }
};

// Selection dengan switch(true): menentukan status dari kondisi stok
function statusStok(produk) {
  switch (true) {
    case produk.stok <= 0: return STATUS_STOK.habis;
    case produk.stok <= produk.stokMin: return STATUS_STOK.menipis;
    default: return STATUS_STOK.aman;
  }
}

// Elemen <meter> semantik untuk level stok
function meterStok(produk) {
  const target = Math.max(produk.stokMin * 3, produk.stok, 1);
  return `<meter min="0" max="${target}" value="${produk.stok}" low="${produk.stokMin}" ` +
    `high="${produk.stokMin * 2}" optimum="${target}">${produk.stok}</meter>`;
}

const JENIS_MUTASI = {
  masuk:       { label: 'Masuk',       kelas: 'badge-sukses', tanda: '+' },
  keluar:      { label: 'Keluar',      kelas: 'badge-bahaya', tanda: '-' },
  penyesuaian: { label: 'Penyesuaian', kelas: 'badge-info',   tanda: '' }
};

const IKON_KATEGORI = {
  'Smartphone': '📱', 'Laptop': '💻', 'Audio': '🎧',
  'TV & Display': '📺', 'Aksesoris': '🔌', 'Peralatan Rumah': '🍳'
};

// Nomor invoice di keterangan mutasi dijadikan tautan ke halaman riwayat
function linkKeterangan(ket) {
  const cocok = /INV-\d+/.exec(ket || '');
  return cocok ? `<a class="link" href="riwayat.html?cari=${cocok[0]}">${esc(ket)}</a>` : esc(ket);
}

/* Unduh file & ekspor CSV */
function unduhFile(nama, isi, mime) {
  const url = URL.createObjectURL(new Blob([isi], { type: mime }));
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = nama;
  document.body.append(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function unduhCSV(nama, baris) {
  const teks = baris
    .map(kolom => kolom.map(sel => `"${String(sel ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  unduhFile(nama, '\uFEFF' + teks, 'text/csv;charset=utf-8');
}
