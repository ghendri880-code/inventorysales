/* Navigasi, toast, dialog, menu mobile, dan cetak struk */
const TOKO = 'ElectroMart';

// Definisi menu navigasi : Array
const MENU = [
  { href: 'index.html',     label: 'Dashboard',          ikon: '📊' },
  { href: 'produk.html',    label: 'Data produk',        ikon: '📦' },
  { href: 'stok.html',      label: 'Manajemen stok',     ikon: '🏷️' },
  { href: 'penjualan.html', label: 'Penjualan (kasir)',  ikon: '🛒' },
  { href: 'riwayat.html',   label: 'Riwayat transaksi',  ikon: '🧾' }
];

// Navigasi dibuat lewat createElement; halaman aktif diberi aria-current
function renderNavigasi() {
  const wadah = qs('#nav-utama');
  if (!wadah) return;

  const halamanAktif = location.pathname.split('/').pop() || 'index.html';
  const menipis = DB.getProduk().filter(p => p.stok <= p.stokMin).length;

  const daftar = document.createElement('ul');
  for (const item of MENU) {
    const li = document.createElement('li');
    const tautan = document.createElement('a');
    tautan.className = 'nav-link';
    tautan.href = item.href;
    tautan.textContent = `${item.ikon} ${item.label}`;

    if (item.href === halamanAktif) tautan.setAttribute('aria-current', 'page');

    if (item.href === 'stok.html' && menipis > 0) {
      const badge = document.createElement('span');
      badge.className = 'nav-badge';
      badge.textContent = menipis;
      badge.setAttribute('aria-label', `${menipis} produk stok menipis`);
      tautan.append(badge);
    }
    li.append(tautan);
    daftar.append(li);
  }
  wadah.replaceChildren(daftar);
}

// Toast notifikasi: ikon dipilih dengan switch sesuai jenis pesan
function ikonToast(jenis) {
  switch (jenis) {
    case 'sukses': return '✅';
    case 'error': return '⛔';
    case 'peringatan': return '⚠️';
    default: return 'ℹ️';
  }
}

function tampilkanToast(pesan, jenis = 'info') {
  const area = qs('#toast-area');
  if (!area) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${jenis}`;
  toast.setAttribute('role', 'status');
  toast.textContent = `${ikonToast(jenis)} ${pesan}`;
  area.append(toast);
  setTimeout(() => toast.remove(), 3200);
}

// Dialog native <dialog>: tombol [data-tutup] dan klik backdrop menutup dialog
function initDialog() {
  document.addEventListener('click', e => {
    const tombol = e.target.closest('[data-tutup]');
    if (tombol) tombol.closest('dialog')?.close();
  });
  for (const dialog of qsa('dialog')) {
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });
  }
}

// Menu mobile: tombol mengubah class dan atribut aria-expanded
function initMenuMobile() {
  const tombol = qs('#menu-btn');
  const sidebar = qs('#sidebar');
  if (!tombol || !sidebar) return;
  tombol.addEventListener('click', () => {
    const terbuka = sidebar.classList.toggle('terbuka');
    tombol.setAttribute('aria-expanded', String(terbuka));
  });
}

// Struk untuk cetak
function pastikanWadahStruk() {
  if (qs('#struk-cetak')) return;
  const struk = document.createElement('article');
  struk.id = 'struk-cetak';
  struk.className = 'struk';
  struk.setAttribute('aria-hidden', 'true');
  document.body.append(struk);
}

function cetakStruk(trx) {
  pastikanWadahStruk();
  const baris = trx.items.map(i => `
    <li><span>${esc(i.nama)}</span><span>${i.qty} x ${rupiah(i.harga)}</span></li>
    <li><span></span><span>${rupiah(i.subtotal)}</span></li>`).join('');

  qs('#struk-cetak').innerHTML = `
    <header class="struk-tengah"><strong>${TOKO}</strong><p>Struk penjualan</p></header>
    <p>No: ${esc(trx.no)}<br>Tanggal: ${formatWaktu(trx.waktu)}<br>Pelanggan: ${esc(trx.pelanggan)}</p>
    <hr>
    <ul class="struk-list">${baris}</ul>
    <hr>
    <dl class="struk-total">
      <div><dt>Subtotal</dt><dd>${rupiah(trx.subtotal)}</dd></div>
      <div><dt>Diskon</dt><dd>- ${rupiah(trx.diskon)}</dd></div>
      <div><dt><strong>Total</strong></dt><dd><strong>${rupiah(trx.total)}</strong></dd></div>
      <div><dt>${esc(trx.metode)}</dt><dd>${rupiah(trx.bayar)}</dd></div>
      <div><dt>Kembali</dt><dd>${rupiah(trx.kembali)}</dd></div>
    </dl>
    <hr>
    <p class="struk-tengah">Terima kasih telah berbelanja!</p>`;
  window.print();
}

// Inisialisasi bersama
document.addEventListener('DOMContentLoaded', () => {
  renderNavigasi();
  initMenuMobile();
  initDialog();
  pastikanWadahStruk();
});
