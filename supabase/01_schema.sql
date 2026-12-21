-- =====================================================================
--  BOOKVERSE — Skema database v2 (toko buku online, dijual langsung oleh BOOKVERSE)
--  Cara pakai: Supabase → SQL Editor → New query → tempel SEMUA isi file ini → Run.
--  (Kalau sebelumnya sudah menjalankan skema lama, jalankan 00_reset.sql dulu.)
--  Aman dijalankan ulang: tidak membuat data dobel.
--
--  Menambah / mengubah buku: lewat Supabase → Table Editor → tabel "books" (kamu = admin toko).
-- =====================================================================

-- ---------- 1. TABEL ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  coins integer not null default 0,                    -- "Koin Baca": 1 koin tiap Rp1.000 belanja yang selesai
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id bigint generated always as identity primary key,
  title text not null,
  author text not null,
  publisher text,
  year integer,
  isbn text,
  genre text not null,
  condition_score numeric(3,1) not null check (condition_score between 1 and 10),
  condition_note text,
  price integer not null check (price > 0),
  original_price integer not null,
  stock integer not null default 1 check (stock >= 0),
  synopsis text,
  pages integer,
  weight_g integer,
  rating numeric(3,2) not null default 0,
  review_count integer not null default 0,
  cover_url text,
  is_bundle boolean not null default false,
  featured boolean not null default false,
  status text not null default 'aktif' check (status in ('aktif','nonaktif','terjual')),
  created_at timestamptz not null default now(),
  check (original_price >= price)
);
create index if not exists books_genre_idx on public.books (genre);

create table if not exists public.cart_items (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  qty integer not null default 1 check (qty between 1 and 99),
  primary key (user_id, book_id)
);

create table if not exists public.wishlist (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists public.addresses (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  label text not null,
  recipient text not null,
  phone text not null,
  full_address text not null,
  note text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.promos (
  code text primary key,
  description text,
  percent integer not null default 0,
  flat integer not null default 0,
  min_items integer not null default 0,
  shipping_subsidy integer not null default 0,
  expires_at timestamptz
);

-- Pesanan: TIDAK bisa ditulis langsung dari browser. Dibuat & diubah lewat fungsi database (bagian 3).
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  code text unique,
  user_id uuid not null references public.profiles(id),
  status text not null check (status in ('menunggu_bayar','dikemas','dikirim','selesai','dibatalkan')),
  address jsonb,
  shipping_method text not null,
  shipping_cost integer not null default 0,
  shipping_subsidy integer not null default 0,
  payment_method text not null,
  payment_status text not null default 'pending'
    check (payment_status in ('pending','paid','cod','expired','dibatalkan','refund')),
  payment_ref text,                                    -- nomor Virtual Account / data QRIS
  payment_expires_at timestamptz,
  paid_at timestamptz,
  promo_code text,
  discount integer not null default 0,
  subtotal integer not null,
  total integer not null,
  tracking_number text,
  created_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  book_id bigint not null references public.books(id),
  title text not null,
  author text not null,
  condition_label text,
  price integer not null,
  original_price integer not null,
  qty integer not null
);
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  title text not null,
  description text,
  location text,
  created_at timestamptz not null default now()
);

-- ---------- 2. TRIGGER ----------
-- Saat seseorang mendaftar, otomatis dibuatkan profilnya.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Akun yang sudah ada sebelum skrip ini dijalankan ikut dibuatkan profil
insert into public.profiles (id, full_name)
select id, coalesce(nullif(raw_user_meta_data->>'full_name', ''), split_part(email, '@', 1)) from auth.users
on conflict (id) do nothing;

-- Alamat: alamat pertama otomatis jadi utama; hanya boleh ada satu alamat utama.
create or replace function public.addresses_single_primary()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and not exists (select 1 from public.addresses where user_id = new.user_id) then
    new.is_primary := true;
  end if;
  if new.is_primary then
    update public.addresses set is_primary = false where user_id = new.user_id and id is distinct from new.id;
  end if;
  return new;
end $$;
drop trigger if exists addresses_primary_trg on public.addresses;
create trigger addresses_primary_trg before insert or update on public.addresses
  for each row execute function public.addresses_single_primary();

-- ---------- 3. FUNGSI TOKO (dipanggil dari browser lewat sb.rpc) ----------
-- Fungsi "_nama" = internal, tidak bisa dipanggil dari browser.

create or replace function public._ship_cost(p_method text) returns integer
language sql immutable as $$
  select case p_method when 'reguler' then 10000 when 'instant' then 15000 when 'pickup' then 0 else null::integer end
$$;
create or replace function public._cond_label(s numeric) returns text
language sql immutable as $$
  select case when s >= 10 then 'Baru & Segel' when s >= 9 then 'Bekas - Mulus'
              when s >= 8 then 'Bekas - Sangat Layak' else 'Bekas - Wajar' end
$$;

-- Ringkasan keranjang: subtotal, promo, ongkir, total. Dipakai halaman keranjang DAN checkout (angkanya selalu sama).
create or replace function public.cart_summary(p_shipping text default 'reguler', p_promo text default null,
                                               p_book_ids bigint[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  n integer; sub integer; orig integer; ship integer;
  sub_ship integer := 0; disc integer := 0;
  p public.promos%rowtype; err text; promo jsonb := null;
begin
  if uid is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  ship := public._ship_cost(p_shipping);
  if ship is null then raise exception 'Metode pengiriman tidak dikenal.'; end if;
  select coalesce(sum(c.qty), 0), coalesce(sum(b.price * c.qty), 0), coalesce(sum(b.original_price * c.qty), 0)
    into n, sub, orig
    from public.cart_items c join public.books b on b.id = c.book_id
   where c.user_id = uid and b.status = 'aktif' and (p_book_ids is null or c.book_id = any (p_book_ids));
  if nullif(trim(coalesce(p_promo, '')), '') is not null then
    select * into p from public.promos where code = upper(trim(p_promo));
    if not found then err := 'Kode promo tidak ditemukan.';
    elsif p.expires_at is not null and p.expires_at < now() then err := 'Kode promo sudah kedaluwarsa.';
    elsif n < p.min_items then err := format('Kode ini butuh minimal %s buku.', p.min_items);
    else
      disc := least(sub, floor(sub * p.percent / 100.0)::integer + p.flat);
      if p.shipping_subsidy > 0 and ship > 0 then sub_ship := least(ship, p.shipping_subsidy); end if;
      promo := jsonb_build_object('code', p.code, 'description', p.description);
    end if;
  end if;
  return jsonb_build_object(
    'items_count', n, 'subtotal', sub, 'book_savings', orig - sub,
    'shipping_method', p_shipping, 'shipping_cost', ship, 'shipping_subsidy', sub_ship,
    'promo', promo, 'promo_error', err, 'discount', disc,
    'total', sub - disc + ship - sub_ship, 'total_savings', orig - sub + disc + sub_ship);
end $$;

-- Buat pesanan dari keranjang (semua isi keranjang, atau hanya p_book_ids yang dicentang)
create or replace function public.create_order(p_address_id bigint, p_shipping text, p_payment text,
                                               p_promo text default null, p_book_ids bigint[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); r record; n integer := 0; s jsonb; addr jsonb; a public.addresses%rowtype;
  v_id bigint; v_code text; v_status text; v_pstatus text; v_ref text; v_exp timestamptz := null; v_total integer;
begin
  if uid is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  if p_payment not in ('qris', 'bca_va', 'other_va', 'cod') then raise exception 'Metode pembayaran tidak dikenal.'; end if;
  if public._ship_cost(p_shipping) is null then raise exception 'Metode pengiriman tidak dikenal.'; end if;
  if p_payment = 'cod' and p_shipping <> 'pickup' then
    raise exception 'COD hanya tersedia untuk pilihan "Ambil di Hub".';
  end if;

  -- kunci baris buku, lalu cek stok (mencegah dua pembeli mendapat buku terakhir yang sama)
  for r in select c.book_id, c.qty, b.title, b.stock, b.status
             from public.cart_items c join public.books b on b.id = c.book_id
            where c.user_id = uid and (p_book_ids is null or c.book_id = any (p_book_ids))
            order by c.book_id for update of b
  loop
    n := n + 1;
    if r.status <> 'aktif' or r.stock < r.qty then
      raise exception '"%" sudah tidak tersedia atau stok kurang. Perbarui keranjangmu.', r.title;
    end if;
  end loop;
  if n = 0 then raise exception 'Keranjang kosong.'; end if;

  if p_shipping = 'pickup' then
    addr := jsonb_build_object('label', 'Click & Collect', 'recipient', (select full_name from public.profiles where id = uid),
      'full_address', 'Hub BOOKVERSE Sagan, Jl. Sagan Baru No. 14, Gondokusuman, Yogyakarta');
  else
    select * into a from public.addresses
     where user_id = uid and ((p_address_id is not null and id = p_address_id) or (p_address_id is null and is_primary))
     limit 1;
    if not found then raise exception 'Pilih alamat pengiriman terlebih dahulu.'; end if;
    addr := jsonb_build_object('label', a.label, 'recipient', a.recipient, 'phone', a.phone,
                               'full_address', a.full_address, 'note', a.note);
  end if;

  s := public.cart_summary(p_shipping, p_promo, p_book_ids);
  if s->>'promo_error' is not null then raise exception '%', s->>'promo_error'; end if;
  v_total := (s->>'total')::integer;

  if p_payment = 'cod' then v_status := 'dikemas'; v_pstatus := 'cod';
  else v_status := 'menunggu_bayar'; v_pstatus := 'pending'; v_exp := now() + interval '24 hours'; end if;

  insert into public.orders (user_id, status, address, shipping_method, shipping_cost, shipping_subsidy, payment_method,
                             payment_status, payment_expires_at, promo_code, discount, subtotal, total)
  values (uid, v_status, addr, p_shipping, (s->>'shipping_cost')::integer, (s->>'shipping_subsidy')::integer, p_payment,
          v_pstatus, v_exp, s->'promo'->>'code', (s->>'discount')::integer, (s->>'subtotal')::integer, v_total)
  returning id into v_id;
  v_code := 'BV-' || to_char(now(), 'YYYYMM') || '-' || (8000 + v_id);
  v_ref := case p_payment
             when 'qris' then 'BOOKVERSE|' || v_code || '|' || v_total
             when 'bca_va' then '39017' || lpad(floor(random() * 1e11)::bigint::text, 11, '0')
             when 'other_va' then '88908' || lpad(floor(random() * 1e11)::bigint::text, 11, '0') end;
  update public.orders set code = v_code, payment_ref = v_ref where id = v_id;

  insert into public.order_items (order_id, book_id, title, author, condition_label, price, original_price, qty)
  select v_id, b.id, b.title, b.author, public._cond_label(b.condition_score), b.price, b.original_price, c.qty
    from public.cart_items c join public.books b on b.id = c.book_id
   where c.user_id = uid and (p_book_ids is null or c.book_id = any (p_book_ids));
  update public.books b set stock = b.stock - c.qty,
         status = case when b.stock - c.qty <= 0 then 'terjual' else b.status end
    from public.cart_items c
   where c.book_id = b.id and c.user_id = uid and (p_book_ids is null or c.book_id = any (p_book_ids));
  delete from public.cart_items where user_id = uid and (p_book_ids is null or book_id = any (p_book_ids));

  insert into public.order_events (order_id, title, description, location) values
    (v_id, 'Pesanan Dibuat',
     case when v_pstatus = 'cod' then 'Pesanan dikonfirmasi. Bayar di Hub saat pengambilan.' else 'Menunggu pembayaran.' end,
     'BOOKVERSE');
  return jsonb_build_object('id', v_id, 'code', v_code, 'total', v_total, 'status', v_status,
                            'payment_method', p_payment, 'payment_ref', v_ref, 'payment_expires_at', v_exp);
end $$;

-- ---- internal: perubahan status pesanan ----
create or replace function public._cancel(p_order bigint, p_reason text, p_pay_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.books b set stock = b.stock + i.qty,
         status = case when b.status = 'terjual' then 'aktif' else b.status end
    from public.order_items i where i.order_id = p_order and i.book_id = b.id;
  update public.orders set status = 'dibatalkan',
         payment_status = case when payment_status = 'paid' then 'refund' else p_pay_status end
   where id = p_order;
  insert into public.order_events (order_id, title, description, location)
  values (p_order, 'Pesanan Dibatalkan', p_reason, 'BOOKVERSE');
end $$;

create or replace function public._mark_paid(p_order bigint)
returns void language plpgsql security definer set search_path = public as $$
declare m text;
begin
  select payment_method into m from public.orders where id = p_order;
  update public.orders set status = 'dikemas', payment_status = 'paid', paid_at = now() where id = p_order;
  insert into public.order_events (order_id, title, description, location) values
    (p_order, 'Pembayaran Terverifikasi',
     'Pembayaran diterima via ' || case m when 'qris' then 'QRIS' when 'bca_va' then 'BCA Virtual Account'
                                          else 'Virtual Account' end || '. Pesanan diteruskan ke tim kemas.', 'Payment Gateway (simulasi)');
end $$;

create or replace function public._ship(p_order bigint)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; resi text;
begin
  select * into o from public.orders where id = p_order;
  insert into public.order_events (order_id, title, description, location)
  values (p_order, 'Kurasi & Pengemasan Selesai', 'Buku diperiksa ulang dan dikemas dengan karton siku + bubble wrap.', 'Hub BOOKVERSE Sagan');
  if o.shipping_method = 'pickup' then
    update public.orders set status = 'dikirim' where id = p_order;
    insert into public.order_events (order_id, title, description, location)
    values (p_order, 'Siap Diambil di Hub', 'Pesananmu siap diambil di Hub BOOKVERSE Sagan (10.00 - 21.00 WIB).', 'Hub BOOKVERSE Sagan');
  else
    resi := 'SC-' || lpad(floor(random() * 1e10)::bigint::text, 10, '0');
    update public.orders set status = 'dikirim', tracking_number = resi where id = p_order;
    insert into public.order_events (order_id, title, description, location)
    values (p_order, 'Dikirim dari Hub BOOKVERSE', 'Paket diserahkan ke kurir. Nomor resi: ' || resi, 'Hub BOOKVERSE Sagan');
  end if;
end $$;

create or replace function public._complete(p_order bigint)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order;
  update public.orders set status = 'selesai' where id = p_order;
  update public.profiles set coins = coins + floor(o.total / 1000.0)::integer where id = o.user_id;
  insert into public.order_events (order_id, title, description, location)
  values (p_order, 'Pesanan Selesai', 'Pesanan diterima. Terima kasih sudah berbelanja di BOOKVERSE!', 'BOOKVERSE');
end $$;

create or replace function public._my_order(p_code text)
returns public.orders language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  select * into o from public.orders where code = p_code and user_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
  return o;
end $$;

-- ---- dipanggil dari browser ----
-- SIMULASI payment gateway: menandai pembayaran berhasil.
-- Pada versi produksi, fungsi ini DIGANTI oleh webhook Midtrans/Xendit (server) — bukan tombol di browser.
create or replace function public.pay_order(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  o := public._my_order(p_code);
  if o.status <> 'menunggu_bayar' then raise exception 'Pesanan ini tidak sedang menunggu pembayaran.'; end if;
  if o.payment_expires_at is not null and o.payment_expires_at < now() then
    raise exception 'Batas waktu pembayaran sudah lewat. Pesanan akan dibatalkan otomatis.';
  end if;
  perform public._mark_paid(o.id);
end $$;

create or replace function public.cancel_order(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  o := public._my_order(p_code);
  if o.status not in ('menunggu_bayar', 'dikemas') then
    raise exception 'Pesanan yang sudah dikirim tidak bisa dibatalkan.';
  end if;
  perform public._cancel(o.id, 'Dibatalkan oleh pembeli.', 'dibatalkan');
end $$;

create or replace function public.confirm_received(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  o := public._my_order(p_code);
  if o.status <> 'dikirim' then raise exception 'Pesanan belum dalam status dikirim.'; end if;
  perform public._complete(o.id);
end $$;

-- Pesanan yang tidak dibayar > 24 jam dibatalkan (stok dikembalikan). Dipanggil saat membuka daftar pesanan.
create or replace function public.expire_my_orders() returns integer
language plpgsql security definer set search_path = public as $$
declare o record; n integer := 0;
begin
  if auth.uid() is null then return 0; end if;
  for o in select id from public.orders where user_id = auth.uid() and status = 'menunggu_bayar'
              and payment_expires_at < now() for update
  loop
    perform public._cancel(o.id, 'Pembayaran tidak diterima dalam 24 jam.', 'expired'); n := n + 1;
  end loop;
  return n;
end $$;

-- DEMO: memajukan 1 langkah (bayar → dikemas → dikirim → selesai) supaya alur bisa dipresentasikan
-- tanpa admin. Pada toko sungguhan status dikemas/dikirim diubah oleh admin BOOKVERSE, lalu fungsi ini DIHAPUS.
create or replace function public.demo_advance_order(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  o := public._my_order(p_code);
  if o.status = 'menunggu_bayar' then perform public._mark_paid(o.id);
  elsif o.status = 'dikemas' then perform public._ship(o.id);
  elsif o.status = 'dikirim' then perform public._complete(o.id);
  else raise exception 'Pesanan sudah berada di status akhir.'; end if;
end $$;

revoke execute on function public._ship_cost(text), public._cond_label(numeric), public._cancel(bigint, text, text),
  public._mark_paid(bigint), public._ship(bigint), public._complete(bigint), public._my_order(text)
  from public, anon, authenticated;
revoke execute on function public.cart_summary(text, text, bigint[]), public.create_order(bigint, text, text, text, bigint[]),
  public.pay_order(text), public.cancel_order(text), public.confirm_received(text), public.expire_my_orders(),
  public.demo_advance_order(text) from public, anon;
grant execute on function public.cart_summary(text, text, bigint[]), public.create_order(bigint, text, text, text, bigint[]),
  public.pay_order(text), public.cancel_order(text), public.confirm_received(text), public.expire_my_orders(),
  public.demo_advance_order(text) to authenticated;

-- ---------- 4. KEAMANAN: ROW LEVEL SECURITY (RLS) + HAK AKSES ----------
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.books, public.cart_items, public.wishlist, public.addresses,
              public.promos, public.orders, public.order_items, public.order_events from anon, authenticated;
alter table public.profiles     enable row level security;
alter table public.books        enable row level security;
alter table public.cart_items   enable row level security;
alter table public.wishlist     enable row level security;
alter table public.addresses    enable row level security;
alter table public.promos       enable row level security;
alter table public.orders       enable row level security;
alter table public.order_items  enable row level security;
alter table public.order_events enable row level security;

-- profiles: hanya profil sendiri; koin tidak bisa diubah dari browser
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- books: semua orang boleh melihat buku aktif. TIDAK ada yang bisa menulis dari browser (admin lewat Table Editor).
grant select on public.books to anon, authenticated;
drop policy if exists books_select on public.books;
create policy books_select on public.books for select to anon, authenticated using (status = 'aktif');

-- cart_items: keranjang milik sendiri; jumlah tidak boleh melebihi stok
grant select, insert, update (qty), delete on public.cart_items to authenticated;
drop policy if exists cart_select on public.cart_items;
create policy cart_select on public.cart_items for select to authenticated using (user_id = auth.uid());
drop policy if exists cart_insert on public.cart_items;
create policy cart_insert on public.cart_items for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.books b where b.id = book_id and b.status = 'aktif' and b.stock >= qty));
drop policy if exists cart_update on public.cart_items;
create policy cart_update on public.cart_items for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.books b where b.id = book_id and b.status = 'aktif' and b.stock >= qty));
drop policy if exists cart_delete on public.cart_items;
create policy cart_delete on public.cart_items for delete to authenticated using (user_id = auth.uid());

-- wishlist
grant select, insert, delete on public.wishlist to authenticated;
drop policy if exists wishlist_select on public.wishlist;
create policy wishlist_select on public.wishlist for select to authenticated using (user_id = auth.uid());
drop policy if exists wishlist_insert on public.wishlist;
create policy wishlist_insert on public.wishlist for insert to authenticated with check (user_id = auth.uid());
drop policy if exists wishlist_delete on public.wishlist;
create policy wishlist_delete on public.wishlist for delete to authenticated using (user_id = auth.uid());

-- addresses
grant select, insert, update, delete on public.addresses to authenticated;
drop policy if exists addresses_all on public.addresses;
create policy addresses_all on public.addresses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- promos: hanya baca
grant select on public.promos to anon, authenticated;
drop policy if exists promos_select on public.promos;
create policy promos_select on public.promos for select to anon, authenticated using (true);

-- orders / order_items / order_events: pembeli hanya bisa MEMBACA pesanannya sendiri
grant select on public.orders, public.order_items, public.order_events to authenticated;
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated using (user_id = auth.uid());
drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
drop policy if exists order_events_select on public.order_events;
create policy order_events_select on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- ---------- 5. DATA CONTOH ----------
insert into public.promos (code, description, percent, flat, min_items, shipping_subsidy, expires_at) values
  ('SELAMATDATANG', 'Diskon 10% untuk semua buku', 10, 0, 0, 0, '2027-12-31T23:59:59+07'),
  ('BUNDLEBACA', 'Potongan Rp25.000 untuk belanja minimal 3 buku', 0, 25000, 3, 0, '2027-12-31T23:59:59+07'),
  ('ONGKIRHEMAT', 'Subsidi ongkir Rp10.000 untuk belanja minimal 2 buku', 0, 0, 2, 10000, '2027-12-31T23:59:59+07')
on conflict (code) do nothing;

do $seed$
begin
  if exists (select 1 from public.books) then return; end if;
  insert into public.books (title, author, publisher, year, isbn, genre, condition_score, condition_note,
                            price, original_price, stock, synopsis, pages, weight_g, rating, review_count, is_bundle, featured) values
  ('Bumi Manusia (Tetralogi Buru - Buku 1)','Pramoedya Ananta Toer','Lentera Dipantara',2011,'978-979-97312-3-4','Sastra & Fiksi',8.8,'1 cap nama lawas di lembar awal, jilidan kuat, bonus sampul mika baru.',65000,110000,1,'Pembuka Tetralogi Buru. Minke, pribumi terpelajar di H.B.S. Surabaya, bertemu Annelies dan Nyai Ontosoroh di tengah ketimpangan hukum kolonial.',535,420,4.9,312,false,true),
  ('Cantik Itu Luka','Eka Kurniawan','Gramedia Pustaka Utama',null,null,'Sastra & Fiksi',9.0,'Halaman bersih tanpa coretan.',60000,125000,1,null,null,null,4.9,185,false,false),
  ('Laskar Pelangi','Andrea Hirata',null,null,null,'Sastra & Fiksi',9.0,null,38000,75000,2,null,null,null,4.9,120,false,false),
  ('Filosofi Teras','Henry Manampiring',null,null,null,'Self-Improvement',8.8,'Catatan rapi.',45000,98000,1,null,null,null,4.8,94,false,false),
  ('Atomic Habits (Edisi Indo)','James Clear',null,null,null,'Self-Improvement',9.5,null,58000,108000,2,null,null,null,4.9,240,false,false),
  ('Garis Waktu','Fiersa Besari',null,null,null,'Sastra & Fiksi',9.0,null,32000,68000,1,null,null,null,4.7,88,false,false),
  ('Pengantar Ekonomi Makro','N. Gregory Mankiw','Salemba Empat',null,null,'Buku Teks Kuliah',8.5,'Stabilo rapi.',72000,180000,1,null,null,null,4.8,56,false,false),
  ('Laut Bercerita','Leila S. Chudori','KPG',null,null,'Sastra & Fiksi',9.5,null,55000,100000,2,null,null,null,5.0,410,false,false),
  ('Max Havelaar','Multatuli (Terjemahan HB Jassin)',null,1985,null,'Sejarah & Budaya',9.5,null,64000,120000,1,null,null,null,4.7,62,false,true),
  ('Anak Semua Bangsa','Pramoedya Ananta Toer',null,null,null,'Sastra & Fiksi',9.0,null,68000,115000,1,null,null,null,4.9,84,false,false),
  ('Tenggelamnya Kapal Van der Wijck','Buya Hamka','Bulan Bintang',1982,null,'Sastra & Fiksi',8.5,null,48000,90000,1,null,null,null,4.8,140,false,false),
  ('Negeri 5 Menara','A. Fuadi',null,null,null,'Sastra & Fiksi',8.4,null,38000,85000,2,null,null,null,4.7,130,false,false),
  ('Perahu Kertas','Dee Lestari',null,null,null,'Sastra & Fiksi',9.1,null,49000,95000,1,null,null,null,4.8,99,false,false),
  ('Pulang','Leila S. Chudori',null,null,null,'Sastra & Fiksi',9.4,null,62000,115000,1,null,null,null,4.8,110,false,false),
  ('Saman','Ayu Utami',null,null,null,'Sastra & Fiksi',8.6,null,42000,85000,1,null,null,null,4.6,70,false,false),
  ('Paket Sastra Klasik Indonesia - 3 Buku','Tim Kurator BOOKVERSE',null,null,null,'Paket Bundling',8.8,null,149000,245000,5,'Koleksi roman Balai Pustaka & sastra angkatan 45 terawat, kertas bebas jamur.',null,null,0,0,true,false),
  ('Paket Persiapan UTBK & Saintek','Tim Kurator BOOKVERSE',null,null,null,'Paket Bundling',9.1,null,185000,310000,5,'3 buku bank soal TPS, Penalaran Matematika, & Fisika Dasar lengkap dengan pembahasan.',null,null,0,0,true,false),
  ('Paket Ekonomi & Bisnis Dasar','Tim Kurator BOOKVERSE',null,null,null,'Paket Bundling',8.9,null,168000,280000,5,'Pengantar Ekonomi Mikro, Makro, dan Manajemen Keuangan dengan catatan rapi.',null,null,0,0,true,false);
end
$seed$;
