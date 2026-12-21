/* BOOKVERSE — helper Supabase untuk semua halaman.
 * Urutan script di tiap halaman:
 *   <script src="js/vendor/supabase.js"></script>
 *   <script src="js/supabase-config.js"></script>
 *   <script src="js/bv.js"></script>
 * Setelah itu tersedia:  sb (klien Supabase)  dan  BV (fungsi bantu).
 */
(function () {
  const sb = supabase.createClient(window.BV_CONFIG.url, window.BV_CONFIG.key);

  // Terjemahan pesan error Supabase ke bahasa Indonesia
  function errorMsg(err) {
    const m = String((err && (err.message || err.error_description)) || err || '');
    const rules = [
      [/invalid login credentials/i, 'Email atau kata sandi salah.'],
      [/already registered|already been registered/i, 'Email ini sudah terdaftar. Silakan masuk.'],
      [/email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masuk emailmu (atau matikan "Confirm email" di pengaturan Supabase).'],
      [/password should be at least/i, 'Kata sandi terlalu pendek.'],
      [/rate limit|too many/i, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'],
      [/failed to fetch|networkerror|load failed/i, 'Tidak bisa terhubung ke Supabase. Periksa koneksi internetmu.'],
      [/signups? (not allowed|are disabled)/i, 'Pendaftaran sedang dinonaktifkan di pengaturan Supabase.'],
      [/invalid email|unable to validate email/i, 'Alamat email tidak valid.'],
      [/row-level security|permission denied/i, 'Kamu tidak punya izin untuk tindakan ini.'],
    ];
    for (const [re, text] of rules) if (re.test(m)) return text;
    return m || 'Terjadi kesalahan. Coba lagi.';
  }

  window.sb = sb;
  window.BV = {
    errorMsg,
    rupiah: (n) => 'Rp ' + Number(n).toLocaleString('id-ID'),
    async user() {
      const { data } = await sb.auth.getSession();
      return data.session ? data.session.user : null;
    },
    // Panggil di halaman yang hanya boleh dibuka setelah login
    async requireLogin() {
      const u = await BV.user();
      if (!u) location.replace('index.html');
      return u;
    },
    async logout() {
      await sb.auth.signOut();
      location.replace('index.html');
    },
  };
  // ---------- Header: nama akun, avatar, tombol navigasi ----------
  function initialsAvatar(name) {
    const ch = (String(name).trim()[0] || '?').toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#173f2c"/><text x="48" y="62" text-anchor="middle" font-family="Georgia,serif" font-size="46" fill="#f4ead9">${ch}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const shortName = (n) => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[1][0].toUpperCase()}.` : p[0]; };

  async function hydrate() {
    const u = await BV.user();
    if (!u) return;
    let name = (u.user_metadata && u.user_metadata.full_name) || (u.email || '').split('@')[0] || 'Pembaca';
    let profile = null;
    try {
      const { data } = await sb.from('profiles').select('full_name, phone, coins').maybeSingle();
      if (data) { profile = data; if (data.full_name) name = data.full_name; }
    } catch (e) { /* abaikan: header tetap memakai nama dari akun */ }
    BV.me = { id: u.id, email: u.email, name, short: shortName(name), phone: profile && profile.phone, coins: profile ? profile.coins : 0 };
    // teks nama contoh -> nama akun sebenarnya
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue.trim();
      if (t === 'Raihan D.') n.nodeValue = n.nodeValue.replace('Raihan D.', BV.me.short);
      else if (t === 'Raihan Dwi Putra') n.nodeValue = n.nodeValue.replace('Raihan Dwi Putra', name);
    }
    // foto contoh -> avatar inisial
    document.querySelectorAll('img.rounded-full').forEach((img) => {
      const a = (img.getAttribute('alt') || '') + ' ' + (img.dataset.alt || '');
      if (/Raihan|Foto Profil/.test(a)) { img.src = initialsAvatar(name); img.alt = name; }
    });
    // tombol header yang belum punya tujuan
    const go = (sel, url) => document.querySelectorAll(sel).forEach((el) => {
      if (el.tagName === 'A' || el.getAttribute('onclick')) return;
      el.style.cursor = 'pointer'; el.addEventListener('click', () => { location.href = url; });
    });
    go('button[aria-label="Favorit"], button[aria-label="Wishlist"]', 'wishlist.html');
    go('button[aria-label="Keranjang Belanja"]', 'keranjang.html');
    document.querySelectorAll('header button').forEach((el) => {
      if (!el.getAttribute('onclick') && !el.getAttribute('aria-label') && el.textContent.includes(BV.me.short)) {
        el.style.cursor = 'pointer'; el.addEventListener('click', () => { location.href = 'profil.html'; });
      }
    });
    document.querySelectorAll('[data-me]').forEach((el) => {
      const k = el.dataset.me;
      if (k === 'avatar') { el.src = initialsAvatar(name); el.alt = name; } else el.textContent = BV.me[k] || '';
    });
    document.dispatchEvent(new CustomEvent('bv:ready', { detail: BV.me }));
  }
  window.BV.hydrate = hydrate;
  document.addEventListener('DOMContentLoaded', hydrate);
})();
