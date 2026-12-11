create type public.app_role as enum ('admin', 'user');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- Roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Read own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- New accounts get a profile; the very first account becomes the store admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), coalesce(new.email, ''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role)
  values (new.id, case when exists (select 1 from public.user_roles where role = 'admin') then 'user'::public.app_role else 'admin'::public.app_role end)
  on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Categories
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  image_url text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Anyone reads categories" on public.categories for select to anon, authenticated using (true);
create policy "Admin adds categories" on public.categories for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin edits categories" on public.categories for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes categories" on public.categories for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- Products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  images text[] not null default '{}',
  sizes text[] not null default '{}',
  colors text[] not null default '{}',
  is_active boolean not null default true,
  sold_count integer not null default 0,
  rating numeric(2,1) not null default 0,
  review_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);
create index products_active_created_idx on public.products (is_active, created_at desc);
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Public reads active products" on public.products for select to anon using (is_active);
create policy "Signed-in reads active products, admin all" on public.products for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin adds products" on public.products for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin edits products" on public.products for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes products" on public.products for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- Reviews
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid,
  author_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);
create index reviews_product_idx on public.reviews (product_id, created_at desc);
create index reviews_user_idx on public.reviews (user_id);
grant select on public.reviews to anon;
grant select, insert, delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "Anyone reads reviews" on public.reviews for select to anon, authenticated using (true);
create policy "Buyers write own reviews" on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owner or admin deletes reviews" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.product_id = pid), 0),
    review_count = (select count(*) from public.reviews r where r.product_id = pid)
  where p.id = pid;
  return null;
end $$;
revoke execute on function public.refresh_product_rating() from public, anon, authenticated;
create trigger reviews_refresh_rating after insert or update or delete on public.reviews for each row execute function public.refresh_product_rating();

-- Wishlists
create table public.wishlists (
  user_id uuid not null default auth.uid(),
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlists_product_idx on public.wishlists (product_id);
grant select, insert, delete on public.wishlists to authenticated;
grant all on public.wishlists to service_role;
alter table public.wishlists enable row level security;
create policy "Read own wishlist" on public.wishlists for select to authenticated using (user_id = (select auth.uid()));
create policy "Add to own wishlist" on public.wishlists for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Remove from own wishlist" on public.wishlists for delete to authenticated using (user_id = (select auth.uid()));

-- Addresses
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  label text not null default 'Rumah',
  recipient text not null,
  phone text not null,
  province text not null,
  city text not null,
  district text not null,
  postal_code text not null,
  detail text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id, created_at desc);
grant select, insert, update, delete on public.addresses to authenticated;
grant all on public.addresses to service_role;
alter table public.addresses enable row level security;
create policy "Read own addresses" on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own addresses" on public.addresses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Edit own addresses" on public.addresses for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own addresses" on public.addresses for delete to authenticated using (user_id = (select auth.uid()));

-- Vouchers
create table public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  type text not null check (type in ('percent', 'fixed')),
  value integer not null check (value > 0),
  min_spend integer not null default 0 check (min_spend >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.vouchers to authenticated;
grant all on public.vouchers to service_role;
alter table public.vouchers enable row level security;
create policy "Admin reads vouchers" on public.vouchers for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin adds vouchers" on public.vouchers for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin edits vouchers" on public.vouchers for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes vouchers" on public.vouchers for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- Shoppers can check one code they typed, never list the codes.
create or replace function public.get_voucher(_code text)
returns table (code text, type text, value integer, min_spend integer)
language sql stable security definer set search_path = public as $$
  select v.code, v.type, v.value, v.min_spend from public.vouchers v
  where v.code = upper(trim(_code)) and v.is_active
    and (v.starts_at is null or v.starts_at <= now())
    and (v.expires_at is null or v.expires_at > now())
$$;
revoke execute on function public.get_voucher(text) from public;
grant execute on function public.get_voucher(text) to anon, authenticated, service_role;

-- Orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  user_id uuid not null,
  status text not null default 'menunggu_pembayaran' check (status in ('menunggu_pembayaran', 'diproses', 'dikirim', 'selesai')),
  recipient text not null,
  phone text not null,
  province text not null,
  city text not null,
  district text not null,
  postal_code text not null,
  address_detail text not null,
  courier text not null,
  payment_method text not null,
  subtotal integer not null,
  discount integer not null default 0,
  shipping_cost integer not null default 0,
  total integer not null,
  voucher_code text,
  tracking_no text,
  created_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
grant select, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Read own orders or admin" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates orders" on public.orders for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid,
  name text not null,
  image text not null default '',
  variant text not null default '',
  price integer not null,
  quantity integer not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Read items of own orders or admin" on public.order_items for select to authenticated
  using (order_id in (select o.id from public.orders o where o.user_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));

-- Public order tracking by invoice number: status only, no personal details.
create or replace function public.track_order(_invoice text)
returns table (invoice_no text, status text, courier text, tracking_no text, city text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.invoice_no, o.status, o.courier, o.tracking_no, o.city, o.created_at
  from public.orders o where o.invoice_no = upper(trim(_invoice))
$$;
revoke execute on function public.track_order(text) from public;
grant execute on function public.track_order(text) to anon, authenticated, service_role;

-- Checkout takes (negative delta) or returns (positive delta) stock; false when stock would go below zero.
create or replace function public.adjust_stock(_product_id uuid, _delta integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.products set stock = stock + _delta, sold_count = greatest(0, sold_count - _delta)
  where id = _product_id and stock + _delta >= 0;
  return found;
end $$;
revoke execute on function public.adjust_stock(uuid, integer) from public, anon, authenticated;
grant execute on function public.adjust_stock(uuid, integer) to service_role;

-- Store settings (single row)
create table public.store_settings (
  id integer primary key default 1 check (id = 1),
  promo_banner text not null default '',
  whatsapp text not null default '',
  bank_name text not null default '',
  bank_account_no text not null default '',
  bank_account_name text not null default ''
);
grant select on public.store_settings to anon;
grant select, update on public.store_settings to authenticated;
grant all on public.store_settings to service_role;
alter table public.store_settings enable row level security;
create policy "Anyone reads store settings" on public.store_settings for select to anon, authenticated using (true);
create policy "Admin updates store settings" on public.store_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

-- Product photo uploads: admin only
create policy "Admin reads product images" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin uploads product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));

-- Sample data
insert into public.store_settings (id, promo_banner) values
  (1, 'Gratis ongkir untuk belanja mulai Rp300.000 · Pakai kode KINA10 untuk diskon 10%');

insert into public.vouchers (code, type, value, min_spend) values
  ('KINA10', 'percent', 10, 150000),
  ('HEMAT25K', 'fixed', 25000, 250000);

insert into public.categories (id, name, slug, image_url, sort_order) values
  ('00000000-0000-0000-0000-0000000000a1', 'Fashion', 'fashion', '/__l5e/assets-v1/a5739ae1-1508-4d9e-a300-e999091e640f/kina-cat-fashion.jpg', 1),
  ('00000000-0000-0000-0000-0000000000a2', 'Tas', 'tas', '/__l5e/assets-v1/08abe779-11f7-4733-9bb2-f19e658f49a3/kina-cat-tas.jpg', 2),
  ('00000000-0000-0000-0000-0000000000a3', 'Aksesori', 'aksesori', '/__l5e/assets-v1/2c7fa42a-0abf-448d-9afc-d5b912ed4a5c/kina-cat-aksesori.jpg', 3),
  ('00000000-0000-0000-0000-0000000000a4', 'Home Decor', 'home-decor', '/__l5e/assets-v1/8a1641e1-949c-44d6-a4b1-771f279c2524/kina-cat-decor.jpg', 4);

insert into public.products (name, slug, description, category_id, price, compare_at_price, stock, images, sizes, colors, sold_count, created_at) values
  ('Kemeja Linen Oatmeal', 'kemeja-linen-oatmeal', 'Kemeja linen berpotongan longgar dengan warna oatmeal yang lembut. Adem dipakai seharian dan mudah dipadukan dengan celana apa pun.', '00000000-0000-0000-0000-0000000000a1', 289000, 349000, 24, array['/__l5e/assets-v1/2c9f7018-d792-47d1-86e1-b7e22bfc3cc3/kina-kemeja.jpg'], array['S','M','L','XL'], array['Oatmeal','Putih Gading'], 86, now() - interval '20 days'),
  ('Cardigan Rajut Caramel', 'cardigan-rajut-caramel', 'Cardigan rajut tebal berwarna caramel dengan tekstur lembut. Hangat untuk ruangan ber-AC maupun sore yang sejuk.', '00000000-0000-0000-0000-0000000000a1', 359000, null, 15, array['/__l5e/assets-v1/bf5ee798-e574-430c-a686-0ea1b10a649d/kina-cardigan.jpg'], array['S','M','L'], array['Caramel','Krem'], 64, now() - interval '6 days'),
  ('Celana Kulot Beige', 'celana-kulot-beige', 'Celana kulot berpinggang tinggi dengan bahan jatuh yang nyaman. Cocok untuk ke kantor maupun jalan santai.', '00000000-0000-0000-0000-0000000000a1', 259000, 299000, 30, array['/__l5e/assets-v1/2bc9aa44-22b7-4faf-87d5-385ca9ea2550/kina-kulot.jpg'], array['S','M','L','XL'], array['Beige','Mocha'], 52, now() - interval '14 days'),
  ('Tote Bag Kulit Tan', 'tote-bag-kulit-tan', 'Tote bag kulit berwarna tan dengan ruang luas untuk laptop 14 inci. Jahitan rapi dan pegangan yang kokoh.', '00000000-0000-0000-0000-0000000000a2', 549000, 649000, 12, array['/__l5e/assets-v1/1349bfc4-1595-434e-ba3c-b48ccf64c1ab/kina-tote.jpg'], '{}', array['Tan','Espresso'], 118, now() - interval '25 days'),
  ('Sling Bag Mini Espresso', 'sling-bag-mini-espresso', 'Sling bag mungil berwarna espresso untuk membawa barang penting. Tali panjangnya bisa diatur sesuai kebutuhan.', '00000000-0000-0000-0000-0000000000a2', 389000, null, 18, array['/__l5e/assets-v1/ff427e5d-f78f-4c55-8ef3-897dca488b7a/kina-sling.jpg'], '{}', array['Espresso','Tan'], 73, now() - interval '4 days'),
  ('Tas Anyaman Rotan', 'tas-anyaman-rotan', 'Tas rotan bulat hasil anyaman tangan dengan tali kulit. Sentuhan natural untuk gaya liburan maupun harian.', '00000000-0000-0000-0000-0000000000a2', 279000, null, 10, array['/__l5e/assets-v1/6cad17d3-e932-47bc-a18c-9e5a60d0ec1a/kina-rotan.jpg'], '{}', '{}', 41, now() - interval '11 days'),
  ('Kalung Rantai Emas Minimalis', 'kalung-rantai-emas-minimalis', 'Kalung rantai tipis berlapis emas dengan liontin bulat kecil. Ringan dan pas untuk dipakai setiap hari.', '00000000-0000-0000-0000-0000000000a3', 129000, null, 40, array['/__l5e/assets-v1/5bbc1793-a8b6-4c8d-9402-d212f332295d/kina-kalung.jpg'], '{}', '{}', 132, now() - interval '18 days'),
  ('Anting Hoop Emas', 'anting-hoop-emas', 'Sepasang anting hoop kecil berlapis emas. Simpel, ringan, dan tidak mudah kusam.', '00000000-0000-0000-0000-0000000000a3', 89000, 119000, 50, array['/__l5e/assets-v1/b9810263-6bf3-475f-bae7-3be30725d614/kina-anting.jpg'], '{}', '{}', 157, now() - interval '9 days'),
  ('Jam Tangan Kulit Cokelat', 'jam-tangan-kulit-cokelat', 'Jam tangan dengan dial krem polos dan tali kulit cokelat. Tampilan klasik yang cocok untuk segala acara.', '00000000-0000-0000-0000-0000000000a3', 459000, null, 8, array['/__l5e/assets-v1/4c9c9d09-ae9c-46e0-84de-5b85ba083a1c/kina-jam.jpg'], '{}', array['Cokelat','Hitam'], 37, now() - interval '2 days'),
  ('Vas Keramik Matte Beige', 'vas-keramik-matte-beige', 'Vas keramik berbentuk organik dengan lapisan matte. Cantik diisi bunga kering maupun dibiarkan kosong.', '00000000-0000-0000-0000-0000000000a4', 179000, null, 20, array['/__l5e/assets-v1/5ea826b4-dec1-409c-8ad3-e45740a82791/kina-vas.jpg'], '{}', '{}', 68, now() - interval '16 days'),
  ('Lilin Aromaterapi Amber', 'lilin-aromaterapi-amber', 'Lilin kedelai dalam gelas amber dengan aroma hangat vanila dan kayu cendana. Waktu bakar sekitar 40 jam.', '00000000-0000-0000-0000-0000000000a4', 99000, null, 35, array['/__l5e/assets-v1/2c4b848f-0685-441d-9688-2a983855fe5f/kina-lilin.jpg'], '{}', '{}', 95, now() - interval '1 day'),
  ('Selimut Rajut Krem', 'selimut-rajut-krem', 'Selimut rajut tebal berwarna krem untuk sofa atau tempat tidur. Lembut, hangat, dan mempercantik ruangan.', '00000000-0000-0000-0000-0000000000a4', 329000, 399000, 14, array['/__l5e/assets-v1/de1e6625-063c-48a0-b0f8-440aef61cfed/kina-selimut.jpg'], '{}', array['Krem','Oatmeal'], 44, now() - interval '8 days');

-- Sample reviews (two per product)
insert into public.reviews (product_id, author_name, rating, comment, created_at)
select p.id, t.author_name, t.rating, t.comment, now() - (t.days || ' days')::interval
from (select id, row_number() over (order by slug) as n from public.products) p
join (values
  (0, 'Anisa', 5, 'Kualitasnya bagus banget, sesuai foto. Pengemasan rapi.', 3),
  (0, 'Dewi', 4, 'Warnanya cantik dan kalem. Pengiriman cukup cepat.', 9),
  (1, 'Rani', 5, 'Suka sekali! Bahannya terasa premium untuk harganya.', 5),
  (1, 'Putri', 5, 'Sudah beli dua kali, tidak pernah mengecewakan.', 12),
  (2, 'Sinta', 4, 'Barang sesuai deskripsi, penjual ramah.', 2),
  (2, 'Maya', 5, 'Estetik banget, cocok buat kado juga.', 15)
) as t(grp, author_name, rating, comment, days) on (p.n % 3) = t.grp;
