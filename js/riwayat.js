/* Riwayat transaksi, detail, pembatalan, cetak, ekspor */
const formFilter = qs('#form-filter');
const dialogDetail = qs('#dialog-detail');
let trxAktif = null;

document.addEventListener('DOMContentLoaded', () => {
  isiPilihanMetode();
  if (param('cari')) formFilter.elements.cari.value = param('cari'); // dari tautan di log stok

  Validasi.initForm(formFilter);
  formFilter.addEventListener('submit', e => e.preventDefault());
  formFilter.addEventListener('input', render);
  formFilter.addEventListener('change', render);

  qs('#btn-reset-filter').addEventListener('click', () => {
    Validasi.resetForm(formFilter);
    render();
  });

  // delegation untuk tombol Detail
  qs('#tabel-trx').addEventListener('click', e => {
    const tombol = e.target.closest('button[data-detail]');
    if (tombol) bukaDetail(tombol.dataset.detail);
  });

  qs('#btn-export').addEventListener('click', ekspor);
  qs('#btn-cetak').addEventListener('click', () => {
    if (trxAktif) cetakStruk(trxAktif);
  });
  qs('#btn-batal-trx').addEventListener('click', batalkan);

  render();
  if (param('id')) bukaDetail(param('id')); // dari tautan "Detail" di dashboard
});

function isiPilihanMetode() {
  const select = formFilter.elements.metode;
  for (const m of DB.METODE) select.append(new Option(m, m));
}

// Filter berbasis object kriteria: setiap kondisi bernilai true atau false
function cocok(t, filter) {
  const kriteria = {
    kata: !filter.kata || `${t.no} ${t.pelanggan}`.toLowerCase().includes(filter.kata),
    status: !filter.status || t.status === filter.status,
    metode: !filter.metode || t.metode === filter.metode,
    dari: !filter.dari || tanggalKey(t.waktu) >= filter.dari,
    sampai: !filter.sampai || tanggalKey(t.waktu) <= filter.sampai
  };
  return Object.values(kriteria).every(Boolean);
}

function ambilFilter() {
  const { cari, status, metode, dari, sampai } = formFilter.elements;
  return {
    kata: cari.value.trim().toLowerCase(),
    status: status.value,
    metode: metode.value,
    dari: dari.value,
    sampai: sampai.value
  };
}

const jumlahItem = t => t.items.reduce((total, i) => total + i.qty, 0);

function render() {
  const daftar = DB.getTransaksi().filter(t => cocok(t, ambilFilter()));
  const selesai = daftar.filter(t => t.status === 'selesai');

  // Loop bersarang: menjumlahkan pendapatan dan item dari transaksi yang selesai
  let pendapatan = 0;
  let itemTerjual = 0;
  for (const t of selesai) {
    pendapatan += t.total;
    for (const i of t.items) itemTerjual += i.qty;
  }

  qs('#sum-jumlah').textContent = selesai.length;
  qs('#sum-pendapatan').textContent = rupiah(pendapatan);
  qs('#sum-item').textContent = itemTerjual;
  qs('#sum-batal').textContent = daftar.length - selesai.length;

  qs('#tabel-trx').innerHTML = daftar.length
    ? daftar.map(barisTrx).join('')
    : '<tr><td colspan="8" class="kosong">Tidak ada transaksi yang cocok dengan filter.</td></tr>';
}

function barisTrx(t) {
  const batal = t.status === 'batal';
  return `
    <tr class="${batal ? 'baris-batal' : ''}">
      <th scope="row" class="mono" data-label="No. invoice">${esc(t.no)}</th>
      <td data-label="Waktu">${waktuHTML(t.waktu)}</td>
      <td data-label="Pelanggan">${esc(t.pelanggan)}</td>
      <td data-label="Item" class="angka-kolom">${jumlahItem(t)}</td>
      <td data-label="Total" class="angka-kolom"><strong>${rupiah(t.total)}</strong></td>
      <td data-label="Metode">${esc(t.metode)}</td>
      <td data-label="Status"><span class="badge ${batal ? 'badge-bahaya' : 'badge-sukses'}">${batal ? 'Dibatalkan' : 'Selesai'}</span></td>
      <td data-label="Aksi"><button type="button" class="btn btn-kecil" data-detail="${t.id}">🔍 Detail</button></td>
    </tr>`;
}

function bukaDetail(id) {
  const t = DB.getTransaksi().find(x => x.id === id);
  if (!t) {
    tampilkanToast('Transaksi tidak ditemukan.', 'error');
    return;
  }
  trxAktif = t;

  qs('#judul-detail').textContent = `Detail ${t.no}`;
  qs('#detail-info').innerHTML = `
    <div><dt>Waktu</dt><dd>${waktuHTML(t.waktu)}</dd></div>
    <div><dt>Pelanggan</dt><dd>${esc(t.pelanggan)}</dd></div>
    <div><dt>Metode bayar</dt><dd>${esc(t.metode)}</dd></div>
    <div><dt>Status</dt><dd>${t.status === 'selesai'
      ? 'Selesai'
      : `Dibatalkan${t.dibatalkanPada ? ' ' + waktuHTML(t.dibatalkanPada) : ''}`}</dd></div>`;

  qs('#detail-items').innerHTML = t.items.map(i => `
    <tr>
      <th scope="row">${esc(i.nama)}</th>
      <td class="angka-kolom">${i.qty}</td>
      <td class="angka-kolom">${rupiah(i.harga)}</td>
      <td class="angka-kolom">${rupiah(i.subtotal)}</td>
    </tr>`).join('');

  qs('#detail-total').innerHTML = `
    <div><dt>Subtotal</dt><dd>${rupiah(t.subtotal)}</dd></div>
    <div><dt>Diskon</dt><dd>- ${rupiah(t.diskon)}</dd></div>
    <div class="total"><dt>Total</dt><dd>${rupiah(t.total)}</dd></div>
    <div><dt>Dibayar</dt><dd>${rupiah(t.bayar)}</dd></div>
    <div><dt>Kembalian</dt><dd>${rupiah(t.kembali)}</dd></div>`;

  // Pembatalan hanya tersedia untuk transaksi yang masih berstatus selesai
  qs('#btn-batal-trx').hidden = t.status !== 'selesai';
  dialogDetail.showModal();
}

function batalkan() {
  if (!trxAktif) return;
  if (!window.confirm(`Batalkan ${trxAktif.no}?\nStok barang akan dikembalikan ke inventaris.`)) return;

  try {
    DB.batalkanTransaksi(trxAktif.id);
    tampilkanToast(`${trxAktif.no} dibatalkan, stok sudah dikembalikan.`, 'sukses');
    dialogDetail.close();
    trxAktif = null;
    renderNavigasi();
    render();
  } catch (err) {
    tampilkanToast(err.message, 'error');
  }
}

function ekspor() {
  const daftar = DB.getTransaksi().filter(t => cocok(t, ambilFilter()));
  if (daftar.length === 0) {
    tampilkanToast('Tidak ada data untuk diekspor.', 'peringatan');
    return;
  }

  const data = [['No Invoice', 'Waktu', 'Pelanggan', 'Item', 'Subtotal', 'Diskon', 'Total', 'Metode', 'Status']];
  for (const t of daftar) {
    const item = t.items.map(i => `${i.nama} x${i.qty}`).join('; ');
    data.push([t.no, formatWaktu(t.waktu), t.pelanggan, item, t.subtotal, t.diskon, t.total, t.metode, t.status]);
  }
  unduhCSV(`riwayat-transaksi-${tanggalKey(new Date())}.csv`, data);
  tampilkanToast(`${daftar.length} transaksi diekspor.`, 'sukses');
}
