// Animasi angka menggunakan requestAnimationFrame
function animasiAngka(elemen, target, format) {
  const kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (kurangiGerak) {
    elemen.textContent = format(target);
    return;
  }
  const durasi = 900;
  const mulai = performance.now();
  const langkah = waktu => {
    const t = Math.min(1, (waktu - mulai) / durasi);
    elemen.textContent = format(target * t);
    if (t < 1) requestAnimationFrame(langkah);
  };
  requestAnimationFrame(langkah);
}

function tampilkanStatistik() {
  const produk = DB.getProduk();
  const selesai = DB.getTransaksi().filter(t => t.status === 'selesai');
  const hariIni = tanggalKey(new Date());
  const bulanIni = hariIni.slice(0, 7);

  let nilaiStok = 0;
  for (const p of produk) nilaiStok += p.hargaBeli * p.stok;

  let omsetHari = 0;
  let trxHari = 0;
  let omsetBulan = 0;
  for (const t of selesai) {
    const tanggal = tanggalKey(t.waktu);
    if (tanggal === hariIni) {
      omsetHari += t.total;
      trxHari += 1;
    }
    if (tanggal.startsWith(bulanIni)) omsetBulan += t.total;
  }

  const angka = n => Math.round(n).toLocaleString('id-ID');
  animasiAngka(qs('#stat-produk'), produk.length, angka);
  animasiAngka(qs('#stat-nilai'), nilaiStok, rupiah);
  animasiAngka(qs('#stat-hari'), omsetHari, rupiah);
  animasiAngka(qs('#stat-bulan'), omsetBulan, rupiah);
  qs('#stat-hari-sub').textContent = `${trxHari} transaksi hari ini`;
}

function tampilkanGrafikHarian() {
  const selesai = DB.getTransaksi().filter(t => t.status === 'selesai');
  const data = [];

  for (let i = 6; i >= 0; i--) {
    const tanggal = new Date();
    tanggal.setDate(tanggal.getDate() - i);
    const kunci = tanggalKey(tanggal);

    let total = 0;
    for (const t of selesai) {
      if (tanggalKey(t.waktu) === kunci) total += t.total;
    }
    data.push({
      label: tanggal.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' }),
      total
    });
  }

  tampilkanGrafik(data, qs('#grafik'));
  const totalMinggu = data.reduce((jumlah, d) => jumlah + d.total, 0);
  qs('#grafik-total').textContent = `Total: ${rupiah(totalMinggu)}`;
}

function tampilkanStokPerhatian() {
  const wadah = qs('#daftar-stok');
  const perhatian = DB.getProduk()
    .filter(p => p.stok <= p.stokMin)
    .sort((a, b) => a.stok - b.stok)
    .slice(0, 5);

  if (perhatian.length === 0) {
    wadah.innerHTML = '<li class="kosong">🎉 Semua stok dalam kondisi aman.</li>';
    return;
  }

  wadah.innerHTML = perhatian.map(p => {
    const st = statusStok(p);
    return `
      <li class="item-daftar">
        <div>
          <strong>${esc(p.nama)}</strong>
          <small>${esc(p.kode)} · minimum ${p.stokMin}</small>
        </div>
        <div>
          <span class="badge ${st.kelas}">${st.label} · ${p.stok}</span>
          <a class="btn btn-kecil" href="stok.html?produk=${p.id}">📦 Restok</a>
        </div>
      </li>`;
  }).join('');
}

function tampilkanTransaksiTerbaru() {
  const wadah = qs('#daftar-transaksi');
  const terbaru = DB.getTransaksi().slice(0, 5);

  if (terbaru.length === 0) {
    wadah.innerHTML = '<li class="kosong">Belum ada transaksi.</li>';
    return;
  }

  wadah.innerHTML = terbaru.map(t => `
    <li class="item-daftar">
      <div>
        <strong class="mono">${esc(t.no)}</strong>
        ${t.status === 'batal' ? '<span class="badge badge-bahaya">Dibatalkan</span>' : ''}
        <small>${esc(t.pelanggan)} · ${waktuHTML(t.waktu)}</small>
      </div>
      <div>
        <strong>${rupiah(t.total)}</strong>
        <a class="link" href="riwayat.html?id=${t.id}">Detail →</a>
      </div>
    </li>`).join('');
}

/* ----- Pengelolaan data ----- */
function onBackup() {
  unduhFile(`backup-electromart-${tanggalKey(new Date())}.json`, DB.exportJSON(), 'application/json');
  tampilkanToast('Backup berhasil diunduh.', 'sukses');
}

// Validasi file restore: tipe, ukuran, lalu isi (ditangani DB.importJSON)
function onFileRestore(e) {
  const berkas = e.target.files[0];
  e.target.value = '';
  if (!berkas) return;

  const ekstensiValid = berkas.name.toLowerCase().endsWith('.json');
  const ukuranValid = berkas.size > 0 && berkas.size <= 5 * 1024 * 1024;
  if (!ekstensiValid) {
    tampilkanToast('File harus berformat .json.', 'error');
    return;
  }
  if (!ukuranValid) {
    tampilkanToast('Ukuran file harus antara 1 byte dan 5 MB.', 'error');
    return;
  }

  const pembaca = new FileReader();
  pembaca.addEventListener('load', () => {
    try {
      DB.importJSON(pembaca.result);
      tampilkanToast('Data berhasil dipulihkan.', 'sukses');
      setTimeout(() => location.reload(), 800);
    } catch (err) {
      tampilkanToast('File tidak valid: ' + err.message, 'error');
    }
  });
  pembaca.readAsText(berkas);
}

function onReset() {
  if (!window.confirm('Reset semua data ke contoh awal? Data Anda saat ini akan hilang.')) return;
  DB.reset();
  tampilkanToast('Data dikembalikan ke contoh awal.', 'sukses');
  setTimeout(() => location.reload(), 600);
}

document.addEventListener('DOMContentLoaded', () => {
  qs('#tanggal-hari-ini').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  tampilkanStatistik();
  tampilkanGrafikHarian();
  tampilkanStokPerhatian();
  tampilkanTransaksiTerbaru();

  qs('#btn-backup').addEventListener('click', onBackup);
  qs('#btn-pilih-restore').addEventListener('click', () => qs('#file-restore').click());
  qs('#file-restore').addEventListener('change', onFileRestore);
  qs('#btn-reset').addEventListener('click', onReset);
});
