/* Lacak pesanan: data dari tabel orders / order_items / order_events (hanya milik akun sendiri). */
(function () {
  const { esc } = BVCat;
  const $ = (id) => document.getElementById(id);
  const rp = BV.rupiah;
  const code = new URLSearchParams(location.search).get('code');
  let order = null;

  const STATUS = {
    menunggu_bayar: ['Menunggu Pembayaran', 'bg-tertiary-fixed text-on-tertiary-fixed'],
    dikemas: ['Sedang Dikemas', 'bg-secondary-fixed text-on-secondary-fixed'],
    dikirim: ['Sedang Dikirim', 'bg-primary-fixed text-on-primary-fixed'],
    selesai: ['Pesanan Selesai', 'bg-primary text-on-primary'],
    dibatalkan: ['Dibatalkan', 'bg-error-container text-on-error-container'],
  };
  const SHIP = { reguler: 'SiCepat / J&T Reguler', instant: 'Gojek / Grab Instant', pickup: 'Ambil di Hub Sagan' };
  const PAY = { qris: 'QRIS', bca_va: 'BCA Virtual Account', other_va: 'Virtual Account', cod: 'COD / Bayar di Hub' };
  const fmt = (iso) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace(/\./g, ':') + ' WIB';

  function toast(msg) { alert(msg); }

  function render() {
    const o = order;
    $('trkLoading').classList.add('hidden'); $('trkContent').classList.remove('hidden');
    $('trkCode').textContent = o.code; $('trkDate').textContent = 'Dipesan ' + fmt(o.created_at);
    const [label, cls] = STATUS[o.status]; const st = $('trkStatus'); st.textContent = label; st.className = `px-space-sm py-1 rounded-full font-title-md text-title-md ${cls}`;
    $('trkMeta').innerHTML = `<span>Pengiriman: <strong class="text-on-surface">${esc(SHIP[o.shipping_method])}</strong></span><span>Pembayaran: <strong class="text-on-surface">${esc(PAY[o.payment_method])}</strong>${o.payment_status === 'paid' ? ' • Lunas' : ''}</span>`;
    const resi = $('trkResi');
    if (o.tracking_number) { resi.classList.remove('hidden'); resi.classList.add('flex'); $('trkResiNo').textContent = o.tracking_number; } else resi.classList.add('hidden');

    // tahapan
    const reached = { menunggu_bayar: 1, dikemas: 2, dikirim: 3, selesai: 4, dibatalkan: 0 }[o.status];
    const names = ['Pesanan Dibuat', 'Dikemas', o.shipping_method === 'pickup' ? 'Siap Diambil' : 'Dikirim', 'Selesai'];
    $('trkSteps').innerHTML = names.map((n, i) => {
      const on = i < reached;
      return `<li class="flex flex-col items-center text-center gap-1"><span class="w-8 h-8 rounded-full flex items-center justify-center ${on ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}"><span class="material-symbols-outlined text-[18px]">${on ? 'check' : 'radio_button_unchecked'}</span></span><span class="font-label-md text-label-md ${on ? 'text-primary font-bold' : 'text-on-surface-variant'}">${n}</span></li>`;
    }).join('');
    const canc = $('trkCancelled');
    if (o.status === 'dibatalkan') { canc.classList.remove('hidden'); canc.textContent = o.payment_status === 'refund' ? 'Pesanan dibatalkan. Dana akan dikembalikan ke metode pembayaranmu.' : 'Pesanan dibatalkan dan stok buku sudah dikembalikan.'; } else canc.classList.add('hidden');

    // tombol aksi
    const btn = (id, text, cls) => `<button id="${id}" class="px-space-md py-space-xs rounded-lg font-title-md text-title-md ${cls}" type="button">${text}</button>`;
    let acts = '';
    if (o.status === 'menunggu_bayar') acts += `<a href="bayar.html?code=${encodeURIComponent(o.code)}" class="px-space-md py-space-xs rounded-lg font-title-md text-title-md bg-tertiary-fixed-dim text-on-tertiary-fixed font-bold">Bayar Sekarang</a>`;
    if (o.status === 'dikirim') acts += btn('actConfirm', o.shipping_method === 'pickup' ? 'Konfirmasi Sudah Diambil' : 'Konfirmasi Pesanan Diterima', 'bg-primary text-on-primary');
    if (['menunggu_bayar', 'dikemas'].includes(o.status)) acts += btn('actCancel', 'Batalkan Pesanan', 'border border-outline text-error hover:bg-error-container');
    if (o.status === 'selesai' || o.status === 'dibatalkan') acts += `<a href="beranda.html#katalog-section" class="px-space-md py-space-xs rounded-lg font-title-md text-title-md bg-primary text-on-primary">Belanja Lagi</a>`;
    $('trkActions').innerHTML = acts;
    $('actConfirm')?.addEventListener('click', () => act('confirm_received'));
    $('actCancel')?.addEventListener('click', () => { if (confirm('Batalkan pesanan ini? Stok buku akan dikembalikan.')) act('cancel_order'); });

    // panel demo
    const demoLabel = { menunggu_bayar: 'Simulasikan Pembayaran', dikemas: 'Simulasikan: Paket Dikirim', dikirim: 'Simulasikan: Paket Diterima' }[o.status];
    $('trkDemo').classList.toggle('hidden', !demoLabel);
    if (demoLabel) $('trkAdvance').textContent = demoLabel;

    // linimasa
    $('trkTimeline').innerHTML = o.order_events.map((e, i) => `<li class="ml-5 relative"><span class="absolute -left-[27px] top-1 w-3 h-3 rounded-full ${i === 0 ? 'bg-primary ring-4 ring-primary-fixed' : 'bg-outline-variant'}"></span>
      <div class="font-title-md text-title-md ${i === 0 ? 'text-primary' : 'text-on-surface'} font-bold">${esc(e.title)}</div>
      <div class="font-label-md text-label-md text-outline">${esc(fmt(e.created_at))}${e.location ? ' • ' + esc(e.location) : ''}</div>
      ${e.description ? `<p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">${esc(e.description)}</p>` : ''}</li>`).join('');

    // ringkasan
    $('trkItems').innerHTML = o.order_items.map((i) => `<div class="flex justify-between gap-3"><div><a class="font-title-md text-title-md text-primary hover:underline" href="detail-buku.html?id=${i.book_id}">${esc(i.title)}</a><p class="font-body-sm text-body-sm text-on-surface-variant">${esc(i.author)}</p><p class="font-label-sm text-label-sm text-outline">${esc(i.condition_label || '')} • ${esc(i.qty)} eks</p></div><span class="font-title-md text-title-md text-on-surface shrink-0">${esc(rp(i.price * i.qty))}</span></div>`).join('');
    const row = (l, v) => `<div class="flex justify-between"><span class="text-on-surface-variant">${l}</span><span class="text-on-surface">${esc(v)}</span></div>`;
    $('trkSummary').innerHTML = row('Subtotal', rp(o.subtotal)) + (o.discount ? row(`Voucher (${esc(o.promo_code || '')})`, '-' + rp(o.discount)) : '')
      + row('Ongkos Kirim', o.shipping_cost ? rp(o.shipping_cost) : 'Gratis') + (o.shipping_subsidy ? row('Subsidi Ongkir', '-' + rp(o.shipping_subsidy)) : '')
      + `<div class="flex justify-between border-t border-outline-variant pt-2 mt-1 font-title-md text-title-md"><span class="text-primary font-bold">Total</span><span class="text-primary font-bold">${esc(rp(o.total))}</span></div>`;
    const a = o.address || {};
    $('trkAddress').innerHTML = `<strong class="text-on-surface">${esc(a.recipient || '')}</strong>${a.phone ? ' • ' + esc(a.phone) : ''}<br>${esc(a.full_address || '')}${a.note ? '<br>Catatan: ' + esc(a.note) : ''}`;
  }

  async function act(fn) {
    const { error } = await sb.rpc(fn, { p_code: code });
    if (error) return toast(BV.errorMsg(error));
    await load();
  }
  async function load() {
    if (!code) { location.replace('profil.html'); return; }
    await sb.rpc('expire_my_orders');
    const { data, error } = await sb.from('orders').select('*, order_items(*), order_events(*)').eq('code', code).maybeSingle();
    if (error || !data) {
      $('trkLoading').classList.add('hidden'); $('trkErrorText').textContent = error ? BV.errorMsg(error) : 'Pesanan tidak ditemukan.';
      $('trkError').classList.remove('hidden'); $('trkError').classList.add('flex'); return;
    }
    data.order_events.sort((a, b) => (b.created_at > a.created_at ? 1 : b.created_at < a.created_at ? -1 : b.id - a.id));
    order = data; render(); BVCat.refreshBadges();
  }
  $('trkAdvance').addEventListener('click', () => act('demo_advance_order'));
  $('trkCopy').addEventListener('click', () => { navigator.clipboard?.writeText(order.tracking_number || ''); $('trkCopy').querySelector('span').textContent = 'check'; setTimeout(() => { $('trkCopy').querySelector('span').textContent = 'content_copy'; }, 1500); });
  load();
})();
