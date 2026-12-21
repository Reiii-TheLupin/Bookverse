/* Halaman pembayaran: instruksi QRIS / Virtual Account + simulator payment gateway. */
(function () {
  const { esc } = BVCat;
  const $ = (id) => document.getElementById(id);
  const rp = BV.rupiah;
  const code = new URLSearchParams(location.search).get('code');
  let order = null, timer = null;

  // QR "tiruan" untuk simulasi (BUKAN QR sungguhan, tidak bisa dipindai)
  function fakeQR(text) {
    const N = 25; let h = 2166136261;
    for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    const g = Array.from({ length: N }, () => Array.from({ length: N }, () => rnd() > 0.52));
    const finder = (r, c) => { for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      const yy = r + y, xx = c + x; if (yy < 0 || xx < 0 || yy >= N || xx >= N) continue;
      const edge = y === 0 || y === 6 || x === 0 || x === 6, core = y >= 2 && y <= 4 && x >= 2 && x <= 4;
      g[yy][xx] = y >= 0 && y <= 6 && x >= 0 && x <= 6 && (edge || core); } };
    finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
    let rects = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x]) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    return `<svg viewBox="-2 -2 ${N + 4} ${N + 4}" class="w-56 h-56 bg-white rounded-lg p-1 border border-outline-variant" shape-rendering="crispEdges" fill="#1b1b1b" role="img" aria-label="QRIS simulasi">${rects}</svg>`;
  }

  function fmtVA(v) { return String(v).replace(/(\d{4})(?=\d)/g, '$1 '); }

  function renderOrder() {
    const o = order;
    $('payLoading').classList.add('hidden'); $('payContent').classList.remove('hidden');
    $('payCode').textContent = o.code; $('payTotal').textContent = rp(o.total);
    $('payItems').innerHTML = o.order_items.map((i) => `<div class="flex justify-between gap-3 font-body-sm text-body-sm"><span class="text-on-surface">${esc(i.title)} <span class="text-outline">×${esc(i.qty)}</span></span><span class="text-on-surface font-semibold shrink-0">${esc(rp(i.price * i.qty))}</span></div>`).join('');
    const row = (l, v, cls = '') => `<div class="flex justify-between ${cls}"><span class="text-on-surface-variant">${l}</span><span class="text-on-surface">${esc(v)}</span></div>`;
    $('paySummary').innerHTML = row('Subtotal', rp(o.subtotal)) + (o.discount ? row(`Voucher (${esc(o.promo_code || '')})`, '-' + rp(o.discount)) : '')
      + row('Ongkos Kirim', o.shipping_cost ? rp(o.shipping_cost) : 'Gratis') + (o.shipping_subsidy ? row('Subsidi Ongkir', '-' + rp(o.shipping_subsidy)) : '')
      + `<div class="flex justify-between border-t border-outline-variant pt-2 mt-1 font-title-md text-title-md"><span class="text-primary font-bold">Total</span><span class="text-primary font-bold">${esc(rp(o.total))}</span></div>`;
    const a = o.address || {};
    $('payAddress').innerHTML = `${esc(a.recipient || '')}${a.phone ? ' • ' + esc(a.phone) : ''}<br>${esc(a.full_address || '')}`;
    $('payDoneLink').href = 'lacak.html?code=' + encodeURIComponent(o.code);

    const pending = o.status === 'menunggu_bayar';
    ['payInstructions', 'payRealSim'].forEach((id) => $(id).classList.toggle('hidden', !pending));
    $('payDone').classList.toggle('hidden', pending);
    if (pending) renderInstructions();
    else if (o.status === 'dibatalkan') done('cancel_schedule', 'Pesanan Dibatalkan', o.payment_status === 'expired' ? 'Batas waktu pembayaran terlewati, pesanan dibatalkan otomatis.' : 'Pesanan ini sudah dibatalkan.');
    else done('check_circle', 'Pembayaran Diterima', 'Terima kasih! Pesananmu sedang disiapkan oleh tim BOOKVERSE.');
    startCountdown(pending);
  }
  function done(icon, title, text) { $('payDoneIcon').textContent = icon; $('payDoneTitle').textContent = title; $('payDoneText').textContent = text; $('payDone').classList.remove('hidden'); $('payDone').classList.add('flex'); }

  function renderInstructions() {
    const o = order, box = $('payInstructions');
    if (o.payment_method === 'qris') {
      box.innerHTML = `<div class="flex items-center gap-space-xs text-primary"><span class="material-symbols-outlined">qr_code_2</span><h2 class="font-headline-sm text-headline-sm">Bayar dengan QRIS</h2></div>
        <div class="flex flex-col md:flex-row items-center gap-space-md">${fakeQR(o.payment_ref || o.code)}
        <ol class="list-decimal pl-5 font-body-md text-body-md text-on-surface-variant space-y-1"><li>Buka aplikasi bank atau dompet digital.</li><li>Pilih menu <strong>Scan / Bayar</strong>.</li><li>Pindai kode QR di samping, lalu konfirmasi pembayaran sebesar <strong>${esc(rp(o.total))}</strong>.</li></ol></div>
        <p class="font-label-sm text-label-sm text-outline">Simulasi: QR ini tidak dapat dipindai. Gunakan tombol simulator di bawah.</p>`;
    } else {
      const bank = o.payment_method === 'bca_va' ? 'BCA' : 'Mandiri / BNI / BRI';
      box.innerHTML = `<div class="flex items-center gap-space-xs text-primary"><span class="material-symbols-outlined">account_balance</span><h2 class="font-headline-sm text-headline-sm">Transfer Virtual Account ${esc(bank)}</h2></div>
        <div class="bg-surface-container rounded-lg p-space-md flex items-center justify-between gap-3"><div><span class="font-label-md text-label-md text-on-surface-variant block">Nomor Virtual Account</span><span class="font-headline-md text-headline-md text-primary tracking-wider font-bold" id="vaNumber">${esc(fmtVA(o.payment_ref))}</span></div>
        <button id="copyVa" class="px-space-sm py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md flex items-center gap-1" type="button"><span class="material-symbols-outlined text-[18px]">content_copy</span><span>Salin</span></button></div>
        <ol class="list-decimal pl-5 font-body-md text-body-md text-on-surface-variant space-y-1"><li>Buka aplikasi m-banking atau ATM, pilih <strong>Transfer → Virtual Account</strong>.</li><li>Masukkan nomor VA di atas.</li><li>Pastikan nominal <strong>${esc(rp(o.total))}</strong>, lalu konfirmasi.</li></ol>`;
      $('copyVa').addEventListener('click', () => { navigator.clipboard?.writeText(String(o.payment_ref)); $('copyVa').querySelector('span:last-child').textContent = 'Tersalin!'; });
    }
  }

  function startCountdown(pending) {
    clearInterval(timer);
    const el = $('payCountdown');
    if (!pending || !order.payment_expires_at) { el.textContent = '—'; return; }
    const end = new Date(order.payment_expires_at).getTime();
    const tick = () => {
      const left = end - Date.now();
      if (left <= 0) { el.textContent = 'Waktu habis'; $('simPayBtn').disabled = true; $('simPayBtn').classList.add('opacity-50'); clearInterval(timer); return; }
      const p = (n) => String(n).padStart(2, '0');
      el.textContent = `${p(Math.floor(left / 3600000))}:${p(Math.floor(left / 60000) % 60)}:${p(Math.floor(left / 1000) % 60)}`;
    };
    tick(); timer = setInterval(tick, 1000);
  }

  async function load() {
    if (!code) { $('payLoading').classList.add('hidden'); $('payError').classList.remove('hidden'); $('payError').classList.add('flex'); return; }
    await sb.rpc('expire_my_orders');
    const { data, error } = await sb.from('orders').select('*, order_items(*)').eq('code', code).maybeSingle();
    if (error || !data) {
      $('payLoading').classList.add('hidden'); $('payErrorText').textContent = error ? BV.errorMsg(error) : 'Pesanan tidak ditemukan.';
      $('payError').classList.remove('hidden'); $('payError').classList.add('flex'); return;
    }
    order = data; renderOrder();
  }

  $('simPayBtn').addEventListener('click', async () => {
    $('simPayBtn').disabled = true;
    const { error } = await sb.rpc('pay_order', { p_code: code });
    if (error) { $('simPayBtn').disabled = false; alertBox(BV.errorMsg(error)); return; }
    await load(); BVCat.refreshBadges();
  });
  $('cancelBtn').addEventListener('click', async () => {
    if (!confirm('Batalkan pesanan ini? Stok buku akan dikembalikan.')) return;
    const { error } = await sb.rpc('cancel_order', { p_code: code });
    if (error) return alertBox(BV.errorMsg(error));
    await load();
  });
  function alertBox(msg) { alert(msg); }
  load();
})();
