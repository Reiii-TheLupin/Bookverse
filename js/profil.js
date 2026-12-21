/* Profil & riwayat pesanan — data dari Supabase. */
(function () {
  const { esc } = BVCat;
  const $ = (id) => document.getElementById(id);
  const rp = BV.rupiah;
  const STATUS = {
    menunggu_bayar: ['Menunggu Pembayaran', 'bg-tertiary-fixed text-on-tertiary-fixed'],
    dikemas: ['Sedang Dikemas', 'bg-secondary-fixed text-on-secondary-fixed'],
    dikirim: ['Sedang Dikirim', 'bg-primary-fixed text-on-primary-fixed'],
    selesai: ['Pesanan Selesai', 'bg-primary text-on-primary'],
    dibatalkan: ['Dibatalkan', 'bg-error-container text-on-error-container'],
  };
  const TAB = { all: null, 'menunggu-bayar': 'menunggu_bayar', 'sedang-dikemas': 'dikemas', 'dalam-pengiriman': 'dikirim', selesai: 'selesai', dibatalkan: 'dibatalkan' };
  const LABEL = { all: 'Semua Pesanan', 'menunggu-bayar': 'Menunggu Bayar', 'sedang-dikemas': 'Sedang Dikemas', 'dalam-pengiriman': 'Dalam Pengiriman', selesai: 'Selesai', dibatalkan: 'Dibatalkan' };
  let orders = [], tab = 'all', q = '';

  const fmt = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  function toast(msg) {
    const t = $('toastNotification'); if (!t) return alert(msg);
    $('toastMessage').textContent = msg; t.classList.remove('hidden'); t.classList.add('flex'); setTimeout(() => { t.classList.add('hidden'); t.classList.remove('flex'); }, 3000);
  }

  function card(o) {
    const [label, cls] = STATUS[o.status];
    const items = o.order_items.map((i) => `<div class="flex justify-between gap-3"><div><a class="font-title-md text-title-md text-primary hover:underline" href="detail-buku.html?id=${i.book_id}">${esc(i.title)}</a><p class="font-body-sm text-body-sm text-on-surface-variant">${esc(i.author)}</p><p class="font-label-sm text-label-sm text-outline">${esc(i.condition_label || '')} • ${esc(i.qty)} x</p></div><span class="font-title-md text-title-md text-on-surface shrink-0">${esc(rp(i.price * i.qty))}</span></div>`).join('');
    const link = (href, text, primary) => `<a href="${href}" class="px-space-sm py-1.5 rounded-lg font-title-md text-body-sm ${primary ? 'bg-primary text-on-primary' : 'bg-surface-container text-primary hover:bg-surface-container-high'}">${text}</a>`;
    let acts = link('lacak.html?code=' + encodeURIComponent(o.code), 'Rincian &amp; Lacak', o.status === 'dikirim');
    if (o.status === 'menunggu_bayar') acts += link('bayar.html?code=' + encodeURIComponent(o.code), 'Bayar Sekarang', true);
    if (o.status === 'dikirim') acts += `<button class="confirm-btn px-space-sm py-1.5 rounded-lg font-title-md text-body-sm bg-tertiary-fixed-dim text-on-tertiary-fixed font-bold" data-code="${esc(o.code)}" type="button">Konfirmasi Terima</button>`;
    if (o.status === 'selesai' && o.order_items[0]) acts += link('detail-buku.html?id=' + o.order_items[0].book_id, 'Beli Lagi', false);
    return `<article class="order-card bg-surface-container-low rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md" data-code="${esc(o.code)}">
  <div class="flex flex-wrap items-center justify-between gap-2"><div class="font-label-md text-label-md text-on-surface-variant">#${esc(o.code)} • ${esc(fmt(o.created_at))}</div><span class="px-space-sm py-0.5 rounded-full font-label-md text-label-md font-bold ${cls}">${label}</span></div>
  <div class="flex flex-col gap-space-sm">${items}</div>
  ${o.tracking_number ? `<p class="font-body-sm text-body-sm text-on-surface-variant">Resi: <strong class="text-on-surface">${esc(o.tracking_number)}</strong></p>` : ''}
  <div class="flex flex-wrap items-center justify-between gap-space-sm border-t border-outline-variant pt-space-sm"><div><span class="font-body-sm text-body-sm text-on-surface-variant">Total Pesanan:</span> <span class="font-headline-sm text-headline-sm text-primary font-bold">${esc(rp(o.total))}</span>${o.discount ? `<span class="block font-label-sm text-label-sm text-secondary">Hemat ${esc(rp(o.discount))} (voucher ${esc(o.promo_code || '')})</span>` : ''}</div><div class="flex flex-wrap gap-space-xs">${acts}</div></div>
</article>`;
  }

  function render() {
    const want = TAB[tab], needle = q.trim().toLowerCase();
    const list = orders.filter((o) => (!want || o.status === want) && (!needle || o.code.toLowerCase().includes(needle) || o.order_items.some((i) => i.title.toLowerCase().includes(needle))));
    const box = $('ordersContainer');
    box.querySelectorAll('.order-card').forEach((n) => n.remove());
    box.insertAdjacentHTML('beforeend', list.map(card).join(''));
    $('emptyOrdersState').classList.toggle('hidden', list.length > 0); $('emptyOrdersState').classList.toggle('flex', list.length === 0);
    document.querySelectorAll('#orderFilterTabs button').forEach((b) => {
      const k = b.dataset.status, n = TAB[k] ? orders.filter((o) => o.status === TAB[k]).length : orders.length;
      const on = k === tab;
      b.className = b.className.replace(/bg-primary text-on-primary font-semibold shadow-sm|bg-surface-container text-on-surface-variant hover:bg-surface-container-high transition-colors/g, '').trim() + (on ? ' bg-primary text-on-primary font-semibold shadow-sm' : ' bg-surface-container text-on-surface-variant hover:bg-surface-container-high transition-colors');
      const txt = `${LABEL[k]}${k === 'all' || !n ? '' : ' (' + n + ')'}`;
      const sp = b.querySelector('span'); if (sp) sp.textContent = txt; else b.textContent = txt;
    });
    const sending = orders.filter((o) => o.status === 'dikirim').length, badge = $('pfOrderBadge');
    badge.textContent = `${sending} Dikirim`; badge.classList.toggle('hidden', !sending);
  }

  async function init() {
    const u = await BV.user(); if (!u) return;
    await sb.rpc('expire_my_orders');
    const [o, p, w, a] = await Promise.all([
      sb.from('orders').select('*, order_items(*)').order('id', { ascending: false }),
      sb.from('profiles').select('full_name, phone, coins').maybeSingle(),
      sb.from('wishlist').select('book_id', { count: 'exact', head: true }),
      sb.from('addresses').select('id', { count: 'exact', head: true }),
    ]);
    orders = o.data || [];
    if (o.error) toast(BV.errorMsg(o.error));
    $('pfEmail').textContent = u.email; $('pfPhone').textContent = (p.data && p.data.phone) || 'Belum diisi';
    $('pfCoins').textContent = ((p.data && p.data.coins) || 0).toLocaleString('id-ID');
    $('pfWishCount').textContent = w.count || 0; $('pfAddrCount').textContent = `${a.count || 0} Alamat`;
    const done = orders.filter((x) => x.status === 'selesai');
    const books = done.reduce((n, x) => n + x.order_items.reduce((m, i) => m + i.qty, 0), 0);
    const saved = done.reduce((n, x) => n + x.order_items.reduce((m, i) => m + (i.original_price - i.price) * i.qty, 0) + x.discount, 0);
    $('pfBooks').textContent = `${books} Buku Diterima`;
    const name = (p.data && p.data.full_name) || 'Pembaca';
    const impact = $('pfImpact');
    if (books) impact.innerHTML = `Terima kasih, ${esc(name.split(' ')[0])}! Dari <strong class="text-tertiary-fixed font-bold">${books} buku</strong> yang sudah kamu terima, kamu menghemat sekitar <strong class="text-tertiary-fixed font-bold">${esc(rp(saved))}</strong> dibanding membeli buku baru.`;
    else impact.closest('section')?.classList.add('hidden');
    render();
  }

  $('orderFilterTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.status; render(); } });
  $('orderSearchInput').addEventListener('input', (e) => { q = e.target.value; render(); });
  $('ordersContainer').addEventListener('click', async (e) => {
    const b = e.target.closest('.confirm-btn'); if (!b) return;
    const { error } = await sb.rpc('confirm_received', { p_code: b.dataset.code });
    if (error) return toast(BV.errorMsg(error));
    toast('Terima kasih! Pesanan ditandai selesai.'); init();
  });
  init();
})();
