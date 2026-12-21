/* BOOKVERSE — fungsi bersama katalog (dipakai beranda & detail buku).
 * Butuh: sb dan BV dari js/bv.js
 */
(function () {
  // PENTING: semua teks dari database harus lewat esc() sebelum dimasukkan ke HTML (mencegah XSS)
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function wrapLines(text, max, maxLines) {
    const words = String(text).split(/\s+/), lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines);
  }
  // Sampul cadangan (SVG) untuk buku yang belum punya foto
  function placeholder(b) {
    const t = wrapLines(b.title, 16, 4).map((l, i) => `<text x="200" y="${230 + i * 38}" text-anchor="middle" font-family="Georgia,serif" font-size="30" font-weight="bold" fill="#2c2623">${esc(l)}</text>`).join('');
    const a = `<text x="200" y="500" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#6b625b">${esc(wrapLines(b.author, 26, 1)[0] || '')}</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><rect width="400" height="600" fill="#e9e2d8"/><rect x="22" y="22" width="356" height="556" fill="none" stroke="#9a8f84" stroke-width="3"/>${t}${a}</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const cover = (b) => (b.cover_url && /^https:\/\//.test(b.cover_url) ? b.cover_url : placeholder(b));

  const conditionKey = (s) => (s >= 10 ? 'baru' : s >= 9 ? 'mulus' : 'catatan');
  const conditionLabel = (s) => (s >= 10 ? 'Baru & Segel' : s >= 9 ? 'Bekas - Mulus' : s >= 8 ? 'Bekas - Sangat Layak' : 'Bekas - Wajar');
  const fmtScore = (n) => String(Number(n));
  const discount = (b) => Math.round((1 - b.price / b.original_price) * 100);
  const GENRES = { 'Sastra & Fiksi': 'sastra', 'Self-Improvement': 'self-improvement', 'Buku Teks Kuliah': 'kuliah' };
  const genreKey = (g) => GENRES[g] || String(g).toLowerCase().replace(/[^a-z0-9]+/g, '-');

  async function cartCount() {
    const { data } = await sb.from('cart_items').select('qty');
    return (data || []).reduce((a, r) => a + r.qty, 0);
  }
  async function wishIds() {
    const { data } = await sb.from('wishlist').select('book_id');
    return new Set((data || []).map((r) => r.book_id));
  }
  // Badge angka di header (tiap halaman punya markup sedikit berbeda)
  function badgeEl(ids, labels) {
    for (const id of ids) { const el = document.getElementById(id); if (el) return el; }
    for (const l of labels) {
      const host = document.querySelector(`[aria-label="${l}"]`);
      const span = host && [...host.querySelectorAll('span')].reverse().find((s) => !s.classList.contains('material-symbols-outlined'));
      if (span) return span;
    }
    return null;
  }
  async function refreshBadges() {
    const [c, w] = await Promise.all([cartCount(), wishIds()]);
    const pairs = [[badgeEl(['cart-badge'], ['Keranjang Belanja']), c], [badgeEl(['wishlist-badge'], ['Favorit Saya', 'Favorit', 'Wishlist']), w.size]];
    for (const [el, n] of pairs) if (el) { el.textContent = n; el.classList.toggle('hidden', n === 0); }
  }
  document.addEventListener('bv:ready', () => refreshBadges());

  // Tambah ke keranjang. Aturan stok & "bukan buku sendiri" dijaga oleh database (RLS).
  async function addToCart(bookId, qty = 1) {
    const { data: cur, error: e1 } = await sb.from('cart_items').select('qty').eq('book_id', bookId).maybeSingle();
    if (e1) return { ok: false, message: BV.errorMsg(e1) };
    const next = (cur ? cur.qty : 0) + qty;
    const { error } = cur
      ? await sb.from('cart_items').update({ qty: next }).eq('book_id', bookId)
      : await sb.from('cart_items').insert({ book_id: bookId, qty: next });
    if (error) {
      return { ok: false, message: /row-level security|violates/i.test(error.message)
        ? 'Tidak bisa ditambahkan: stok tidak cukup, atau ini buku dari tokomu sendiri.' : BV.errorMsg(error) };
    }
    refreshBadges();
    return { ok: true };
  }

  async function setWish(bookId, on) {
    const { error } = on
      ? await sb.from('wishlist').upsert({ book_id: bookId }, { onConflict: 'user_id,book_id', ignoreDuplicates: true })
      : await sb.from('wishlist').delete().eq('book_id', bookId);
    if (error) return { ok: false, message: BV.errorMsg(error) };
    refreshBadges();
    return { ok: true };
  }

  window.BVCat = { esc, cover, placeholder, conditionKey, conditionLabel, fmtScore, discount, genreKey,
                   cartCount, wishIds, refreshBadges, addToCart, setWish };
})();
