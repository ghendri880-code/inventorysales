/* produk.js — CRUD data produk */
const formProduk = qs('#form-produk');
const dialogProduk = qs('#dialog-produk');
let idEdit = null; // null = mode tambah; berisi id = mode ubah

document.addEventListener('DOMContentLoaded', () => {
  isiKategori();
  Validasi.initForm(formProduk);

  formProduk.addEventListener('submit', simpanForm);
  qs('#form-filter').addEventListener('submit', e => e.preventDefault());
  qs('#cari').addEventListener('input', render);
  qs('#filter-kategori').addEventListener('change', render);
  qs('#btn-tambah').addEventListener('click', () => bukaForm(null));
  qs('#btn-export').addEventListener('click', ekspor);

  // Event delegation: satu listener untuk semua tombol di dalam tabel
  qs('#tabel-produk').addEventListener('click', aksiBaris);

  render();
  if (param('aksi') === 'tambah') bukaForm(null); // dari tombol cepat di dashboard
});

function isiKategori() {
  const select = qs('#filter-kategori');
  const selectForm = qs('#f-kategori');
  for (const kategori of DB.KATEGORI) {
    select.append(new Option(kategori, kategori));
    selectForm.append(new Option(kategori, kategori));
  }
}

// Filter dengan object: setiap kriteria dibaca dari satu sumber
function cocok(produk, kata, kategori) {
  const kriteria = {
    kategori: kategori === '' || produk.kategori === kategori,
    kata: kata === '' || `${produk.kode} ${produk.nama} ${produk.merek}`.toLowerCase().includes(kata)
  };
  return Object.values(kriteria).every(Boolean);
}

function render() {
  const kata = qs('#cari').value.trim().toLowerCase();
  const kategori = qs('#filter-kategori').value;
  const semua = DB.getProduk();
  const tampil = semua.filter(p => cocok(p, kata, kategori));

  qs('#tabel-produk').innerHTML = tampil.length
    ? tampil.map(barisHTML).join('')
    : '<tr><td colspan="10" class="kosong">Tidak ada produk yang cocok dengan pencarian.</td></tr>';

  // Loop for...of untuk menghitung ringkasan stok
  let menipis = 0;
  let habis = 0;
  for (const p of semua) {
    if (p.stok <= 0) habis += 1;
    else if (p.stok <= p.stokMin) menipis += 1;
  }
  qs('#ringkasan-produk').textContent =
    `${semua.length} produk · ${menipis} stok menipis · ${habis} stok habis · tampil ${tampil.length}`;
}

function barisHTML(p) {
  const st = statusStok(p);
  const margin = p.hargaBeli ? Math.round((p.hargaJual - p.hargaBeli) / p.hargaBeli * 100) : 0;
  return `
    <tr>
      <td data-label="Kode" class="mono">${esc(p.kode)}</td>
      <th scope="row" data-label="Nama">${esc(p.nama)}</th>
      <td data-label="Kategori">${IKON_KATEGORI[p.kategori] || ''} ${esc(p.kategori)}</td>
      <td data-label="Merek">${esc(p.merek)}</td>
      <td data-label="Harga beli" class="angka-kolom">${rupiah(p.hargaBeli)}</td>
      <td data-label="Harga jual" class="angka-kolom">${rupiah(p.hargaJual)}</td>
      <td data-label="Margin" class="angka-kolom">${margin}%</td>
      <td data-label="Stok" class="angka-kolom"><strong>${p.stok}</strong></td>
      <td data-label="Status"><span class="badge ${st.kelas}">${st.label}</span></td>
      <td data-label="Aksi" class="aksi-sel">
        <button type="button" class="btn btn-kecil" data-aksi="ubah" data-id="${p.id}">✏️ Ubah</button>
        <a class="btn btn-kecil" href="stok.html?produk=${p.id}">📦 Stok</a>
        <button type="button" class="btn btn-kecil btn-bahaya" data-aksi="hapus" data-id="${p.id}">🗑️ Hapus</button>
      </td>
    </tr>`;
}

// Selection dengan switch: menentukan aksi dari atribut data-aksi
function aksiBaris(e) {
  const tombol = e.target.closest('button[data-aksi]');
  if (!tombol) return;
  const produk = DB.getProdukById(tombol.dataset.id);
  if (!produk) return;

  switch (tombol.dataset.aksi) {
    case 'ubah': bukaForm(produk); break;
    case 'hapus': hapus(produk); break;
    default: break;
  }
}

function bukaForm(produk) {
  idEdit = produk ? produk.id : null;
  formProduk.dataset.idEdit = idEdit ?? '';
  Validasi.resetForm(formProduk);
  qs('#judul-dialog').textContent = produk ? 'Ubah produk' : 'Tambah produk baru';

  // Object berisi nilai awal; looping Object.entries mengisi setiap field berdasarkan name
  const nilai = produk
    ? {
        kode: produk.kode, nama: produk.nama, kategori: produk.kategori, merek: produk.merek,
        hargaBeli: produk.hargaBeli, hargaJual: produk.hargaJual, stokMin: produk.stokMin, stok: produk.stok
      }
    : { stokMin: 5, stok: 0 };

  for (const [nama, isi] of Object.entries(nilai)) {
    formProduk.elements[nama].value = isi;
  }
  formProduk.elements.stok.disabled = Boolean(produk); // stok tidak diubah dari form produk

  dialogProduk.showModal();
  formProduk.elements.kode.focus();
}

function simpanForm(e) {
  e.preventDefault();
  if (!Validasi.validateForm(formProduk)) return;

  try {
    const data = Object.fromEntries(new FormData(formProduk));
    const hasil = DB.simpanProduk(data, idEdit);
    tampilkanToast(
      idEdit ? `Produk "${hasil.nama}" diperbarui.` : `Produk "${hasil.nama}" ditambahkan.`,
      'sukses'
    );
    dialogProduk.close();
    renderNavigasi();
    render();
  } catch (err) {
    tampilkanToast(err.message, 'error');
  }
}

function hapus(produk) {
  if (!window.confirm(`Hapus produk "${produk.nama}"?\nRiwayat transaksi lama tetap tersimpan.`)) return;
  DB.hapusProduk(produk.id);
  tampilkanToast(`Produk "${produk.nama}" dihapus.`, 'sukses');
  renderNavigasi();
  render();
}

function ekspor() {
  const data = [['Kode', 'Nama', 'Kategori', 'Merek', 'Harga Beli', 'Harga Jual', 'Stok', 'Stok Minimum']];
  for (const p of DB.getProduk()) {
    data.push([p.kode, p.nama, p.kategori, p.merek, p.hargaBeli, p.hargaJual, p.stok, p.stokMin]);
  }
  unduhCSV(`data-produk-${tanggalKey(new Date())}.csv`, data);
  tampilkanToast('Data produk diekspor ke CSV.', 'sukses');
}
