/* Keranjang & Checkout — data dari Supabase.
 * Membaca: tabel cart_items (+ books), addresses.   Menghitung: rpc cart_summary.   Memesan: rpc create_order.
 */
(function () {
  const { esc, cover, conditionLabel, fmtScore, discount } = BVCat;
  const $ = (id) => document.getElementById(id);
  const rp = (n) => BV.rupiah(n);

  const state = { items: [], selected: new Set(), addresses: [], addrId: null, shipping: 'reguler', payment: 'qris', promo: '', busy: false };

  function toast(msg) {
    let c = document.getElementById('bv-toast');
    if (!c) {
      c = document.createElement('div'); c.id = 'bv-toast';
      c.className = 'fixed bottom-6 right-6 z-[60] flex flex-col gap-2 pointer-events-none';
      document.body.appendChild(c);
    }
    const t = document.createElement('div');
    t.className = 'pointer-events-auto bg-primary text-on-primary px-space-md py-space-sm rounded-xl shadow-lg font-body-sm text-body-sm max-w-sm';
    t.textContent = msg; c.appendChild(t); setTimeout(() => t.remove(), 3500);
  }

  // ---------------- data ----------------
  async function loadCart() {
    const { data, error } = await sb.from('cart_items').select('qty, book_id, books(*)').order('book_id');
    if (error) { toast(BV.errorMsg(error)); return; }
    const prev = state.selected, first = state.items.length === 0 && prev.size === 0;
    state.items = data;
    const ids = new Set(data.map((i) => i.book_id));
    state.selected = new Set(first ? [...ids].filter((id) => data.find((d) => d.book_id === id).books) : [...prev].filter((id) => ids.has(id)));
    // item baru yang ditambahkan setelah load pertama ikut terpilih
    if (!first) data.forEach((d) => { if (d.books && !prev.has(d.book_id) && !state.knownIds?.has(d.book_id)) state.selected.add(d.book_id); });
    state.knownIds = ids;
  }
  async function loadAddresses() {
    const { data } = await sb.from('addresses').select('*').order('is_primary', { ascending: false }).order('id');
    state.addresses = data || [];
    if (!state.addresses.some((a) => a.id === state.addrId)) state.addrId = state.addresses.length ? state.addresses[0].id : null;
  }

  // ---------------- tampilan daftar buku ----------------
  function itemHTML(it) {
    const b = it.books;
    const checked = state.selected.has(it.book_id) ? 'checked' : '';
    if (!b) {
      return `<div class="cart-item bg-surface-container-low rounded-xl p-space-md flex items-center justify-between gap-space-sm" data-id="${it.book_id}">
        <span class="font-body-md text-body-md text-on-surface-variant">Buku ini sudah tidak tersedia.</span>
        <button class="delete-item-btn p-1.5 hover:text-error transition-colors flex items-center gap-1 font-body-sm text-body-sm" type="button"><span class="material-symbols-outlined text-title-md">delete</span><span>Hapus</span></button></div>`;
    }
    const maxed = it.qty >= b.stock;
    return `<div class="cart-item bg-surface-container-low rounded-xl p-space-md flex flex-col gap-space-sm transition-all duration-200 hover:shadow-md" data-id="${b.id}">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-space-xs">
      <span class="material-symbols-outlined text-primary text-title-md">storefront</span>
      <span class="font-title-md text-title-md text-on-surface">BOOKVERSE</span>
      <span class="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed">Dikirim dari Hub Sagan</span>
    </div>
    <span class="font-body-sm text-body-sm text-on-surface-variant">Stok ${esc(b.stock)} eks</span>
  </div>
  <div class="flex flex-col sm:flex-row gap-space-md pt-space-xs">
    <div class="flex items-start gap-space-xs shrink-0">
      <input ${checked} class="item-checkbox w-4 h-4 mt-2 rounded accent-primary cursor-pointer" type="checkbox" aria-label="Pilih ${esc(b.title)}">
      <div class="relative w-24 h-36 rounded shadow-sm overflow-hidden shrink-0 bg-surface-container">
        <img class="w-full h-full object-cover" alt="Sampul ${esc(b.title)}" src="${esc(cover(b))}" loading="lazy">
        <span class="absolute top-1 left-1 bg-primary/90 text-on-primary font-label-sm text-[10px] px-1.5 py-0.5 rounded">${esc(it.qty)} eks</span>
      </div>
    </div>
    <div class="flex-1 flex flex-col justify-between">
      <div>
        <div class="flex flex-wrap items-center gap-space-xs mb-1">
          <span class="px-2 py-0.5 rounded-full bg-surface-container text-primary font-label-md text-label-md flex items-center gap-1"><span class="material-symbols-outlined text-[14px]">auto_stories</span> ${esc(conditionLabel(b.condition_score))} (${esc(fmtScore(b.condition_score))}/10)</span>
          ${b.condition_note ? `<span class="font-label-sm text-label-sm text-secondary bg-secondary-fixed/50 px-2 py-0.5 rounded">${esc(b.condition_note)}</span>` : ''}
        </div>
        <a href="detail-buku.html?id=${b.id}" class="font-headline-sm text-headline-sm text-on-surface leading-snug hover:text-primary">${esc(b.title)}</a>
        <p class="font-body-sm text-body-sm text-on-surface-variant">${esc([b.author, b.publisher].filter(Boolean).join(' • '))}</p>
      </div>
      <div class="mt-space-md pt-space-xs flex flex-wrap items-center justify-between gap-space-sm">
        <div class="flex items-baseline gap-space-xs">
          <span class="font-headline-sm text-headline-sm text-primary font-bold">${esc(rp(b.price))}</span>
          <span class="font-body-sm text-body-sm text-outline line-through">${esc(rp(b.original_price))}</span>
          <span class="font-label-sm text-label-sm text-secondary font-bold">Hemat ${discount(b)}%</span>
        </div>
        <div class="flex items-center gap-space-md">
          <div class="flex items-center gap-2 bg-surface-container-lowest px-2 py-1 rounded-lg">
            <button class="qty-minus w-6 h-6 rounded flex items-center justify-center ${it.qty <= 1 ? 'text-outline cursor-not-allowed' : 'text-primary hover:bg-surface-container'}" ${it.qty <= 1 ? 'disabled' : ''} type="button" aria-label="Kurangi"><span class="material-symbols-outlined text-[14px]">remove</span></button>
            <span class="font-title-md text-title-md px-1 text-on-surface">${esc(it.qty)}</span>
            <button class="qty-plus w-6 h-6 rounded flex items-center justify-center ${maxed ? 'text-outline cursor-not-allowed' : 'text-primary hover:bg-surface-container'}" ${maxed ? 'disabled' : ''} type="button" aria-label="Tambah"><span class="material-symbols-outlined text-[14px]">add</span></button>
          </div>
          <div class="flex items-center gap-space-xs text-on-surface-variant">
            <button class="wish-item-btn p-1.5 hover:text-primary transition-colors flex items-center gap-1 font-body-sm text-body-sm" title="Pindahkan ke Rak Impian" type="button"><span class="material-symbols-outlined text-title-md">bookmark_add</span><span class="hidden sm:inline">Rak Impian</span></button>
            <button class="delete-item-btn p-1.5 hover:text-error transition-colors flex items-center gap-1 font-body-sm text-body-sm" title="Hapus dari Keranjang" type="button"><span class="material-symbols-outlined text-title-md">delete</span><span class="hidden sm:inline">Hapus</span></button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>`;
  }

  function renderItems() {
    const box = $('cartItemsContainer');
    box.innerHTML = state.items.map(itemHTML).join('');
    $('emptyCartState').classList.toggle('hidden', state.items.length > 0);
    const avail = state.items.filter((i) => i.books);
    const n = state.selected.size;
    $('selectedCountLabel').textContent = `(${n} Item Terpilih)`;
    $('selectAll').checked = avail.length > 0 && n === avail.length;
    const totalQty = state.items.reduce((a, i) => a + i.qty, 0);
    const hb = $('headerCartBadge'); if (hb) { hb.textContent = totalQty; hb.classList.toggle('hidden', totalQty === 0); }
  }

  // ---------------- ringkasan ----------------
  async function refreshSummary() {
    const ids = [...state.selected];
    const pay = $('payNowBtn'), payText = $('payNowBtnText'), msg = $('voucherMessage');
    if (!ids.length) {
      for (const id of ['summarySubtotal', 'summaryShippingCost', 'summaryTotal']) $(id).textContent = rp(0);
      $('summaryBookDiscount').textContent = '-' + rp(0);
      $('summaryItemLabel').textContent = 'Total Harga Buku (0 Item)';
      $('summaryShippingSubsidyRow').classList.add('hidden'); $('summaryVoucherRow').classList.add('hidden');
      $('summaryTotalSavings').textContent = 'Total Hemat ' + rp(0);
      payText.textContent = 'Pilih Buku Dulu'; pay.disabled = true; pay.classList.add('opacity-60', 'cursor-not-allowed');
      return;
    }
    const { data: s, error } = await sb.rpc('cart_summary', { p_shipping: state.shipping, p_promo: state.promo || null, p_book_ids: ids });
    if (error) { toast(BV.errorMsg(error)); return; }
    if (s.promo_error) {
      msg.className = 'font-label-sm text-label-sm text-error flex items-center gap-1';
      msg.innerHTML = `<span class="material-symbols-outlined text-[14px]">error</span> ${esc(s.promo_error)}`;
      state.promo = '';
    } else if (s.promo) {
      msg.className = 'font-label-sm text-label-sm text-primary flex items-center gap-1';
      msg.innerHTML = `<span class="material-symbols-outlined text-[14px]">check_circle</span> Kode ${esc(s.promo.code)} diterapkan (${esc(s.promo.description || '')})`;
    }
    $('summaryItemLabel').textContent = `Total Harga Buku (${s.items_count} Item)`;
    $('summarySubtotal').textContent = rp(s.subtotal + s.book_savings);
    $('summaryBookDiscount').textContent = '-' + rp(s.book_savings);
    $('summaryShippingCost').textContent = s.shipping_cost ? rp(s.shipping_cost) : 'Gratis';
    $('summaryShippingSubsidyRow').classList.toggle('hidden', !s.shipping_subsidy);
    $('summaryShippingSubsidy').textContent = '-' + rp(s.shipping_subsidy);
    $('summaryVoucherRow').classList.toggle('hidden', !s.promo || !s.discount);
    if (s.promo) { $('summaryVoucherLabel').textContent = `Voucher Diskon (${s.promo.code})`; $('summaryVoucherDiscount').textContent = '-' + rp(s.discount); }
    $('summaryTotal').textContent = rp(s.total);
    $('summaryTotalSavings').textContent = 'Total Hemat ' + rp(s.total_savings);
    payText.textContent = `Bayar Sekarang (${rp(s.total)})`;
    pay.disabled = state.busy; pay.classList.toggle('opacity-60', state.busy);
    state.summary = s;
  }

  // ---------------- alamat ----------------
  function renderAddress() {
    const box = $('addressContent');
    if (state.shipping === 'pickup') {
      box.innerHTML = `<p class="font-title-md text-title-md text-on-surface font-bold">Click &amp; Collect — Hub BOOKVERSE Sagan</p>
        <p class="font-body-md text-body-md text-on-surface mt-1">Jln TB Simatupang No. 6, Tanjung Barat, Jakarta Selatan</p>
        <p class="font-body-sm text-body-sm text-on-surface-variant">Buka 10.00 – 21.00 WIB. Tidak perlu alamat pengiriman.</p>`;
      return;
    }
    const a = state.addresses.find((x) => x.id === state.addrId);
    if (!a) {
      box.innerHTML = `<p class="font-title-md text-title-md text-on-surface font-bold">Belum ada alamat pengiriman</p>
        <p class="font-body-sm text-body-sm text-on-surface-variant mt-1">Tambahkan alamat dulu agar pesananmu bisa dikirim.</p>
        <a href="alamat.html" class="inline-flex mt-space-xs px-space-sm py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md">Tambah Alamat</a>`;
      return;
    }
    const select = state.addresses.length > 1
      ? `<select id="addressSelect" class="mt-space-xs bg-surface-container-lowest border border-outline-variant rounded-lg px-2 py-1 font-body-sm text-body-sm">${state.addresses.map((x) => `<option value="${x.id}" ${x.id === a.id ? 'selected' : ''}>${esc(x.label)}${x.is_primary ? ' (Utama)' : ''}</option>`).join('')}</select>` : '';
    box.innerHTML = `<div class="flex items-center gap-space-xs mb-1"><span class="font-title-md text-title-md text-on-surface font-bold">${esc(a.recipient)}</span>
      <span class="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm">${esc(a.label)}${a.is_primary ? ' / Utama' : ''}</span></div>
      <p class="font-body-md text-body-md text-on-surface mt-1">${esc(a.full_address)}</p>
      ${a.note ? `<p class="font-body-sm text-body-sm text-on-surface-variant">Catatan: ${esc(a.note)}</p>` : ''}
      <p class="font-body-sm text-body-sm text-outline mt-1">Kontak: ${esc(a.phone)}</p>${select}`;
    $('addressSelect')?.addEventListener('change', (e) => { state.addrId = Number(e.target.value); renderAddress(); });
  }

  // ---------------- opsi pengiriman / pembayaran ----------------
  function styleOptions(selector) {
    document.querySelectorAll(selector).forEach((label) => {
      const on = label.querySelector('input').checked;
      label.classList.toggle('ring-2', on); label.classList.toggle('ring-primary', on);
      label.classList.toggle('bg-surface-container-low', on);
      label.classList.toggle('bg-surface-container', !on); label.classList.toggle('hover:bg-surface-container-high', !on);
    });
  }
  function setRadio(name, value) {
    const r = document.querySelector(`input[name="${name}"][value="${value}"]`); if (r) r.checked = true;
  }
  function onShippingChange(v, fromPayment) {
    state.shipping = v;
    if (v !== 'pickup' && state.payment === 'cod') { state.payment = 'qris'; setRadio('paymentMethod', 'qris'); if (!fromPayment) toast('COD hanya tersedia untuk Ambil di Hub. Pembayaran diubah ke QRIS.'); }
    styleOptions('.shipping-option'); styleOptions('.payment-option'); renderAddress(); refreshSummary();
  }

  // ---------------- aksi ----------------
  async function changeQty(id, delta) {
    const it = state.items.find((i) => i.book_id === id); if (!it || !it.books) return;
    const next = it.qty + delta;
    if (next < 1 || next > it.books.stock) return;
    const { error } = await sb.from('cart_items').update({ qty: next }).eq('book_id', id);
    if (error) return toast(/row-level|violates/i.test(error.message) ? 'Jumlah melebihi stok yang tersedia.' : BV.errorMsg(error));
    await reload();
  }
  async function removeIds(ids) {
    if (!ids.length) return toast('Belum ada buku yang dipilih.');
    const { error } = await sb.from('cart_items').delete().in('book_id', ids);
    if (error) return toast(BV.errorMsg(error));
    ids.forEach((id) => state.selected.delete(id));
    await reload();
  }
  async function reload() { await loadCart(); renderItems(); await refreshSummary(); BVCat.refreshBadges(); }

  async function checkout() {
    if (state.busy) return;
    const ids = [...state.selected];
    if (!ids.length) return toast('Pilih minimal satu buku.');
    if (state.shipping !== 'pickup' && !state.addrId) return toast('Tambahkan alamat pengiriman dulu.');
    state.busy = true; const pay = $('payNowBtn'); pay.disabled = true; pay.classList.add('opacity-60');
    const { data, error } = await sb.rpc('create_order', {
      p_address_id: state.shipping === 'pickup' ? null : state.addrId,
      p_shipping: state.shipping, p_payment: state.payment, p_promo: state.promo || null, p_book_ids: ids });
    state.busy = false;
    if (error) { toast(BV.errorMsg(error)); await reload(); return; }
    if (state.payment === 'cod') {
      const labels = { reguler: 'SiCepat / J&T Reguler', instant: 'Gojek / Grab Instant', pickup: 'Click & Collect Hub Sagan' };
      $('modalOrderId').textContent = data.code; $('modalItemCount').textContent = `${ids.length} Judul`;
      $('modalShipping').textContent = labels[state.shipping]; $('modalPayment').textContent = 'COD / Bayar di Hub';
      $('modalTotal').textContent = rp(data.total);
      const m = $('orderSuccessModal'); m.classList.remove('hidden'); m.classList.add('flex');
      $('closeModalBtn').onclick = () => { location.href = 'lacak.html?code=' + encodeURIComponent(data.code); };
      BVCat.refreshBadges();
    } else {
      location.href = 'bayar.html?code=' + encodeURIComponent(data.code);
    }
  }

  // ---------------- pasang event ----------------
  function bind() {
    $('cartItemsContainer').addEventListener('click', (e) => {
      const card = e.target.closest('.cart-item'); if (!card) return;
      const id = Number(card.dataset.id);
      if (e.target.closest('.qty-minus')) return changeQty(id, -1);
      if (e.target.closest('.qty-plus')) return changeQty(id, +1);
      if (e.target.closest('.delete-item-btn')) return removeIds([id]);
      if (e.target.closest('.wish-item-btn')) return BVCat.setWish(id, true).then((r) => { if (!r.ok) return toast(r.message); toast('Dipindahkan ke Rak Impian.'); return removeIds([id]); });
    });
    $('cartItemsContainer').addEventListener('change', (e) => {
      if (!e.target.classList.contains('item-checkbox')) return;
      const id = Number(e.target.closest('.cart-item').dataset.id);
      e.target.checked ? state.selected.add(id) : state.selected.delete(id);
      renderItemsLight(); refreshSummary();
    });
    $('selectAll').addEventListener('change', (e) => {
      state.selected = new Set(e.target.checked ? state.items.filter((i) => i.books).map((i) => i.book_id) : []);
      document.querySelectorAll('.item-checkbox').forEach((c) => { c.checked = e.target.checked; });
      renderItemsLight(); refreshSummary();
    });
    $('deleteSelectedBtn').addEventListener('click', () => removeIds([...state.selected]));
    document.querySelectorAll('input[name="shipping"]').forEach((r) => r.addEventListener('change', () => onShippingChange(r.value)));
    document.querySelectorAll('input[name="paymentMethod"]').forEach((r) => r.addEventListener('change', () => {
      state.payment = r.value;
      if (r.value === 'cod' && state.shipping !== 'pickup') { setRadio('shipping', 'pickup'); toast('COD hanya untuk Ambil di Hub, pengiriman diubah.'); onShippingChange('pickup', true); }
      else styleOptions('.payment-option');
    }));
    $('quickHubSelectBtn').addEventListener('click', () => { setRadio('shipping', 'pickup'); onShippingChange('pickup'); });
    $('changeAddressBtn').addEventListener('click', () => { location.href = 'alamat.html'; });
    $('changePromoBtn').addEventListener('click', () => { location.href = 'promo.html'; });
    $('applyVoucherBtn').addEventListener('click', () => {
      state.promo = $('voucherInput').value.trim().toUpperCase();
      if (!state.promo) { $('voucherMessage').innerHTML = ''; }
      refreshSummary();
    });
    $('voucherInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('applyVoucherBtn').click(); });
    $('payNowBtn').addEventListener('click', checkout);
  }
  function renderItemsLight() {   // hanya perbarui label & centang "pilih semua" tanpa menggambar ulang kartu
    const avail = state.items.filter((i) => i.books);
    $('selectedCountLabel').textContent = `(${state.selected.size} Item Terpilih)`;
    $('selectAll').checked = avail.length > 0 && state.selected.size === avail.length;
  }

  async function init() {
    const u = await BV.user(); if (!u) return;
    bind();
    await Promise.all([loadCart(), loadAddresses()]);
    renderItems(); renderAddress();
    styleOptions('.shipping-option'); styleOptions('.payment-option');
    await refreshSummary();
    BVCat.refreshBadges();
  }
  init();
})();
