/* Validasi form */
const Validasi = (() => {
  // Object berisi fungsi aturan tambahan. Setiap fungsi mengembalikan true
  // jika valid atau string pesan jika tidak valid
  const aturanTambahan = {
    jualTidakKurangDariBeli(el) {
      const beli = Number(el.form.elements.hargaBeli.value);
      return Number(el.value) >= beli || 'Harga jual tidak boleh lebih kecil dari harga beli.';
    },

    kodeUnik(el) {
      const idEdit = el.form.dataset.idEdit || null;
      const kode = el.value.trim().toUpperCase();
      const sudahDipakai = DB.getProduk().some(p => p.kode === kode && p.id !== idEdit);
      return !sudahDipakai || `Kode "${kode}" sudah dipakai produk lain.`;
    },

    tanggalAkhirValid(el) {
      const dari = el.form.elements.dari.value;
      return !dari || !el.value || el.value >= dari || 'Tanggal akhir tidak boleh sebelum tanggal awal.';
    }
  };

  // Menyimpan referensi elemen pesan untuk tiap field (WeakMap = object tanpa kebocoran memori)
  const wadahPesan = new WeakMap();
  let urutan = 0;

  // Selection dengan switch(true): memilih pesan sesuai jenis kesalahan browser
  function pesanNative(el) {
    const v = el.validity;
    const dalamRupiah = el.dataset.format === 'rupiah';
    switch (true) {
      case v.valueMissing: return 'Kolom ini wajib diisi.';
      case v.tooShort: return `Isi minimal ${el.minLength} karakter.`;
      case v.tooLong: return `Isi maksimal ${el.maxLength} karakter.`;
      case v.patternMismatch: return el.dataset.pesanPola || 'Format tidak sesuai.';
      case v.rangeUnderflow: return dalamRupiah ? `Nilai minimal ${rupiah(el.min)}.` : `Nilai minimal ${el.min}.`;
      case v.rangeOverflow: return `Nilai maksimal ${el.max}.`;
      case v.stepMismatch: return 'Masukkan bilangan bulat yang valid.';
      case v.typeMismatch: return 'Format angka atau tanggal tidak valid.';
      default: return 'Isi tidak valid.';
    }
  }

  function tampilkanPesan(el, pesan) {
    const wadah = wadahPesan.get(el);
    el.setAttribute('aria-invalid', String(Boolean(pesan)));
    el.classList.toggle('input-salah', Boolean(pesan));
    if (wadah) {
      wadah.textContent = pesan;
      wadah.hidden = !pesan;
    }
  }

  // Memeriksa satu field
  function cekField(el) {
    el.setCustomValidity('');
    if (el.validity.valid && el.dataset.cek) {
      const hasil = aturanTambahan[el.dataset.cek](el);
      if (hasil !== true) el.setCustomValidity(hasil);
    }
    const valid = el.validity.valid;
    const pesan = valid ? '' : (el.validity.customError ? el.validationMessage : pesanNative(el));
    tampilkanPesan(el, pesan);
    return valid;
  }

  // Menyiapkan form: membuat elemen pesan dan memasang listener validasi
  function initForm(form) {
    form.noValidate = true; // pesan ditampilkan oleh skrip

    for (const el of form.elements) {
      if (!el.matches('input, select, textarea')) continue;
      const pesan = document.createElement('p');
      pesan.className = 'pesan-error';
      pesan.id = `pesan-${++urutan}`;
      pesan.hidden = true;
      el.after(pesan);
      el.setAttribute('aria-describedby', pesan.id);
      wadahPesan.set(el, pesan);
    }

    // Validasi saat pengguna meninggalkan field
    form.addEventListener('focusout', e => {
      if (e.target.matches('input, select, textarea') && e.target.form === form) cekField(e.target);
    });
    // Validasi ulang saat mengetik, hanya untuk field yang sedang bermasalah
    const validasiUlang = e => {
      if (e.target.getAttribute('aria-invalid') === 'true') cekField(e.target);
    };
    form.addEventListener('input', validasiUlang);
    form.addEventListener('change', validasiUlang);
  }

  // Memeriksa seluruh form dengan loop for...of dan memfokuskan field salah pertama
  function validateForm(form) {
    let pertamaSalah = null;
    let jumlahSalah = 0;

    for (const el of form.elements) {
      if (!el.matches('input, select, textarea') || el.willValidate === false) continue;
      if (!cekField(el)) {
        jumlahSalah += 1;
        pertamaSalah ??= el;
      }
    }

    const ringkasan = form.querySelector('[data-ringkasan-error]');
    if (ringkasan) {
      ringkasan.hidden = jumlahSalah === 0;
      ringkasan.textContent = jumlahSalah ? `Ada ${jumlahSalah} isian yang belum valid. Silakan periksa kembali.` : '';
    }
    if (pertamaSalah) pertamaSalah.focus();
    return jumlahSalah === 0;
  }

  // Menghapus isi form dan semua pesan error
  function resetForm(form) {
    form.reset();
    for (const el of form.elements) {
      if (!el.matches('input, select, textarea')) continue;
      el.setCustomValidity('');
      el.setAttribute('aria-invalid', 'false');
      el.classList.remove('input-salah');
      const wadah = wadahPesan.get(el);
      if (wadah) wadah.hidden = true;
    }
    const ringkasan = form.querySelector('[data-ringkasan-error]');
    if (ringkasan) ringkasan.hidden = true;
  }

  return { initForm, validateForm, cekField, resetForm };
})();
