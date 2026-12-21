/* Detail buku: mengisi halaman dari Supabase berdasarkan  detail-buku.html?id=NOMOR
 * Halaman asli berisi teks contoh "Bumi Manusia"; skrip ini menggantinya dengan data buku yang dipilih.
 */
(function () {
  const { esc, cover, conditionLabel, fmtScore, discount } = BVCat;

  // ---- alat bantu mencari/mengganti teks di halaman
  function textNodes() {
    const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) out.push(n);
    return out;
  }
  const findText = (str) => textNodes().find((n) => n.nodeValue.trim() === str) || null;
  const findContains = (str) => textNodes().find((n) => n.nodeValue.includes(str)) || null;
  const setText = (str, val) => { const n = findText(str); if (n) n.nodeValue = val; return n; };
  const hide = (el) => el && el.classList.add('hidden');

  function toast(msg) {
    const t = document.getElementById('toast'), x = document.getElementById('toast-text');
    if (!t || !x) return;
    x.innerText = msg;
    t.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 3000);
  }

  function notFound(msg) {
    document.querySelector('main').innerHTML = `<div class="max-w-xl mx-auto py-space-xl text-center flex flex-col gap-space-sm items-center">
      <span class="material-symbols-outlined text-display-lg text-outline">menu_book</span>
      <p class="font-title-md text-title-md text-primary">${esc(msg)}</p>
      <a href="beranda.html" class="px-space-md py-space-xs rounded-full bg-primary text-on-primary font-title-md text-body-sm">Kembali ke Beranda</a></div>`;
  }

  async function init() {
    const id = Number(new URLSearchParams(location.search).get('id'));
    if (!Number.isInteger(id) || id < 1) return notFound('Buku tidak dipilih. Pilih buku dari beranda.');
    const { data: b, error } = await sb.from('books').select('*').eq('id', id).maybeSingle();
    if (error) return notFound('Gagal memuat buku: ' + BV.errorMsg(error));
    if (!b) return notFound('Buku tidak ditemukan atau sudah tidak dijual.');
    document.title = `${b.title} — BOOKVERSE`;

    // ---- referensi elemen yang dipakai ulang (diambil SEBELUM teksnya diganti)
    const qtyLabel = findText('Jumlah:');
    const qtyBox = qtyLabel && qtyLabel.parentElement.parentElement;
    const [minusBtn, plusBtn] = qtyBox ? qtyBox.querySelectorAll('button') : [];
    const qtyNum = qtyBox && [...qtyBox.querySelectorAll('span')].find((s) => s.textContent.trim() === '1');
    const remainNode = findContains('Tersisa 1 Eks');
    const totalNode = (() => { const l = findText('Total Harga Naskah'); return l && l.parentElement.nextElementSibling.firstChild; })();
    const buyNode = findContains('Beli Sekarang (Rp');

    // ---- harga (satu putaran supaya angka lama & baru tidak tertukar)
    const hemat = b.original_price - b.price;
    const priceMap = { 'Rp 65.000': BV.rupiah(b.price), 'Rp 110.000': BV.rupiah(b.original_price) };
    textNodes().forEach((n) => {
      if (/Hemat 41%/.test(n.nodeValue)) n.nodeValue = `Hemat ${discount(b)}% (Lebih hemat ${BV.rupiah(hemat)})`;
      else n.nodeValue = n.nodeValue.replace(/Rp 65\.000|Rp 110\.000/g, (m) => priceMap[m]);
    });

    // ---- kondisi (sebelum breadcrumb, supaya pencarian teks tidak tertukar)
    setText('8.8', fmtScore(b.condition_score));
    setText('Bekas - Sangat Layak', conditionLabel(b.condition_score));

    // ---- breadcrumb & lencana
    setText('Bumi Manusia (Pramoedya Ananta Toer)', `${b.title} (${b.author})`);
    setText('Sastra & Fiksi', b.genre);
    setText('Novel Sejarah', conditionLabel(b.condition_score));
    const stock = findContains('Stok 1 Eks'); if (stock) stock.nodeValue = `Stok ${b.stock} eks`;
    setText('ARSIP-SGN/2026/BM-017', `BV-${String(b.id).padStart(4, '0')}`);
    setText('Sastra Klasik Indonesia', b.genre);
    setText('Edisi Koleksi', `Kondisi ${fmtScore(b.condition_score)}/10`);

    // ---- judul: "Judul Utama (keterangan)"
    const h1 = document.querySelector('h1');
    const m = b.title.match(/^(.*?)\s*(\(.*\))\s*$/);
    h1.firstChild.nodeValue = (m ? m[1] : b.title) + ' ';
    const sub = h1.querySelector('span');
    if (m) sub.textContent = m[2]; else sub.remove();

    setText('Pramoedya Ananta Toer', b.author);
    setText('Lentera Dipantara / Hasta Mitra', b.publisher || 'Penerbit tidak dicatat');
    setText('Cetakan ke-17 (2011)', b.year ? `Terbit ${b.year}` : 'Tahun terbit tidak dicatat');
    setText('4.9', b.rating > 0 ? String(Number(b.rating)) : 'Baru');
    setText('(312 ulasan karya serupa)', `(${b.review_count} ulasan)`);
    setText('• Terjual 18 eks oleh penjual ini', '• Dijual langsung oleh BOOKVERSE');

    // ---- foto: hanya sampul (galeri 5 foto khusus buku contoh disembunyikan)
    const img = document.getElementById('main-book-image');
    img.src = cover(b); img.alt = `Sampul ${b.title}`;
    document.querySelectorAll('.thumbnail-btn').forEach(hide);

    // ---- lembar inspeksi
    const row1 = findText('Kerapatan Jilidan: Sangat Kuat');
    const grid = row1 && row1.parentElement.closest('.grid');
    if (grid) {
      const tpl = (icon, color, title, desc) => `<div class="bg-surface-container-lowest p-space-xs rounded-lg flex items-start gap-space-xs">
        <span class="material-symbols-outlined ${color} text-title-md mt-0.5">${icon}</span>
        <div class="flex flex-col"><span class="font-title-md text-title-md text-on-surface">${esc(title)}</span>
        <span class="font-body-sm text-body-sm text-on-surface-variant">${esc(desc)}</span></div></div>`;
      grid.innerHTML =
        tpl('check_circle', 'text-primary', `Skor Kondisi: ${fmtScore(b.condition_score)}/10`, conditionLabel(b.condition_score)) +
        tpl('edit_off', 'text-secondary', 'Catatan Kurator', b.condition_note || 'Tidak ada catatan khusus dari kurator.') +
        (b.pages ? tpl('layers', 'text-primary', `Jumlah Halaman: ${b.pages}`, b.weight_g ? `Berat sekitar ${b.weight_g} gram.` : 'Sesuai data penerbit.') : '');
    }
    const bonus = findContains('Bonus: Gratis sampul plastik'); if (bonus) bonus.nodeValue = ' Dikemas aman oleh tim BOOKVERSE.';

    // ---- tab sinopsis & spesifikasi
    const synH = findText('Sinopsis Resmi');
    if (synH) {
      const ps = [...synH.parentElement.parentElement.querySelectorAll('p')];
      if (ps[0]) ps[0].textContent = b.synopsis || 'Sinopsis belum tersedia.';
      ps.slice(1).forEach((p) => p.remove());
      const quote = findContains('Seorang terpelajar harus sudah berbuat adil');
      if (quote) hide(quote.parentElement.parentElement);
    }
    const cn = findText('Catatan Kurator Sagan');
    if (cn) {
      cn.nodeValue = 'Catatan Kondisi';
      const p = cn.parentElement.parentElement.nextElementSibling;
      if (p) p.textContent = b.condition_note || 'Kurator tidak menambahkan catatan khusus.';
    }
    const who = findText('Aryo Nugroho'); if (who) hide(who.parentElement.parentElement.parentElement);

    const spec = (label, value) => {
      const l = findText(label); if (!l) return;
      if (value == null) hide(l.parentElement.parentElement);
      else { const v = l.parentElement.nextElementSibling; if (v) v.textContent = value; }
    };
    spec('Judul Lengkap', b.title);
    spec('Penulis', b.author);
    spec('Penerbit & Tahun', [b.publisher, b.year].filter(Boolean).join(', ') || '-');
    spec('Nomor ISBN', b.isbn || '-');
    spec('Jumlah Halaman & Berat', [b.pages && `${b.pages} Halaman`, b.weight_g && `${b.weight_g} gram`].filter(Boolean).join(' • ') || '-');
    spec('Dimensi & Format Sampul', null);
    spec('Bahasa & Asal Naskah', null);
    spec('Jenis Kertas', null);
    spec('Kategori Subyek', b.genre);

    // ---- jumlah, total, tombol
    let qty = 1;
    const render = () => {
      if (qtyNum) qtyNum.textContent = qty;
      if (minusBtn) minusBtn.disabled = qty <= 1;
      if (plusBtn) plusBtn.disabled = qty >= b.stock;
      if (remainNode) remainNode.nodeValue = b.stock <= 1 ? 'Tersisa 1 Eks Saja' : `Stok ${b.stock} eks`;
      if (totalNode) totalNode.nodeValue = BV.rupiah(b.price * qty);
      if (buyNode) buyNode.nodeValue = `Beli Sekarang (${BV.rupiah(b.price * qty)})`;
    };
    minusBtn?.addEventListener('click', () => { if (qty > 1) { qty--; render(); } });
    plusBtn?.addEventListener('click', () => { if (qty < b.stock) { qty++; render(); } });
    render();

    window.addToCart = async () => {
      const r = await BVCat.addToCart(b.id, qty);
      toast(r.ok ? `"${b.title}" ditambahkan ke keranjang!` : r.message);
      return r.ok;
    };
    window.buyNow = async () => {
      if (await window.addToCart()) setTimeout(() => { location.href = 'keranjang.html'; }, 700);
    };

    // ---- wishlist
    let saved = (await BVCat.wishIds()).has(b.id);
    const paint = (btn) => {
      const icon = btn.querySelector('.wishlist-icon'), label = btn.querySelector('.wishlist-label');
      icon.innerText = saved ? 'favorite' : 'favorite_border';
      icon.style.fontVariationSettings = `'FILL' ${saved ? 1 : 0}`;
      icon.classList.toggle('text-secondary', saved);
      if (label) label.innerText = saved ? 'Tersimpan di Rak Impian' : 'Simpan ke Rak Impian';
    };
    const wbtn = document.querySelector('.wishlist-icon')?.closest('button');
    if (wbtn) paint(wbtn);
    window.toggleWishlist = async (btn) => {
      const r = await BVCat.setWish(b.id, !saved);
      if (!r.ok) return toast(r.message);
      saved = !saved; paint(btn);
      toast(saved ? 'Buku disimpan ke Rak Impian kamu!' : 'Dihapus dari Rak Impian.');
    };

    // ---- "Pembaca Buku Ini Juga Membaca": buku sejenis dari database
    const recH = findText('Pembaca Buku Ini Juga Membaca');
    const recSection = recH && recH.parentElement.closest('section');
    if (recSection) {
      const { data: all } = await sb.from('books').select('*').eq('status', 'aktif').gt('stock', 0).order('id').limit(60);
      const others = (all || []).filter((o) => o.id !== b.id)
        .sort((x, y) => (y.genre === b.genre) - (x.genre === b.genre)).slice(0, 4);
      const recGrid = recSection.querySelector('.grid');
      if (!others.length || !recGrid) hide(recSection);
      else {
        const link = findContains('Lihat Koleksi Sastra Sejarah Lainnya');
        if (link) link.nodeValue = ` Lihat Koleksi ${b.genre} Lainnya `;
        recGrid.innerHTML = others.map((o) => `
<div class="rec-card bg-surface-container rounded-xl p-space-sm flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow group cursor-pointer" data-id="${o.id}">
  <div class="flex flex-col gap-space-xs">
    <div class="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-surface-container-highest shadow-sm">
      <img alt="Sampul ${esc(o.title)}" class="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300" src="${esc(cover(o))}" loading="lazy">
      <span class="absolute top-2 right-2 bg-surface/90 backdrop-blur-sm text-primary font-label-sm text-label-sm px-2 py-0.5 rounded font-bold shadow-sm">${esc(conditionLabel(o.condition_score))}</span>
    </div>
    <div class="flex flex-col pt-1">
      <span class="font-label-sm text-label-sm text-outline truncate">${esc(o.author)}</span>
      <h4 class="font-headline-sm text-title-md text-primary font-bold line-clamp-1 group-hover:text-secondary transition-colors">${esc(o.title)}</h4>
      <div class="flex items-center gap-1 text-[11px] text-on-surface-variant mt-0.5">
        ${o.review_count > 0 ? `<span class="material-symbols-outlined text-[13px] text-tertiary-fixed-dim fill-current">star</span><span class="font-semibold text-on-surface">${esc(o.rating)}</span><span>(${esc(o.review_count)} ulasan)</span>` : '<span>Baru</span>'}
      </div>
    </div>
  </div>
  <div class="mt-space-sm pt-space-xs flex flex-col gap-2">
    <div class="flex items-baseline gap-1.5">
      <span class="font-title-md text-title-md text-primary font-bold">${esc(BV.rupiah(o.price))}</span>
      <span class="font-label-sm text-label-sm text-outline line-through">${esc(BV.rupiah(o.original_price))}</span>
    </div>
    <button class="rec-add w-full py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#C78B1D] text-[#1F1A18] font-title-md text-body-sm font-semibold flex items-center justify-center gap-1 transition-colors" data-id="${o.id}">
      <span class="material-symbols-outlined text-[16px]">add_shopping_cart</span> + Keranjang
    </button>
  </div>
</div>`).join('');
        recGrid.addEventListener('click', async (e) => {
          const card = e.target.closest('.rec-card'); if (!card) return;
          const oid = Number(card.dataset.id);
          if (e.target.closest('.rec-add')) {
            const r = await BVCat.addToCart(oid, 1);
            const o = others.find((x) => x.id === oid);
            return toast(r.ok ? `"${o.title}" ditambahkan ke keranjang!` : r.message);
          }
          location.href = 'detail-buku.html?id=' + oid;
        });
      }
    }

    BVCat.refreshBadges();
  }
  init();
})();
