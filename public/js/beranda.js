/* Beranda: katalog buku dari Supabase (tabel books). */
(function () {
  const { esc, cover, conditionKey, conditionLabel, fmtScore, discount, genreKey } = BVCat;

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto bg-primary text-on-primary px-space-md py-space-sm rounded-xl shadow-lg flex items-center gap-space-xs text-body-sm font-body-sm transition-all duration-300 translate-y-2 opacity-0';
    toast.innerHTML = `<span class="material-symbols-outlined text-tertiary-fixed-dim text-base">check_circle</span><span>${esc(message)}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));
    setTimeout(() => { toast.classList.add('translate-y-2', 'opacity-0'); setTimeout(() => toast.remove(), 300); }, 3000);
  }

  const state = { search: '', tabFilter: 'all', genre: 'all', conditionFilter: 'all', sortOrder: 'default' };
  let rows = [];
  let wished = new Set();

  const grid = document.getElementById('books-grid');
  const emptyState = document.getElementById('empty-books-state');
  const countLabel = document.getElementById('catalog-count-label');

  function cardHTML(b) {
    const saved = wished.has(b.id);
    const reviews = b.review_count > 0
      ? `<span class="font-bold text-on-surface">${esc(b.rating)}</span><span>(${esc(b.review_count)} ulasan)</span>`
      : `<span>Baru</span>`;
    return `
<div class="book-card bg-surface-container-lowest rounded-xl p-space-sm flex flex-col justify-between shadow-[0_4px_16px_rgba(44,38,35,0.06)] hover:shadow-[0_8px_24px_rgba(44,38,35,0.10)] transition-all duration-200 group cursor-pointer" data-id="${b.id}">
  <div>
    <div class="relative w-full aspect-[2/3] rounded-lg overflow-hidden bg-surface-container mb-space-sm">
      <img class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" alt="Sampul ${esc(b.title)}" src="${esc(cover(b))}" loading="lazy">
      <button aria-label="Simpan Favorit" data-id="${b.id}" data-saved="${saved}" class="wishlist-btn absolute top-2 right-2 w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur text-secondary flex items-center justify-center hover:bg-surface-container-lowest transition-colors shadow">
        <span class="material-symbols-outlined text-base" style="font-variation-settings: 'FILL' ${saved ? 1 : 0};">${saved ? 'favorite' : 'favorite_border'}</span>
      </button>
      <div class="absolute bottom-2 left-2 bg-surface-container-lowest/90 backdrop-blur px-2 py-0.5 rounded text-label-sm font-label-sm text-primary font-bold">Hemat ${discount(b)}%</div>
    </div>
    <div class="flex flex-col gap-1">
      <div class="inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full bg-surface-container-high text-primary font-label-sm text-label-sm">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
        <span>${esc(conditionLabel(b.condition_score))} (${esc(fmtScore(b.condition_score))}/10)</span>
      </div>
      <h3 class="font-headline-sm text-title-md text-primary font-bold line-clamp-1 group-hover:text-secondary transition-colors">${esc(b.title)}</h3>
      <p class="font-body-sm text-body-sm text-on-surface-variant">${esc(b.author)}</p>
      <div class="flex items-center gap-1 text-label-sm font-label-sm text-outline pt-1">
        <span class="material-symbols-outlined text-tertiary-fixed-dim text-sm" style="font-variation-settings: 'FILL' 1;">star</span>
        ${reviews}
      </div>
    </div>
  </div>
  <div class="pt-space-md flex flex-col gap-space-xs">
    <div class="flex items-baseline justify-between">
      <span class="font-headline-sm text-headline-sm text-primary font-bold">${esc(BV.rupiah(b.price))}</span>
      <span class="font-body-sm text-body-sm line-through text-outline">${esc(BV.rupiah(b.original_price))}</span>
    </div>
    <button class="add-to-cart-btn w-full py-2 px-space-xs bg-tertiary-fixed-dim hover:bg-on-tertiary-container text-on-tertiary-fixed font-title-md text-body-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm" data-id="${b.id}">
      <span class="material-symbols-outlined text-base">shopping_bag</span><span>Beli Cepat</span>
    </button>
  </div>
</div>`;
  }

  function matches(b) {
    const q = state.search;
    if (q && !b.title.toLowerCase().includes(q) && !b.author.toLowerCase().includes(q)) return false;
    const ck = conditionKey(b.condition_score);
    if (state.tabFilter === 'baru' && ck !== 'baru') return false;
    if (state.tabFilter === 'mulus' && ck !== 'mulus') return false;
    if (state.tabFilter === 'murah' && b.price >= 50000) return false;
    if (state.genre !== 'all' && genreKey(b.genre) !== state.genre) return false;
    if (state.conditionFilter !== 'all' && ck !== state.conditionFilter) return false;
    return true;
  }

  function render() {
    const list = rows.filter(matches);
    if (state.sortOrder === 'asc') list.sort((a, b) => a.price - b.price);
    if (state.sortOrder === 'desc') list.sort((a, b) => b.price - a.price);
    grid.innerHTML = list.map(cardHTML).join('');
    emptyState?.classList.toggle('hidden', list.length > 0);
    if (countLabel) countLabel.textContent = `Menampilkan ${list.length} dari ${rows.length} buku aktif siap kirim`;
  }

  // ---- pencarian, filter, urutan (sama seperti sebelumnya, kini atas data dari database)
  const headerSearch = document.getElementById('header-search');
  const mainSearch = document.getElementById('main-book-search');
  function handleSearchInput(val, scroll = false) {
    state.search = val.trim().toLowerCase();
    if (headerSearch && headerSearch.value !== val) headerSearch.value = val;
    if (mainSearch && mainSearch.value !== val) mainSearch.value = val;
    render();
    if (scroll) document.getElementById('katalog-section')?.scrollIntoView({ behavior: 'smooth' });
  }
  [headerSearch, mainSearch].forEach((el) => {
    el?.addEventListener('input', (e) => handleSearchInput(e.target.value));
    el?.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleSearchInput(e.target.value, true); });
  });
  document.getElementById('main-search-btn')?.addEventListener('click', () => handleSearchInput(mainSearch?.value || '', true));
  document.querySelectorAll('.quick-tag-btn').forEach((btn) => btn.addEventListener('click', () => {
    const q = btn.dataset.query || ''; handleSearchInput(q, true); showToast(`Menampilkan hasil untuk "${q}"`);
  }));

  const filterContainer = document.getElementById('category-filters');
  if (filterContainer) {
    const buttons = filterContainer.querySelectorAll('button');
    buttons.forEach((button) => button.addEventListener('click', () => {
      buttons.forEach((b) => { b.className = 'px-space-md py-1.5 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-title-md text-title-md whitespace-nowrap transition-colors'; });
      button.className = 'px-space-md py-1.5 rounded-full bg-primary text-on-primary font-title-md text-title-md whitespace-nowrap shadow-sm';
      state.tabFilter = button.dataset.filter || 'all';
      render();
    }));
  }
  document.querySelectorAll('.category-card').forEach((card) => card.addEventListener('click', () => {
    state.genre = card.dataset.genre || 'all'; render();
    showToast(`Filter genre: ${card.querySelector('h3')?.textContent || 'Semua Genre'}`);
  }));

  const conditionLabelEl = document.getElementById('condition-label');
  const conditionCycle = [{ key: 'all', label: 'Kondisi: Semua' }, { key: 'mulus', label: 'Kondisi: Bekas Mulus' },
    { key: 'baru', label: 'Kondisi: Baru & Segel' }, { key: 'catatan', label: 'Kondisi: Catatan Rapi' }];
  let ci = 0;
  document.getElementById('condition-filter-btn')?.addEventListener('click', () => {
    ci = (ci + 1) % conditionCycle.length; state.conditionFilter = conditionCycle[ci].key;
    if (conditionLabelEl) conditionLabelEl.textContent = conditionCycle[ci].label; render();
  });
  const sortLabel = document.getElementById('sort-label');
  const sortCycle = [{ key: 'default', label: 'Urutkan: Default' }, { key: 'asc', label: 'Urutkan: Termurah' }, { key: 'desc', label: 'Urutkan: Termahal' }];
  let si = 0;
  document.getElementById('sort-price-btn')?.addEventListener('click', () => {
    si = (si + 1) % sortCycle.length; state.sortOrder = sortCycle[si].key;
    if (sortLabel) sortLabel.textContent = sortCycle[si].label; render();
  });
  document.getElementById('reset-filters-btn')?.addEventListener('click', () => {
    Object.assign(state, { search: '', tabFilter: 'all', genre: 'all', conditionFilter: 'all', sortOrder: 'default' });
    if (headerSearch) headerSearch.value = ''; if (mainSearch) mainSearch.value = '';
    if (conditionLabelEl) conditionLabelEl.textContent = 'Kondisi: Semua'; if (sortLabel) sortLabel.textContent = 'Urutkan: Default';
    ci = 0; si = 0; render(); showToast('Semua filter telah direset');
  });

  // ---- klik pada kartu (delegasi, karena kartu dibuat dinamis)
  grid.addEventListener('click', async (e) => {
    const card = e.target.closest('.book-card');
    if (!card) return;
    const id = Number(card.dataset.id);
    const book = rows.find((r) => r.id === id);
    const wishBtn = e.target.closest('.wishlist-btn');
    if (wishBtn) {
      const on = !wished.has(id);
      const r = await BVCat.setWish(id, on);
      if (!r.ok) return showToast(r.message);
      on ? wished.add(id) : wished.delete(id);
      const icon = wishBtn.querySelector('.material-symbols-outlined');
      wishBtn.dataset.saved = String(on);
      icon.textContent = on ? 'favorite' : 'favorite_border';
      icon.style.fontVariationSettings = `'FILL' ${on ? 1 : 0}`;
      return showToast(on ? 'Disimpan ke daftar favorit!' : 'Dihapus dari daftar favorit');
    }
    if (e.target.closest('.add-to-cart-btn')) {
      const r = await BVCat.addToCart(id, 1);
      return showToast(r.ok ? `"${book.title}" ditambahkan ke keranjang!` : r.message);
    }
    location.href = 'detail-buku.html?id=' + id;
  });

  // tombol "Beli Sekarang" pada kartu Sorotan Pekan Ini
  document.querySelectorAll('[data-book]').forEach((btn) => btn.addEventListener('click', async () => {
    const book = rows.find((r) => r.title.toLowerCase().startsWith(btn.dataset.book.toLowerCase()));
    if (!book) return showToast('Buku ini sedang tidak tersedia.');
    const r = await BVCat.addToCart(book.id, 1);
    showToast(r.ok ? `"${book.title}" ditambahkan ke keranjang!` : r.message);
  }));

  document.getElementById('newsletter-btn')?.addEventListener('click', () => {
    const el = document.getElementById('newsletter-email');
    if (el && el.value.trim()) { showToast('Terima kasih! Kamu telah terdaftar dalam buletin literasi BOOKVERSE.'); el.value = ''; }
    else showToast('Mohon masukkan alamat email terlebih dahulu.');
  });

  // ---- muat data
  async function init() {
    grid.innerHTML = '<p class="col-span-full text-center text-outline py-space-xl">Memuat buku…</p>';
    const [res] = await Promise.all([
      sb.from('books').select('*').eq('status', 'aktif').gt('stock', 0)
        .order('featured', { ascending: false }).order('id', { ascending: true }),
      sb.auth.getSession(),
    ]);
    if (res.error) {
      grid.innerHTML = `<p class="col-span-full text-center text-error py-space-xl">Gagal memuat buku: ${esc(BV.errorMsg(res.error))}<br><small>Pastikan skrip supabase/01_schema.sql sudah dijalankan.</small></p>`;
      return;
    }
    rows = res.data;
    wished = await BVCat.wishIds();
    // jumlah buku per genre pada kartu kategori
    document.querySelectorAll('.category-card').forEach((card) => {
      const key = card.dataset.genre; if (!key || key === 'all') return;
      const span = [...card.querySelectorAll('span')].find((s) => /\d+\s*Buku$/.test(s.textContent.trim()));
      if (span) span.textContent = `${rows.filter((r) => genreKey(r.genre) === key).length} Buku`;
    });
    const more = document.getElementById('load-more-btn');
    if (more) { more.disabled = true; more.querySelector('span').textContent = 'Semua buku sudah ditampilkan'; more.classList.add('opacity-60', 'cursor-default'); }
    render();
    BVCat.refreshBadges();
  }
  init();
})();
