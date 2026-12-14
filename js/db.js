/* db.js — Database bisnis stok dan transaksi */
const DB = (() => {
  const KEY = 'electromart.v1';
  const KATEGORI = ['Smartphone', 'Laptop', 'Audio', 'TV & Display', 'Aksesoris', 'Peralatan Rumah'];
  const METODE = ['Tunai', 'Transfer Bank', 'QRIS', 'Kartu Debit'];

  // Untuk localStorage tersedia
  const bisaSimpan = (() => {
    try { localStorage.setItem('__uji', '1'); localStorage.removeItem('__uji'); return true; }
    catch (e) { return false; }
  })();
  let cadangan = null; // penyimpanan sementara jika localStorage tidak tersedia
  let db = null;

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const sekarang = () => new Date().toISOString();
  const cari = id => db.produk.find(p => p.id === id);

  function simpan() {
    const teks = JSON.stringify(db);
    if (bisaSimpan) localStorage.setItem(KEY, teks); else cadangan = teks;
  }
  function ambilTeks() {
    return bisaSimpan ? localStorage.getItem(KEY) : cadangan;
  }

  // Setiap perubahan stok wajib dicatat di log mutasi
  function catatMutasi(p, jenis, qty, ket, waktu) {
    db.mutasi.push({
      id: uid(), waktu: waktu || sekarang(), produkId: p.id,
      jenis, qty, stokSesudah: p.stok, keterangan: ket
    });
  }

  // Transaksi penjualan: validasi, hitung total, kurangi stok, catat mutasi
  function jalankanTransaksi({ items, pelanggan, diskon = 0, metode = 'Tunai', bayar, waktu }) {
    if (!items || !items.length) throw new Error('Keranjang masih kosong');
    if (!METODE.includes(metode)) throw new Error('Metode pembayaran tidak valid');

    const detail = items.map(it => {
      const p = cari(it.produkId);
      if (!p) throw new Error('Produk tidak ditemukan');
      if (!(it.qty >= 1)) throw new Error('Jumlah barang tidak valid');
      if (it.qty > p.stok) throw new Error(`Stok "${p.nama}" hanya tersisa ${p.stok}`);
      return { produkId: p.id, kode: p.kode, nama: p.nama, harga: p.hargaJual, qty: it.qty, subtotal: p.hargaJual * it.qty };
    });

    const subtotal = detail.reduce((s, i) => s + i.subtotal, 0);
    const potongan = Math.min(subtotal, Math.max(0, Math.round(Number(diskon) || 0)));
    const total = subtotal - potongan;
    const dibayar = bayar === undefined ? total : Math.round(Number(bayar) || 0);
    if (dibayar < total) throw new Error('Uang pembayaran kurang dari total');

    const wkt = waktu || sekarang();
    db.meta.noUrut += 1;
    const trx = {
      id: uid(),
      no: 'INV-' + String(db.meta.noUrut).padStart(4, '0'),
      waktu: wkt,
      pelanggan: String(pelanggan || '').trim() || 'Umum',
      items: detail, subtotal, diskon: potongan, total,
      metode, bayar: dibayar, kembali: dibayar - total, status: 'selesai'
    };

    detail.forEach(it => {
      const p = cari(it.produkId);
      p.stok -= it.qty;
      catatMutasi(p, 'keluar', it.qty, 'Penjualan ' + trx.no, wkt);
    });
    db.transaksi.push(trx);
    return trx;
  }

  // Data stok awal
  function dataAwal() {
    db = { produk: [], transaksi: [], mutasi: [], keranjang: [], meta: { noUrut: 0 } };
    const hariLalu = (n, jam) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      d.setHours(jam, 0, 0, 0);
      return d.toISOString();
    };

    const daftar = [
      ['ELC-001', 'Samsung Galaxy A15 128GB', 'Smartphone', 'Samsung', 2100000, 2399000, 20, 5],
      ['ELC-002', 'Xiaomi Redmi Note 13 256GB', 'Smartphone', 'Xiaomi', 2800000, 3199000, 12, 4],
      ['ELC-003', 'Asus VivoBook 14 Core i3', 'Laptop', 'Asus', 5200000, 5899000, 6, 3],
      ['ELC-004', 'Lenovo IdeaPad Slim 3', 'Laptop', 'Lenovo', 7600000, 8499000, 4, 2],
      ['ELC-005', 'Sony WH-CH520 Headphone', 'Audio', 'Sony', 680000, 899000, 15, 5],
      ['ELC-006', 'JBL Go 3 Speaker Bluetooth', 'Audio', 'JBL', 420000, 549000, 9, 4],
      ['ELC-007', 'Smart TV LED 32 inch', 'TV & Display', 'Polytron', 1850000, 2199000, 7, 3],
      ['ELC-008', 'Logitech M331 Silent Mouse', 'Aksesoris', 'Logitech', 180000, 249000, 30, 10],
      ['ELC-009', 'Anker Power Bank 10000mAh', 'Aksesoris', 'Anker', 260000, 349000, 8, 5],
      ['ELC-010', 'Philips Rice Cooker 1.8L', 'Peralatan Rumah', 'Philips', 310000, 429000, 11, 4],
      ['ELC-011', 'Kabel Type-C 1 Meter', 'Aksesoris', 'Ugreen', 25000, 45000, 60, 15]
    ];
    daftar.forEach(([kode, nama, kategori, merek, hargaBeli, hargaJual, stok, stokMin]) => {
      const p = { id: uid(), kode, nama, kategori, merek, hargaBeli, hargaJual, stokMin, stok };
      db.produk.push(p);
      catatMutasi(p, 'masuk', stok, 'Stok awal (saldo pembukaan)', hariLalu(7, 8));
    });

    // [hari, jam, [[indeks produk, qty]], pelanggan, diskon, metode]
    const contoh = [
      [6, 10, [[0, 1], [10, 2]], 'Rina', 0, 'QRIS'],
      [5, 13, [[4, 1], [7, 1]], 'Dimas', 50000, 'Tunai'],
      [4, 16, [[2, 1], [8, 2]], '', 0, 'Transfer Bank'],
      [3, 11, [[9, 1], [10, 1]], 'Siti', 0, 'Tunai'],
      [2, 19, [[1, 1], [5, 1]], 'Andi', 100000, 'Kartu Debit'],
      [1, 14, [[6, 1]], 'PT Sejahtera', 0, 'Transfer Bank'],
      [1, 20, [[8, 3], [10, 2]], 'Maya', 0, 'QRIS'],
      [0, 9, [[5, 2], [7, 2]], 'Budi', 0, 'Tunai'],
      [0, 15, [[3, 1]], 'Dewi', 200000, 'QRIS']
    ];
    contoh.forEach(([hari, jam, barang, pelanggan, diskon, metode]) => {
      jalankanTransaksi({
        items: barang.map(([i, qty]) => ({ produkId: db.produk[i].id, qty })),
        pelanggan, diskon, metode, waktu: hariLalu(hari, jam)
      });
    });
  }

  function muat() {
    try { db = JSON.parse(ambilTeks() || 'null'); } catch (e) { db = null; }
    if (!db || !Array.isArray(db.produk)) { dataAwal(); simpan(); return; }
    db.transaksi = db.transaksi || [];
    db.mutasi = db.mutasi || [];
    db.keranjang = db.keranjang || [];
    db.meta = db.meta || { noUrut: db.transaksi.length };
  }

  muat();

  return {
    KATEGORI,
    METODE,

    /* Produk */
    getProduk: () => db.produk.map(p => ({ ...p })),
    getProdukById: id => { const p = cari(id); return p ? { ...p } : undefined; },

    simpanProduk(data, id) {
      const kode = String(data.kode).trim().toUpperCase();
      if (db.produk.some(p => p.kode.toUpperCase() === kode && p.id !== id)) {
        throw new Error(`Kode "${kode}" sudah dipakai produk lain`);
      }
      const bersih = {
        kode,
        nama: String(data.nama).trim(),
        kategori: data.kategori,
        merek: String(data.merek || '').trim(),
        hargaBeli: +data.hargaBeli,
        hargaJual: +data.hargaJual,
        stokMin: +data.stokMin
      };
      if (id) {
        const p = cari(id);
        if (!p) throw new Error('Produk tidak ditemukan');
        Object.assign(p, bersih); // stok tidak diubah dari form produk
        simpan();
        return { ...p };
      }
      const p = { id: uid(), ...bersih, stok: +data.stok || 0 };
      db.produk.push(p);
      if (p.stok > 0) catatMutasi(p, 'masuk', p.stok, 'Stok awal (input produk)');
      simpan();
      return { ...p };
    },

    hapusProduk(id) {
      db.produk = db.produk.filter(p => p.id !== id);
      db.mutasi = db.mutasi.filter(m => m.produkId !== id);
      simpan();
    },

    /* Stok */
    tambahStok(id, qty, ket = 'Stok masuk') {
      const p = cari(id);
      if (!p) throw new Error('Produk tidak ditemukan');
      if (!(qty > 0)) throw new Error('Jumlah harus lebih dari 0');
      p.stok += qty;
      catatMutasi(p, 'masuk', qty, ket);
      simpan();
      return { ...p };
    },

    // Stock opname: stok sistem diganti jadi stok fisik hasil hitung
    sesuaikanStok(id, stokFisik, ket = 'Stock opname') {
      const p = cari(id);
      if (!p) throw new Error('Produk tidak ditemukan');
      if (!(stokFisik >= 0)) throw new Error('Stok fisik tidak valid');
      const selisih = stokFisik - p.stok;
      if (selisih !== 0) {
        p.stok = stokFisik;
        catatMutasi(p, 'penyesuaian', selisih, ket);
        simpan();
      }
      return selisih;
    },

    /* Transaksi */
    buatTransaksi(opsi) {
      const trx = jalankanTransaksi(opsi);
      simpan();
      return { ...trx };
    },

    batalkanTransaksi(id) {
      const trx = db.transaksi.find(t => t.id === id);
      if (!trx) throw new Error('Transaksi tidak ditemukan');
      if (trx.status !== 'selesai') throw new Error('Transaksi ini sudah dibatalkan');
      trx.items.forEach(it => {
        const p = cari(it.produkId);
        if (p) {
          p.stok += it.qty;
          catatMutasi(p, 'masuk', it.qty, 'Pembatalan ' + trx.no);
        }
      });
      trx.status = 'batal';
      trx.dibatalkanPada = sekarang();
      simpan();
    },

    getTransaksi: () => db.transaksi.slice().sort((a, b) => (a.waktu < b.waktu ? 1 : -1)),
    getMutasi: () => db.mutasi.slice().sort((a, b) => (a.waktu < b.waktu ? 1 : -1)),

    /* Keranjang kasir (tetap ada saat pindah halaman) */
    getKeranjang: () => db.keranjang.map(i => ({ ...i })),
    setKeranjang(arr) { db.keranjang = arr.map(i => ({ ...i })); simpan(); },

    /* Backup & reset */
    exportJSON: () => JSON.stringify(db, null, 2),

    importJSON(teks) {
      const obj = JSON.parse(teks);
      if (!obj || !Array.isArray(obj.produk) || !Array.isArray(obj.transaksi)) {
        throw new Error('struktur data tidak dikenali');
      }
      db = {
        produk: obj.produk,
        transaksi: obj.transaksi,
        mutasi: obj.mutasi || [],
        keranjang: obj.keranjang || [],
        meta: obj.meta || { noUrut: obj.transaksi.length }
      };
      simpan();
    },

    reset() { dataAwal(); simpan(); }
  };
})();
