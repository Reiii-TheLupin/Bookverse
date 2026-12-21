-- =====================================================================
--  BOOKVERSE — Reset (jalankan SEKALI sebelum 01_schema.sql versi baru)
--  Menghapus tabel & fungsi lama (model "titip jual" / mahasiswa). Akun login di Authentication TIDAK dihapus.
--  PERINGATAN: semua data keranjang, wishlist, alamat, dan pesanan uji coba ikut terhapus.
-- =====================================================================
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.order_events, public.order_items, public.orders, public.cart_items,
                     public.wishlist, public.addresses, public.promos, public.books, public.profiles cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.addresses_single_primary() cascade;
drop function if exists public.owns_order(bigint) cascade;
drop function if exists public.sells_in_order(bigint) cascade;
drop function if exists public.verify_student(text) cascade;
drop function if exists public.become_seller(text, text) cascade;
