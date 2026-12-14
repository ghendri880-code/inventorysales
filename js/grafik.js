/* Grafik Batang */
function tampilkanGrafik(data, wadah) {
  const maks = Math.max(1, ...data.map(d => d.total));
  wadah.replaceChildren();

  for (const d of data) {
    const kolom = document.createElement('li');
    kolom.className = 'grafik-kolom';

    const batang = document.createElement('div');
    batang.className = 'grafik-batang';
    batang.setAttribute('role', 'img');
    batang.setAttribute('aria-label', `${d.label}: ${rupiah(d.total)}`);

    const nilai = document.createElement('span');
    nilai.className = 'grafik-nilai';
    nilai.textContent = d.total ? ringkas(d.total) : '0';

    const label = document.createElement('span');
    label.className = 'grafik-label';
    label.textContent = d.label;

    batang.append(nilai);
    kolom.append(batang, label);
    wadah.append(kolom);

    const tinggi = Math.max(4, (d.total / maks) * 180);
    if (window.jQuery) {
      // Fitur jQuery: animasi tinggi batang
      $(batang).animate({ height: tinggi + 'px' }, 900);
    } else {
      batang.style.height = tinggi + 'px';
    }
  }
}
