/* Restok, stock opname, ringkasan, dan log mutasi */
const formStok = qs('#form-stok');

document.addEventListener('DOMContentLoaded', () => {
  isiPilihanProduk();
  if (param('produk')) formStok.elements.produkId.value = param('produk'); // dari tombol Stok / Restok

  Validasi.initForm(formStok);
  formStok.addEventListener('submit', simpanPergerakan);
  formStok.addEventListener('input', perbaruiForm);
  formStok.addEventListener('change', perbaruiForm);

  qs('#form-filter-stok').addEventListener('submit', e => e.preventDefault());
  qs('#cari-stok').addEventListener('input', renderRingkasan);
  qs('#filter-menipis').addEventListener('change', renderRingkasan);
  qs('#filter-jenis').addEventListener('change', renderRiwayat);

  // Tombol "Pilih" di tabel: mengisi form di atas
  qs('#tabel-stok').addEventListener('click', e => {
    const tombol = e.target.closest('button[data-pilih]');
    if (!tombol) return;
    formStok.elements.produkId.value = tombol.dataset.pilih;
    perbaruiForm();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    formStok.elements.qty.focus();
  });

  refreshSemua();
});

function isiPilihanProduk() {
  const select = formStok.elements.produkId;
  const nilaiLama = select.value;
  const pilihan = DB.getProduk().map(p => new Option(`${p.kode} — ${p.nama} (stok ${p.stok})`, p.id));
  select.replaceChildren(...pilihan);
  if (pilihan.length === 0) select.append(new Option('Belum ada produk', ''));
  if (nilaiLama) select.value = nilaiLama;
}

// Menyesuaikan label, batas minimum, dan pratinjau sesuai jenis transaksi
function perbaruiForm() {
  const { produkId, jenis, qty, keterangan } = formStok.elements;
  const masuk = jenis.value === 'masuk';

  qty.min = masuk ? 1 : 0;
  qs('#lbl-qty').firstChild.textContent = masuk ? 'Jumlah barang masuk ' : 'Stok fisik hasil hitung ';
  keterangan.placeholder = masuk ? 'Contoh: restok dari distributor' : 'Contoh: stock opname bulanan';

  const produk = DB.getProdukById(produkId.value);
  const output = qs('#preview-stok');
  if (!produk) {
    output.textContent = 'Pilih produk terlebih dahulu.';
    qs('#info-produk').innerHTML = '<p class="kosong">Belum ada produk yang dipilih.</p>';
    return;
  }

  const angka = Number(qty.value) || 0;
  const sesudah = masuk ? produk.stok + angka : angka;
  const selisih = sesudah - produk.stok;
  output.textContent = `Stok saat ini ${produk.stok} → setelah simpan ${sesudah} (${selisih >= 0 ? '+' : ''}${selisih})`;
  renderInfoProduk(produk);
}

function renderInfoProduk(produk) {
  const st = statusStok(produk);
  qs('#info-produk').innerHTML = `
    <h3>${esc(produk.nama)}</h3>
    <p class="help">${esc(produk.kode)} · ${esc(produk.kategori)} · ${esc(produk.merek)}</p>
    <dl class="daftar-info">
      <div><dt>Stok saat ini</dt><dd class="besar">${produk.stok}</dd></div>
      <div><dt>Stok minimum</dt><dd>${produk.stokMin}</dd></div>
      <div><dt>Status</dt><dd><span class="badge ${st.kelas}">${st.label}</span></dd></div>
      <div><dt>Harga jual</dt><dd>${rupiah(produk.hargaJual)}</dd></div>
    </dl>
    <p class="help">Level stok</p>
    ${meterStok(produk)}`;
}

function simpanPergerakan(e) {
  e.preventDefault();
  if (!Validasi.validateForm(formStok)) return;

  const { produkId, jenis, qty, keterangan } = formStok.elements;
  const angka = Number(qty.value);
  const ket = keterangan.value.trim();

  try {
    // Selection switch: setiap jenis transaksi diproses dengan aturan sendiri
    switch (jenis.value) {
      case 'masuk': {
        const produk = DB.tambahStok(produkId.value, angka, ket || 'Stok masuk');
        tampilkanToast(`+${angka} ${produk.nama} berhasil ditambahkan.`, 'sukses');
        break;
      }
      case 'penyesuaian': {
        const selisih = DB.sesuaikanStok(produkId.value, angka, ket || 'Stock opname');
        if (selisih === 0) tampilkanToast('Stok fisik sama dengan stok sistem, tidak ada perubahan.', 'info');
        else tampilkanToast(`Stok disesuaikan (${selisih > 0 ? '+' : ''}${selisih}).`, 'sukses');
        break;
      }
      default:
        throw new Error('Jenis transaksi tidak dikenal.');
    }
    qty.value = '';
    keterangan.value = '';
    refreshSemua();
  } catch (err) {
    tampilkanToast(err.message, 'error');
  }
}

function refreshSemua() {
  isiPilihanProduk();
  perbaruiForm();
  renderRingkasan();
  renderRiwayat();
  renderNavigasi();
}

function renderRingkasan() {
  const kata = qs('#cari-stok').value.trim().toLowerCase();
  const hanyaMenipis = qs('#filter-menipis').checked;

  const daftar = DB.getProduk()
    .filter(p => !kata || `${p.kode} ${p.nama}`.toLowerCase().includes(kata))
    .filter(p => !hanyaMenipis || p.stok <= p.stokMin)
    .sort((a, b) => (a.stok - a.stokMin) - (b.stok - b.stokMin));

  qs('#tabel-stok').innerHTML = daftar.length
    ? daftar.map(p => {
        const st = statusStok(p);
        return `
          <tr>
            <th scope="row" data-label="Produk">${esc(p.nama)} <small class="mono">${esc(p.kode)}</small></th>
            <td data-label="Stok" class="angka-kolom"><strong>${p.stok}</strong></td>
            <td data-label="Minimum" class="angka-kolom">${p.stokMin}</td>
            <td data-label="Level">${meterStok(p)}</td>
            <td data-label="Status"><span class="badge ${st.kelas}">${st.label}</span></td>
            <td data-label="Aksi"><button type="button" class="btn btn-kecil" data-pilih="${p.id}">Pilih</button></td>
          </tr>`;
      }).join('')
    : '<tr><td colspan="6" class="kosong">Tidak ada data yang cocok.</td></tr>';
}

function renderRiwayat() {
  const jenis = qs('#filter-jenis').value;
  const namaProduk = Object.fromEntries(DB.getProduk().map(p => [p.id, p.nama]));
  const daftar = DB.getMutasi().filter(m => !jenis || m.jenis === jenis).slice(0, 100);

  qs('#tabel-riwayat').innerHTML = daftar.length
    ? daftar.map(m => {
        const info = JENIS_MUTASI[m.jenis] || { label: m.jenis, kelas: 'badge-netral', tanda: '' };
        const tanda = m.jenis === 'penyesuaian' ? (m.qty >= 0 ? '+' : '') : info.tanda;
        return `
          <tr>
            <td data-label="Waktu">${waktuHTML(m.waktu)}</td>
            <td data-label="Produk">${esc(namaProduk[m.produkId] || '(produk dihapus)')}</td>
            <td data-label="Jenis"><span class="badge ${info.kelas}">${info.label}</span></td>
            <td data-label="Perubahan" class="angka-kolom"><strong>${tanda}${m.qty}</strong></td>
            <td data-label="Stok sesudah" class="angka-kolom">${m.stokSesudah}</td>
            <td data-label="Keterangan">${linkKeterangan(m.keterangan)}</td>
          </tr>`;
      }).join('')
    : '<tr><td colspan="6" class="kosong">Belum ada pergerakan stok.</td></tr>';
}
