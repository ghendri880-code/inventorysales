/* Kasir: katalog, keranjang, pembayaran, struk
   DOM API + addEventListener  */
const formBayar = qs('#form-bayar');
const dialogSukses = qs('#dialog-sukses');
let trxTerakhirId = null;

// Object dengan method untuk mengelola keranjang. Keranjang disimpan ke localStorage
const Keranjang = {
  item: DB.getKeranjang(), // array of { produkId, qty }

  simpan() {
    DB.setKeranjang(this.item);
  },

  sisa(produk) {
    const ada = this.item.find(i => i.produkId === produk.id);
    return produk.stok - (ada ? ada.qty : 0);
  },

  tambah(id) {
    const produk = DB.getProdukById(id);
    if (!produk) return 'tidak-ada';
    if (this.sisa(produk) <= 0) return 'habis';

    const ada = this.item.find(i => i.produkId === id);
    if (ada) ada.qty += 1;
    else this.item.push({ produkId: id, qty: 1 });
    this.simpan();
    return 'ok';
  },

  ubah(id, selisih) {
    const ada = this.item.find(i => i.produkId === id);
    const produk = DB.getProdukById(id);
    if (!ada || !produk) return 'tidak-ada';
    if (selisih > 0 && this.sisa(produk) <= 0) return 'habis';

    ada.qty += selisih;
    if (ada.qty <= 0) this.hapus(id);
    else this.simpan();
    return 'ok';
  },

  hapus(id) {
    this.item = this.item.filter(i => i.produkId !== id);
    this.simpan();
  },

  kosongkan() {
    this.item = [];
    this.simpan();
  },

  // Loop for...of: menggabungkan data keranjang dengan data produk terkini
  detail() {
    const hasil = [];
    for (const i of this.item) {
      const produk = DB.getProdukById(i.produkId);
      if (produk) hasil.push({ produk, qty: i.qty });
    }
    return hasil;
  }
};

document.addEventListener('DOMContentLoaded', () => {
  isiPilihan();
  Validasi.initForm(formBayar);

  qs('#cari-produk').addEventListener('input', renderKatalog);
  qs('#filter-kat').addEventListener('change', renderKatalog);
  qs('#form-cari-produk').addEventListener('submit', e => e.preventDefault());

  // Event delegation untuk katalog: klik kartu produk menambah ke keranjang
  qs('#katalog').addEventListener('click', e => {
    const kartu = e.target.closest('button[data-id]');
    if (!kartu) return;
    tanggapi(Keranjang.tambah(kartu.dataset.id), 'Produk');
    segarkan();
  });

  // delegation untuk keranjang: kurangi, tambah, atau hapus item
  qs('#keranjang').addEventListener('click', e => {
    const tombol = e.target.closest('button[data-aksi]');
    if (!tombol) return;
    const id = tombol.closest('li').dataset.id;

    switch (tombol.dataset.aksi) {
      case 'tambah': tanggapi(Keranjang.ubah(id, 1)); break;
      case 'kurang': Keranjang.ubah(id, -1); break;
      case 'hapus': Keranjang.hapus(id); break;
      default: break;
    }
    segarkan();
  });

  qs('#btn-kosongkan').addEventListener('click', () => {
    if (Keranjang.item.length === 0) return;
    if (!window.confirm('Kosongkan semua item di keranjang?')) return;
    Keranjang.kosongkan();
    segarkan();
  });

  // Perubahan diskon, metode, atau uang bayar langsung menghitung ulang
  formBayar.addEventListener('input', hitungUlang);
  formBayar.addEventListener('change', hitungUlang);
  formBayar.addEventListener('submit', prosesTransaksi);

  qs('#uang-cepat').addEventListener('click', e => {
    const tombol = e.target.closest('button[data-uang]');
    if (!tombol) return;
    formBayar.elements.bayar.value = tombol.dataset.uang;
    hitungUlang();
  });

  qs('#btn-cetak-trx').addEventListener('click', () => {
    const trx = DB.getTransaksi().find(t => t.id === trxTerakhirId);
    if (trx) cetakStruk(trx);
  });

  segarkan();
});

function isiPilihan() {
  const kategori = qs('#filter-kat');
  for (const k of DB.KATEGORI) kategori.append(new Option(k, k));

  const metode = formBayar.elements.metode;
  for (const m of DB.METODE) metode.append(new Option(m, m));
}

// Selection switch: pesan untuk setiap hasil operasi keranjang
function tanggapi(hasil, subjek = 'Produk') {
  switch (hasil) {
    case 'habis': tampilkanToast(`${subjek} sudah habis di keranjang.`, 'peringatan'); break;
    case 'tidak-ada': tampilkanToast('Produk tidak ditemukan.', 'error'); break;
    default: break;
  }
}

function segarkan() {
  renderKatalog();
  renderKeranjang();
  hitungUlang();
  renderNavigasi();
}

function renderKatalog() {
  const kata = qs('#cari-produk').value.trim().toLowerCase();
  const kategori = qs('#filter-kat').value;
  const daftar = DB.getProduk().filter(p =>
    (!kategori || p.kategori === kategori) &&
    (!kata || `${p.kode} ${p.nama} ${p.merek}`.toLowerCase().includes(kata)));

  qs('#katalog').innerHTML = daftar.length
    ? daftar.map(p => {
        const sisa = Keranjang.sisa(p);
        return `
          <button type="button" class="kartu-produk" data-id="${p.id}" ${sisa <= 0 ? 'disabled' : ''}
                  aria-label="${esc(p.nama)}, ${rupiah(p.hargaJual)}, sisa ${sisa}">
            <span class="ikon-produk" aria-hidden="true">${IKON_KATEGORI[p.kategori] || '📦'}</span>
            <strong>${esc(p.nama)}</strong>
            <span class="harga">${rupiah(p.hargaJual)}</span>
            <small>Sisa stok: ${sisa}</small>
          </button>`;
      }).join('')
    : '<p class="kosong">Produk tidak ditemukan.</p>';
}

function renderKeranjang() {
  const daftar = qs('#keranjang');
  const barang = Keranjang.detail();

  daftar.innerHTML = barang.length
    ? barang.map(({ produk, qty }) => `
        <li class="item-keranjang" data-id="${produk.id}">
          <div class="info-item">
            <strong>${esc(produk.nama)}</strong>
            <small>${rupiah(produk.hargaJual)} per unit</small>
          </div>
          <div class="qty" role="group" aria-label="Jumlah ${esc(produk.nama)}">
            <button type="button" data-aksi="kurang" aria-label="Kurangi jumlah">−</button>
            <span aria-live="polite">${qty}</span>
            <button type="button" data-aksi="tambah" aria-label="Tambah jumlah">+</button>
          </div>
          <span class="subtotal">${rupiah(produk.hargaJual * qty)}</span>
          <button type="button" class="btn btn-kecil btn-bahaya" data-aksi="hapus" aria-label="Hapus ${esc(produk.nama)}">✕</button>
        </li>`).join('')
    : '<li class="kosong">Keranjang masih kosong. Pilih produk di sebelah kiri.</li>';
}

// Menghitung subtotal, diskon, total, dan kembalian. Non-tunai mengunci input bayar.
function hitung() {
  const barang = Keranjang.detail();
  let subtotal = 0;
  for (const { produk, qty } of barang) subtotal += produk.hargaJual * qty;

  const { metode, diskon, bayar } = formBayar.elements;
  const diskonAngka = Math.min(subtotal, Math.max(0, Math.round(Number(diskon.value) || 0)));
  const total = subtotal - diskonAngka;
  const tunai = metode.value === 'Tunai';

  bayar.disabled = !tunai;
  if (!tunai) bayar.value = total;
  bayar.min = total; // nilai transaksi minimum mengikuti total

  const nilaiBayar = tunai ? Math.round(Number(bayar.value) || 0) : total;
  return { barang, subtotal, diskon: diskonAngka, total, tunai, bayar: nilaiBayar, kembali: nilaiBayar - total };
}

function hitungUlang() {
  const h = hitung();
  qs('#sum-sub').textContent = rupiah(h.subtotal);
  qs('#sum-diskon').textContent = '- ' + rupiah(h.diskon);
  qs('#sum-total').textContent = rupiah(h.total);

  const kembali = qs('#sum-kembali');
  kembali.textContent = h.kembali >= 0 ? rupiah(h.kembali) : `Kurang ${rupiah(-h.kembali)}`;
  kembali.classList.toggle('kurang', h.kembali < 0);

  renderUangCepat(h.total, h.tunai);
  qs('#btn-proses').disabled = h.barang.length === 0;
}

// Tombol nominal cepat: uang pas dan pembulatan ke atas 50rb, 100rb, 500rb
function renderUangCepat(total, tunai) {
  const wadah = qs('#uang-cepat');
  wadah.replaceChildren();
  if (!tunai || total <= 0) return;

  const pilihan = [...new Set([total, ...[50000, 100000, 500000].map(k => Math.ceil(total / k) * k)])]
    .slice(0, 4);

  for (const nominal of pilihan) {
    const tombol = document.createElement('button');
    tombol.type = 'button';
    tombol.className = 'btn btn-kecil';
    tombol.dataset.uang = nominal;
    tombol.textContent = nominal === total ? 'Uang pas' : 'Rp ' + ringkas(nominal);
    wadah.append(tombol);
  }
}

function prosesTransaksi(e) {
  e.preventDefault();
  const h = hitung();
  if (h.barang.length === 0) {
    tampilkanToast('Keranjang masih kosong.', 'peringatan');
    return;
  }
  if (!Validasi.validateForm(formBayar)) return;

  try {
    const { pelanggan, metode } = formBayar.elements;
    const trx = DB.buatTransaksi({
      items: h.barang.map(({ produk, qty }) => ({ produkId: produk.id, qty })),
      pelanggan: pelanggan.value,
      diskon: h.diskon,
      metode: metode.value,
      bayar: h.bayar
    });

    trxTerakhirId = trx.id;
    Keranjang.kosongkan();
    Validasi.resetForm(formBayar);
    segarkan();

    qs('#sukses-no').textContent = trx.no;
    qs('#sukses-total').textContent = rupiah(trx.total);
    qs('#sukses-kembali').textContent = rupiah(trx.kembali);
    dialogSukses.showModal();
  } catch (err) {
    tampilkanToast(err.message, 'error');
    segarkan();
  }
}
