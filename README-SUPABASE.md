# BOOKVERSE — toko buku online (dijual langsung oleh BOOKVERSE)

HTML statis + Supabase. Tidak perlu Node.js atau server; buka `public/` dengan Live Server.

## Urutan pasang (SQL Editor Supabase, satu file satu kali Run)
1. `supabase/00_reset.sql` — HANYA jika sebelumnya sudah memasang skema lama (titip jual / mahasiswa). Menghapus data uji.
2. `supabase/01_schema.sql` — tabel, aturan keamanan (RLS), fungsi toko, 18 buku, 3 voucher.
3. `supabase/02_covers.sql` — foto sampul 14 buku.
4. Authentication → Sign In / Providers → Email → matikan **Confirm email**.
5. Buka `public/test-koneksi.html` → semua centang hijau, lalu `public/index.html`.

## Alur toko yang berjalan
Katalog → detail → keranjang (jumlah, centang, voucher, ongkir) → alamat → checkout → halaman **Pembayaran**
(QRIS / Virtual Account, hitung mundur 24 jam, simulator gateway) → **Lacak Pesanan** → konfirmasi diterima (+Koin Baca).

## Peta file
| Bagian | File |
|---|---|
| Database & fungsi | `supabase/01_schema.sql` (`cart_summary`, `create_order`, `pay_order`, `cancel_order`, `confirm_received`, `expire_my_orders`, `demo_advance_order`) |
| Halaman | `public/*.html` — beranda, detail-buku, promo, komunitas, tentang, keranjang, bayar, lacak, profil, wishlist, alamat, index (login) |
| Logika halaman | `public/js/*.js` (satu file per halaman; `bv.js` = login & header, `catalog.js` = fungsi bersama) |
| Kunci Supabase | `public/js/supabase-config.js` (hanya URL + publishable key; JANGAN taruh secret key) |

## Mengelola buku & pesanan (kamu = admin toko)
- Tambah/ubah buku: Supabase → Table Editor → `books` (status `aktif`, stok > 0 agar tampil). Browser tidak bisa menulis tabel ini.
- Pada toko sungguhan, status `dikemas → dikirim` diubah admin. Untuk demo, tombol **Panel Demo** di halaman Lacak memanggil `demo_advance_order`.

## Yang disederhanakan (jujur)
- **Pembayaran = simulasi.** `pay_order` dipanggil dari tombol; di produksi diganti webhook Midtrans/Xendit (butuh server/Edge Function + kunci rahasia).
- Hapus `demo_advance_order` dan panel demo sebelum dipakai sungguhan.
- Voucher contoh (`SELAMATDATANG`, `BUNDLEBACA`, `ONGKIRHEMAT`) hanya data awal; ubah di tabel `promos`.
- Tidak ada: login Google/nomor ponsel, ulasan buku, upload foto, notifikasi email, pengaturan notifikasi.
- Buku yang habis tidak bisa dibaca browser (RLS), jadi di wishlist tampil "tidak tersedia".
- Email `halo@bookverse.id` di halaman Tentang hanya contoh — ganti dengan kontak aslimu.
