/* Rak Impian (wishlist): tabel wishlist + books. Buku yang sudah habis tidak terbaca (RLS), jadi tampil sebagai "tidak tersedia". */
(function () {
  const { esc, cover, conditionLabel, fmtScore } = BVCat;
  const $ = (id) => document.getElementById(id);
  let rows = [], filter = 'semua', sort = 'terbaru';
  const kind = (r) => (!r.books ? 'habis' : r.books.stock <= 1 ? 'terbatas' : 'tersedia');
  const toast = (m) => { const t = $('pgToast'); $('pgToastText').textContent = m; t.classList.remove('hidden'); t.classList.add('flex'); setTimeout(() => { t.classList.add('hidden'); t.classList.remove('flex'); }, 3000); };

  function card(r) {
    const k = kind(r), b = r.books;
    if (!b) return `<div class="wl-card bg-surface-container rounded-xl p-space-sm flex flex-col justify-between gap-space-sm" data-id="${r.book_id}"><div class="aspect-[2/3] rounded-lg bg-surface-container-high flex items-center justify-center text-outline"><span class="material-symbols-outlined text-[40px]">block</span></div><p class="font-body-sm text-body-sm text-on-surface-variant">Buku ini sudah tidak tersedia.</p><button class="wl-remove font-label-md text-label-md text-error text-left" type="button">Hapus dari Rak Impian</button></div>`;
    const tag = k === 'terbatas' ? ['Stok 1 Tersisa', 'bg-tertiary-fixed text-on-tertiary-fixed'] : ['Tersedia', 'bg-primary-fixed text-on-primary-fixed'];
    return `<div class="wl-card bg-surface-container-lowest rounded-xl p-space-sm flex flex-col justify-between shadow-sm" data-id="${b.id}">
  <a href="detail-buku.html?id=${b.id}" class="flex flex-col gap-space-xs"><div class="relative aspect-[2/3] rounded-lg overflow-hidden bg-surface-container"><img class="w-full h-full object-cover" alt="Sampul ${esc(b.title)}" src="${esc(cover(b))}" loading="lazy"><span class="absolute top-2 left-2 px-2 py-0.5 rounded font-label-sm text-label-sm font-bold ${tag[1]}">${tag[0]}</span></div>
  <h3 class="font-title-md text-title-md text-primary font-bold line-clamp-2">${esc(b.title)}</h3><p class="font-body-sm text-body-sm text-on-surface-variant">${esc(b.author)}</p>
  <span class="font-label-md text-label-md text-on-surface-variant">${esc(conditionLabel(b.condition_score))} ${esc(fmtScore(b.condition_score))}/10</span></a>
  <div class="pt-space-sm flex flex-col gap-2"><div class="flex items-baseline gap-2"><span class="font-title-md text-title-md text-primary font-bold">${esc(BV.rupiah(b.price))}</span><span class="font-label-sm text-label-sm text-outline line-through">${esc(BV.rupiah(b.original_price))}</span></div>
  <button class="wl-cart w-full py-2 rounded-lg bg-tertiary-fixed-dim hover:bg-on-tertiary-container text-on-tertiary-fixed font-title-md text-body-sm font-bold" type="button">Pindah ke Keranjang</button>
  <button class="wl-remove font-label-md text-label-md text-on-surface-variant hover:text-error" type="button">Hapus</button></div></div>`;
  }

  function render() {
    const count = (k) => (k === 'semua' ? rows.length : rows.filter((r) => kind(r) === k).length);
    document.querySelectorAll('#wlChips .chip').forEach((c) => {
      const k = c.dataset.k, on = k === filter;
      c.className = 'chip px-3.5 py-1.5 rounded-full font-title-md text-[13px] whitespace-nowrap ' + (on ? 'bg-primary text-on-primary font-semibold shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high');
      c.textContent = `${{ semua: 'Semua', tersedia: 'Tersedia', terbatas: 'Stok Terbatas', habis: 'Tidak Tersedia' }[k]} (${count(k)})`;
    });
    $('wlSub').textContent = `${rows.length} buku tersimpan • Pantau ketersediaan & skor kurasi buku incaranmu`;
    let list = rows.filter((r) => filter === 'semua' || kind(r) === filter);
    if (sort === 'termurah') list = [...list].sort((a, b) => (a.books ? a.books.price : 1e12) - (b.books ? b.books.price : 1e12));
    $('wlGrid').innerHTML = list.map(card).join('');
    $('wlEmpty').classList.toggle('hidden', list.length > 0); $('wlEmpty').classList.toggle('flex', list.length === 0);
  }

  async function load() {
    const { data, error } = await sb.from('wishlist').select('book_id, created_at, books(*)').order('created_at', { ascending: false });
    if (error) { $('wlSub').textContent = BV.errorMsg(error); return; }
    rows = data; render(); BVCat.refreshBadges();
  }

  $('wlChips').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) { filter = c.dataset.k; render(); } });
  $('wlSort').addEventListener('change', (e) => { sort = e.target.value; render(); });
  $('wlGrid').addEventListener('click', async (e) => {
    const card = e.target.closest('.wl-card'); if (!card) return;
    const id = Number(card.dataset.id);
    if (e.target.closest('.wl-remove')) { const r = await BVCat.setWish(id, false); if (!r.ok) return toast(r.message); toast('Dihapus dari Rak Impian.'); return load(); }
    if (e.target.closest('.wl-cart')) {
      const r = await BVCat.addToCart(id, 1); if (!r.ok) return toast(r.message);
      await BVCat.setWish(id, false); toast('Dipindahkan ke keranjang.'); load();
    }
  });
  load();
})();
