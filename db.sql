-- HuKi Joy: база для Neon (Postgres). Создано из рабочей версии.
create extension if not exists pgcrypto;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create or replace function new_qr() returns text language sql volatile as $$
  select 'HK-' || string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) & 31), 1), '') from (select gen_random_bytes(10) b) x, generate_series(0, 9) i $$;

create table app_settings(
  key text not null,
  value text default ''::text not null
);
create table audit_log(
  id bigint generated always as identity not null,
  actor uuid,
  action text not null,
  details jsonb,
  created_at timestamp with time zone default now() not null
);
create table client_pins(
  user_id uuid not null,
  pin_hash text not null,
  attempts integer default 0 not null,
  total_fails integer default 0 not null,
  locked_until timestamp with time zone,
  updated_at timestamp with time zone default now() not null
);
create table disputes(
  id uuid default gen_random_uuid() not null,
  purchase_id uuid not null,
  client_id uuid not null,
  status text default 'open'::text not null,
  created_at timestamp with time zone default now() not null
);
create table gift_costs(
  gift_id uuid not null,
  cost bigint default 0 not null
);
create table gift_order_costs(
  order_id uuid not null,
  cost bigint default 0 not null
);
create table gift_orders(
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  gift_id uuid not null,
  points_spent bigint not null,
  status text default 'new'::text not null,
  delivery text,
  created_at timestamp with time zone default now() not null,
  venue_id uuid,
  code text,
  redeemed_at timestamp with time zone,
  redeemed_by uuid
);
create table gifts(
  id uuid default gen_random_uuid() not null,
  title text not null,
  price_points bigint not null,
  stock integer default 0 not null,
  active boolean default true not null,
  image_url text,
  venue_id uuid
);
create table internal_secrets(
  key text not null,
  value text not null
);
create table invoices(
  id uuid default gen_random_uuid() not null,
  venue_id uuid not null,
  month date not null,
  amount bigint not null,
  paid boolean default false not null,
  purchases_count integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  paid_at timestamp with time zone,
  period_to timestamp with time zone,
  fee_total bigint,
  credit_total bigint default 0 not null,
  reminded_at timestamp with time zone
);
create table login_codes(
  phone text not null,
  code_hash text not null,
  expires_at timestamp with time zone not null,
  attempts integer default 0 not null,
  sent_at timestamp with time zone default now() not null,
  sent_count integer default 1 not null,
  window_start timestamp with time zone default now() not null
);
create table notifications(
  id bigint generated always as identity,
  user_id uuid not null,
  kind text not null,
  data jsonb default '{}'::jsonb not null,
  read boolean default false not null,
  created_at timestamp with time zone default now() not null
);
create table percent_rules(
  id uuid default gen_random_uuid() not null,
  level text not null,
  category text,
  venue_id uuid,
  total_pct numeric not null,
  discount_network_share numeric default 30 not null,
  points_network_share numeric default 50 not null,
  starts_at timestamp with time zone default now() not null,
  created_by uuid
);
create table points_ledger(
  id bigint generated always as identity not null,
  client_id uuid not null,
  purchase_id uuid,
  kind text not null,
  points bigint not null,
  available_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  note text
);
create table profiles(
  id uuid not null,
  phone text,
  role text default 'client'::text not null,
  language text default 'ru'::text not null,
  last_choice text default 'points'::text not null,
  consent_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  display_name text,
  qr_code text default new_qr() not null,
  address text,
  tg_chat_id bigint
);
create table purchase_requests(
  id uuid default gen_random_uuid() not null,
  venue_id uuid not null,
  client_id uuid not null,
  amount bigint not null,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  decided_by uuid,
  decided_at timestamp with time zone,
  purchase_id uuid
);
create table purchases(
  id uuid default gen_random_uuid() not null,
  venue_id uuid not null,
  client_id uuid not null,
  cashier_id uuid not null,
  amount bigint not null,
  choice text not null,
  total_pct numeric not null,
  network_share numeric not null,
  discount_amount bigint default 0 not null,
  to_pay bigint not null,
  network_fee bigint not null,
  points bigint default 0 not null,
  status text default 'confirmed'::text not null,
  mark text,
  points_available_at timestamp with time zone not null,
  paid_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  invoice_id uuid
);
create table push_subs(
  id bigint generated always as identity,
  user_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamp with time zone default now() not null
);
create table referrals(
  id uuid default gen_random_uuid() not null,
  inviter_id uuid not null,
  invitee_id uuid not null,
  created_at timestamp with time zone default now() not null,
  rewarded_at timestamp with time zone
);
create table refunds(
  id uuid default gen_random_uuid() not null,
  purchase_id uuid not null,
  status text default 'waiting_client'::text not null,
  requested_by uuid not null,
  requested_at timestamp with time zone default now() not null,
  answered_at timestamp with time zone
);
create table reset_codes(
  phone text not null,
  code_hash text not null,
  expires_at timestamp with time zone not null,
  attempts integer default 0 not null,
  created_at timestamp with time zone default now() not null
);
create table reviews(
  purchase_id uuid not null,
  venue_id uuid not null,
  client_id uuid not null,
  rating smallint not null,
  comment text,
  created_at timestamp with time zone default now() not null
);
create table settings(
  key text not null,
  value numeric not null
);
create table support_msgs(
  group_msg_id bigint not null,
  user_chat bigint not null,
  created_at timestamp with time zone default now() not null
);
create table venue_credits(
  id uuid default gen_random_uuid() not null,
  venue_id uuid not null,
  kind text not null,
  amount bigint not null,
  order_id uuid,
  purchase_id uuid,
  invoice_id uuid,
  settled_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
create table venue_private(
  venue_id uuid not null,
  tax_id text,
  phone text,
  contact_name text
);
create table venue_staff(
  venue_id uuid not null,
  user_id uuid not null,
  role text not null
);
create table venues(
  id uuid default gen_random_uuid() not null,
  name text not null,
  category text not null,
  address text,
  lat double precision,
  lng double precision,
  status text default 'pending'::text not null,
  return_days integer default 14 not null,
  advance_balance bigint default 0 not null,
  created_at timestamp with time zone default now() not null,
  owner_id uuid,
  description text,
  paused boolean default false not null,
  offer text,
  proposed_pct numeric,
  proposed_return_days integer,
  public_code text default upper(substr(md5(((random())::text || (clock_timestamp())::text)), 1, 10)),
  photo_url text,
  mix_discount_share integer
);
alter table refunds add constraint refunds_pkey PRIMARY KEY (id);
alter table settings add constraint settings_pkey PRIMARY KEY (key);
alter table profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table venues add constraint venues_pkey PRIMARY KEY (id);
alter table venue_staff add constraint venue_staff_pkey PRIMARY KEY (venue_id, user_id);
alter table percent_rules add constraint percent_rules_pkey PRIMARY KEY (id);
alter table purchases add constraint purchases_pkey PRIMARY KEY (id);
alter table points_ledger add constraint points_ledger_pkey PRIMARY KEY (id);
alter table disputes add constraint disputes_pkey PRIMARY KEY (id);
alter table gifts add constraint gifts_pkey PRIMARY KEY (id);
alter table gift_orders add constraint gift_orders_pkey PRIMARY KEY (id);
alter table invoices add constraint invoices_pkey PRIMARY KEY (id);
alter table audit_log add constraint audit_log_pkey PRIMARY KEY (id);
alter table notifications add constraint notifications_pkey PRIMARY KEY (id);
alter table reviews add constraint reviews_pkey PRIMARY KEY (purchase_id);
alter table app_settings add constraint app_settings_pkey PRIMARY KEY (key);
alter table internal_secrets add constraint internal_secrets_pkey PRIMARY KEY (key);
alter table push_subs add constraint push_subs_pkey PRIMARY KEY (id);
alter table venue_private add constraint venue_private_pkey PRIMARY KEY (venue_id);
alter table login_codes add constraint login_codes_pkey PRIMARY KEY (phone);
alter table reset_codes add constraint reset_codes_pkey PRIMARY KEY (phone);
alter table purchase_requests add constraint purchase_requests_pkey PRIMARY KEY (id);
alter table referrals add constraint referrals_pkey PRIMARY KEY (id);
alter table client_pins add constraint client_pins_pkey PRIMARY KEY (user_id);
alter table support_msgs add constraint support_msgs_pkey PRIMARY KEY (group_msg_id);
alter table gift_costs add constraint gift_costs_pkey PRIMARY KEY (gift_id);
alter table gift_order_costs add constraint gift_order_costs_pkey PRIMARY KEY (order_id);
alter table venue_credits add constraint venue_credits_pkey PRIMARY KEY (id);
alter table profiles add constraint profiles_phone_key UNIQUE (phone);
alter table refunds add constraint refunds_purchase_id_key UNIQUE (purchase_id);
alter table profiles add constraint profiles_qr_code_key UNIQUE (qr_code);
alter table push_subs add constraint push_subs_endpoint_key UNIQUE (endpoint);
alter table venues add constraint venues_public_code_key UNIQUE (public_code);
alter table referrals add constraint referrals_invitee_id_key UNIQUE (invitee_id);
alter table gift_orders add constraint gift_orders_code_key UNIQUE (code);
alter table profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['client'::text, 'venue_staff'::text, 'owner'::text])));
alter table profiles add constraint profiles_language_check CHECK ((language = ANY (ARRAY['hy'::text, 'ru'::text, 'en'::text])));
alter table profiles add constraint profiles_last_choice_check CHECK ((last_choice = ANY (ARRAY['discount'::text, 'points'::text])));
alter table venues add constraint venues_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'hidden'::text, 'closed'::text])));
alter table venue_staff add constraint venue_staff_role_check CHECK ((role = ANY (ARRAY['cashier'::text, 'manager'::text])));
alter table percent_rules add constraint percent_rules_level_check CHECK ((level = ANY (ARRAY['all'::text, 'category'::text, 'venue'::text])));
alter table percent_rules add constraint percent_rules_total_pct_check CHECK (((total_pct >= (0)::numeric) AND (total_pct <= (100)::numeric)));
alter table percent_rules add constraint percent_rules_discount_network_share_check CHECK (((discount_network_share >= (0)::numeric) AND (discount_network_share <= (100)::numeric)));
alter table percent_rules add constraint percent_rules_points_network_share_check CHECK (((points_network_share >= (0)::numeric) AND (points_network_share <= (100)::numeric)));
alter table percent_rules add constraint percent_rules_check CHECK (((level = 'all'::text) OR ((level = 'category'::text) AND (category IS NOT NULL)) OR ((level = 'venue'::text) AND (venue_id IS NOT NULL))));
alter table purchases add constraint purchases_amount_check CHECK ((amount > 0));
alter table purchases add constraint purchases_status_check CHECK ((status = ANY (ARRAY['confirmed'::text, 'refund_requested'::text, 'refunded'::text, 'disputed'::text])));
alter table purchases add constraint purchases_mark_check CHECK ((mark = ANY (ARRAY['green'::text, 'red'::text])));
alter table refunds add constraint refunds_status_check CHECK ((status = ANY (ARRAY['waiting_client'::text, 'confirmed'::text, 'rejected'::text, 'under_review'::text])));
alter table disputes add constraint disputes_status_check CHECK ((status = ANY (ARRAY['open'::text, 'resolved'::text])));
alter table gifts add constraint gifts_price_points_check CHECK ((price_points > 0));
alter table reviews add constraint reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)));
alter table reviews add constraint reviews_comment_check CHECK (((comment IS NULL) OR (length(comment) <= 300)));
alter table purchase_requests add constraint purchase_requests_amount_check CHECK ((amount > 0));
alter table purchase_requests add constraint purchase_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'rejected'::text, 'expired'::text])));
alter table points_ledger add constraint points_ledger_kind_check CHECK ((kind = ANY (ARRAY['earned'::text, 'spent'::text, 'refund'::text, 'expired'::text, 'bonus'::text])));
alter table referrals add constraint referrals_check CHECK ((inviter_id <> invitee_id));
alter table purchases add constraint purchases_choice_check CHECK ((choice = ANY (ARRAY['discount'::text, 'points'::text, 'mix'::text])));
alter table gift_costs add constraint gift_costs_cost_check CHECK ((cost >= 0));
alter table gift_orders add constraint gift_orders_status_check CHECK ((status = ANY (ARRAY['new'::text, 'sent'::text, 'delivered'::text, 'cancelled'::text, 'ready'::text, 'redeemed'::text])));
alter table venue_credits add constraint venue_credits_kind_check CHECK ((kind = ANY (ARRAY['gift'::text, 'refund'::text, 'carry'::text])));
alter table venue_credits add constraint venue_credits_amount_check CHECK ((amount > 0));
alter table venues add constraint venues_mix_discount_share_check CHECK (((mix_discount_share >= 0) AND (mix_discount_share <= 100)));
alter table venue_staff add constraint venue_staff_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE CASCADE;
alter table venue_staff add constraint venue_staff_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table percent_rules add constraint percent_rules_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table percent_rules add constraint percent_rules_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table purchases add constraint purchases_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table purchases add constraint purchases_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table purchases add constraint purchases_cashier_id_fkey FOREIGN KEY (cashier_id) REFERENCES profiles(id);
alter table points_ledger add constraint points_ledger_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table points_ledger add constraint points_ledger_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES purchases(id);
alter table refunds add constraint refunds_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES purchases(id);
alter table refunds add constraint refunds_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES profiles(id);
alter table disputes add constraint disputes_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES purchases(id);
alter table disputes add constraint disputes_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table gift_orders add constraint gift_orders_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table gift_orders add constraint gift_orders_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES gifts(id);
alter table invoices add constraint invoices_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table venues add constraint venues_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table purchases add constraint purchases_invoice_fk FOREIGN KEY (invoice_id) REFERENCES invoices(id);
alter table notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table purchase_requests add constraint purchase_requests_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES purchases(id);
alter table reviews add constraint reviews_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE;
alter table reviews add constraint reviews_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table reviews add constraint reviews_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table push_subs add constraint push_subs_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table venue_private add constraint venue_private_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE CASCADE;
alter table purchase_requests add constraint purchase_requests_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table purchase_requests add constraint purchase_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table referrals add constraint referrals_inviter_id_fkey FOREIGN KEY (inviter_id) REFERENCES profiles(id);
alter table referrals add constraint referrals_invitee_id_fkey FOREIGN KEY (invitee_id) REFERENCES profiles(id);
alter table client_pins add constraint client_pins_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table gifts add constraint gifts_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table gift_costs add constraint gift_costs_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES gifts(id) ON DELETE CASCADE;
alter table gift_orders add constraint gift_orders_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table gift_order_costs add constraint gift_order_costs_order_id_fkey FOREIGN KEY (order_id) REFERENCES gift_orders(id) ON DELETE CASCADE;
alter table venue_credits add constraint venue_credits_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES venues(id);
alter table venue_credits add constraint venue_credits_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES invoices(id);
CREATE UNIQUE INDEX venue_credits_order_u ON public.venue_credits USING btree (order_id) WHERE (order_id IS NOT NULL);
CREATE UNIQUE INDEX venue_credits_purchase_u ON public.venue_credits USING btree (purchase_id) WHERE (purchase_id IS NOT NULL);
CREATE INDEX venue_credits_venue ON public.venue_credits USING btree (venue_id);
CREATE INDEX purchases_venue_id_created_at_idx ON public.purchases USING btree (venue_id, created_at);
CREATE INDEX purchases_client_id_created_at_idx ON public.purchases USING btree (client_id, created_at);
CREATE INDEX points_ledger_client_id_idx ON public.points_ledger USING btree (client_id);
CREATE INDEX purchase_requests_venue_idx ON public.purchase_requests USING btree (venue_id, status, created_at);
CREATE INDEX purchase_requests_client_idx ON public.purchase_requests USING btree (client_id, created_at);
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.forbid_ledger_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin raise exception 'points_ledger is append-only'; end $function$;
CREATE OR REPLACE FUNCTION public.create_purchase(p_client uuid, p_venue uuid, p_amount bigint)
 RETURNS purchases
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r percent_rules; v venues; c profiles; rate numeric; valid_days numeric; ch text;
  pool bigint; disc_pool bigint; pts_pool bigint; net_d bigint; net_p bigint; share_used numeric;
  disc bigint; fee bigint; pts bigint; res purchases;
begin
  select * into v from venues where id = p_venue and status = 'active';
  if not found then raise exception 'venue not active'; end if;
  if v.paused then raise exception 'venue paused'; end if;
  if not exists (select 1 from venue_staff where venue_id = p_venue and user_id = auth.uid()) then
    raise exception 'not staff of this venue';
  end if;
  select * into c from profiles where id = p_client and role = 'client';
  if not found then raise exception 'client not found'; end if;
  r := effective_rule(p_venue);
  if r.id is null then raise exception 'no percent rule'; end if;
  select value into rate from settings where key = 'points_per_dram';
  select value into valid_days from settings where key = 'points_valid_days';
  pool := floor(p_amount * r.total_pct / 100);
  if v.mix_discount_share is not null then ch := case v.mix_discount_share when 100 then 'discount' when 0 then 'points' else 'mix' end; disc_pool := floor(pool * v.mix_discount_share / 100.0);
  elsif c.last_choice = 'discount' then ch := 'discount'; disc_pool := pool;
  else ch := 'points'; disc_pool := 0; end if;
  pts_pool := pool - disc_pool;
  net_d := floor(disc_pool * r.discount_network_share / 100);
  net_p := floor(pts_pool * r.points_network_share / 100);
  disc := disc_pool - net_d;
  pts := floor((pts_pool - net_p) * rate);
  fee := net_d + pts_pool;
  share_used := case when ch = 'discount' then r.discount_network_share else r.points_network_share end;
  insert into purchases(venue_id, client_id, cashier_id, amount, choice, total_pct, network_share, discount_amount, to_pay, network_fee, points, mark, points_available_at)
  values (p_venue, p_client, auth.uid(), p_amount, ch, r.total_pct, share_used, disc, p_amount - disc, fee, pts, 'green', now() + make_interval(days => v.return_days))
  returning * into res;
  if pts > 0 then
    insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at)
    values (p_client, res.id, 'earned', pts, res.points_available_at, now() + make_interval(days => valid_days::int));
  end if;
  return res;
end $function$;
CREATE OR REPLACE FUNCTION public.confirm_refund(p_refund uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rf refunds; pu purchases;
begin
  select * into rf from refunds where id = p_refund and status in ('waiting_client','under_review') for update;
  if not found then raise exception 'refund not waiting'; end if;
  select * into pu from purchases where id = rf.purchase_id for update;
  if pu.client_id <> auth.uid() then raise exception 'not your purchase'; end if;
  update refunds set status = 'confirmed', answered_at = now() where id = p_refund;
  update purchases set status = 'refunded' where id = pu.id;
  if pu.points > 0 then
    insert into points_ledger(client_id, purchase_id, kind, points, available_at)
    values (pu.client_id, pu.id, 'refund', -pu.points, now());
  end if;
  insert into audit_log(actor, action, details) values (auth.uid(), 'refund_confirmed', jsonb_build_object('purchase', pu.id));
end $function$;
CREATE OR REPLACE FUNCTION public.is_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner')
$function$;
CREATE OR REPLACE FUNCTION public.is_staff_of(p_venue uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from venue_staff where venue_id = p_venue and user_id = auth.uid())
$function$;
CREATE OR REPLACE FUNCTION public.is_manager_of(p_venue uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from venue_staff where venue_id = p_venue and user_id = auth.uid() and role = 'manager')
$function$;
CREATE OR REPLACE FUNCTION public.set_choice(p_choice text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_choice not in ('discount','points') then raise exception 'bad choice'; end if;
  update profiles set last_choice = p_choice where id = auth.uid() and role = 'client';
end $function$;
CREATE OR REPLACE FUNCTION public.request_refund(p_purchase uuid)
 RETURNS refunds
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases; v venues; rf refunds;
begin
  select * into pu from purchases where id = p_purchase for update;
  if not found then raise exception 'purchase not found'; end if;
  if not is_staff_of(pu.venue_id) then raise exception 'not staff of this venue'; end if;
  if pu.status <> 'confirmed' then raise exception 'purchase cannot be refunded'; end if;
  select * into v from venues where id = pu.venue_id;
  if now() > pu.created_at + make_interval(days => v.return_days) then
    raise exception 'return period is over';
  end if;
  insert into refunds(purchase_id, requested_by) values (pu.id, auth.uid()) returning * into rf;
  update purchases set status = 'refund_requested' where id = pu.id;
  return rf;
end $function$;
CREATE OR REPLACE FUNCTION public.reject_refund(p_refund uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rf refunds; pu purchases;
begin
  select * into rf from refunds where id = p_refund and status in ('waiting_client','under_review') for update;
  if not found then raise exception 'refund not waiting'; end if;
  select * into pu from purchases where id = rf.purchase_id for update;
  if pu.client_id <> auth.uid() then raise exception 'not your purchase'; end if;
  update refunds set status = 'rejected', answered_at = now() where id = p_refund;
  update purchases set status = 'disputed' where id = pu.id;
end $function$;
CREATE OR REPLACE FUNCTION public.dispute_purchase(p_purchase uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases;
begin
  select * into pu from purchases where id = p_purchase for update;
  if not found or pu.client_id <> auth.uid() then raise exception 'not your purchase'; end if;
  insert into disputes(purchase_id, client_id) values (pu.id, auth.uid());
  update purchases set status = 'disputed' where id = pu.id and status = 'confirmed';
end $function$;
CREATE OR REPLACE FUNCTION public.approve_venue(p_venue uuid, p_status text DEFAULT 'active'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_owner() then raise exception 'owner only'; end if;
  if p_status not in ('active','hidden','closed','pending') then raise exception 'bad status'; end if;
  if p_status = 'active' and (effective_rule(p_venue)).id is null then raise exception 'no percent rule'; end if;
  update venues set status = p_status where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.mark_paid(p_venue uuid, p_until timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  perform _make_invoice(p_venue);
  update purchases p set paid_at = now() from invoices i where i.id = p.invoice_id and i.venue_id = p_venue and not i.paid and p.paid_at is null and p.status = 'confirmed';
  get diagnostics n = row_count;
  update invoices set paid = true, paid_at = now() where venue_id = p_venue and not paid;
  insert into audit_log(actor, action, details) values (auth.uid(), 'mark_paid', jsonb_build_object('venue', p_venue, 'count', n));
  return n;
end $function$;
CREATE OR REPLACE FUNCTION public.set_mark(p_purchase uuid, p_mark text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases;
begin
  if p_mark not in ('green','red') then raise exception 'bad mark'; end if;
  select * into pu from purchases where id = p_purchase;
  if not found or not is_manager_of(pu.venue_id) then raise exception 'not allowed'; end if;
  update purchases set mark = p_mark where id = p_purchase;
end $function$;
CREATE OR REPLACE FUNCTION public.lookup_client(p_code text)
 RETURNS TABLE(client_id uuid, display_name text, choice text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from venue_staff where user_id = auth.uid()) then raise exception 'not staff'; end if;
  return query select p.id, p.display_name, p.last_choice from profiles p where p.qr_code = upper(trim(p_code)) and p.role = 'client';
end $function$;
CREATE OR REPLACE FUNCTION public.order_gift(p_gift uuid, p_delivery text)
 RETURNS gift_orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g gifts; avail bigint; o gift_orders; vn text;
begin
  perform 1 from profiles where id = auth.uid() and role = 'client' for update;
  if not found then raise exception 'not allowed'; end if;
  select * into g from gifts where id = p_gift and active and stock > 0 for update;
  if not found then raise exception 'gift unavailable'; end if;
  if g.venue_id is null then
    if p_delivery is null or length(trim(p_delivery)) < 5 then raise exception 'delivery address required'; end if;
  else
    select name into vn from venues where id = g.venue_id and status = 'active' and not paused;
    if vn is null then raise exception 'gift unavailable'; end if;
  end if;
  avail := available_points(auth.uid());
  if avail < g.price_points then raise exception 'not enough available points'; end if;
  update gifts set stock = stock - 1 where id = g.id;
  insert into points_ledger(client_id, kind, points) values (auth.uid(), 'spent', -g.price_points);
  if g.venue_id is null then
    insert into gift_orders(client_id, gift_id, points_spent, delivery) values (auth.uid(), g.id, g.price_points, trim(p_delivery)) returning * into o;
  else
    insert into gift_orders(client_id, gift_id, points_spent, status, venue_id, code) values (auth.uid(), g.id, g.price_points, 'ready', g.venue_id, 'G-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) returning * into o;
    insert into gift_order_costs(order_id, cost) values (o.id, coalesce((select cost from gift_costs where gift_id = g.id), 0));
  end if;
  return o;
end $function$;
CREATE OR REPLACE FUNCTION public.my_balance()
 RETURNS TABLE(total bigint, available bigint, pending bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t bigint; a bigint;
begin
  select coalesce(sum(points),0) into t from points_ledger where client_id = auth.uid()
    and (expires_at is null or expires_at > now() or points < 0);
  a := available_points(auth.uid());
  return query select t, a, greatest(t - a, 0);
end $function$;
CREATE OR REPLACE FUNCTION public.available_points(p_uid uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(sum(l.points), 0)::bigint from points_ledger l
  where l.client_id = p_uid
    and (l.expires_at is null or l.expires_at > now() or l.points < 0)
    and (
      l.kind in ('spent','expired')
      or (l.kind = 'bonus' and l.available_at <= now())
      or (
        l.kind <> 'bonus'
        and exists (select 1 from purchases p where p.id = l.purchase_id and p.paid_at is not null)
        and (case when l.kind = 'refund'
              then coalesce((select min(e.available_at) from points_ledger e where e.purchase_id = l.purchase_id and e.kind = 'earned'), l.available_at)
              else l.available_at end) <= now()
      )
    );
$function$;
CREATE OR REPLACE FUNCTION public.notify(p_uid uuid, p_kind text, p_data jsonb)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into notifications(user_id, kind, data) values (p_uid, p_kind, coalesce(p_data,'{}'::jsonb));
$function$;
CREATE OR REPLACE FUNCTION public.notify_owners(p_kind text, p_data jsonb)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into notifications(user_id, kind, data) select id, p_kind, coalesce(p_data,'{}'::jsonb) from profiles where role = 'owner';
$function$;
CREATE OR REPLACE FUNCTION public.trg_purchase_ins()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare vn text;
begin
  select name into vn from venues where id = new.venue_id;
  perform notify(new.client_id, 'purchase', jsonb_build_object('venue', vn, 'amount', new.amount, 'points', new.points, 'discount', new.discount_amount, 'to_pay', new.to_pay));
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_purchase_upd()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare vn text;
begin
  if new.status = 'disputed' and old.status <> 'disputed' then
    select name into vn from venues where id = new.venue_id;
    perform notify_owners('dispute', jsonb_build_object('venue', vn, 'amount', new.amount));
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_refund_ins()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases; vn text;
begin
  select * into pu from purchases where id = new.purchase_id;
  select name into vn from venues where id = pu.venue_id;
  perform notify(pu.client_id, 'refund_request', jsonb_build_object('venue', vn, 'amount', pu.amount));
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_refund_upd()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases;
begin
  if new.status <> old.status then
    select * into pu from purchases where id = new.purchase_id;
    if new.status = 'under_review' then
      perform notify_owners('refund_review', jsonb_build_object('amount', pu.amount));
    elsif new.status in ('confirmed','rejected') and new.requested_by is not null then
      perform notify(new.requested_by, 'refund_' || new.status, jsonb_build_object('amount', pu.amount));
    end if;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_gift_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare gt text;
begin
  select title into gt from gifts where id = new.gift_id;
  if tg_op = 'INSERT' then
    perform notify_owners('gift_order', jsonb_build_object('title', gt));
  elsif new.status <> old.status then
    perform notify(new.client_id, 'gift_status', jsonb_build_object('title', gt, 'status', new.status));
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_venue_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status <> old.status then
    insert into notifications(user_id, kind, data)
      select user_id, 'venue_status', jsonb_build_object('name', new.name, 'status', new.status) from venue_staff where venue_id = new.id and role = 'manager';
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.set_venue_paused(p_venue uuid, p_paused boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_manager_of(p_venue) or is_owner()) then raise exception 'not a manager of this venue'; end if;
  update venues set paused = p_paused where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.set_return_days(p_venue uuid, p_days integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_manager_of(p_venue) or is_owner()) then raise exception 'not a manager of this venue'; end if;
  if p_days < 1 or p_days > 60 then raise exception 'bad days'; end if;
  update venues set return_days = p_days where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.set_venue_offer(p_venue uuid, p_offer text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_manager_of(p_venue) or is_owner()) then raise exception 'not a manager of this venue'; end if;
  update venues set offer = nullif(left(trim(coalesce(p_offer,'')), 200), '') where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.owner_resolve_purchase(p_purchase uuid, p_cancel boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  select * into pu from purchases where id = p_purchase for update;
  if not found then raise exception 'purchase not found'; end if;
  if pu.status not in ('disputed','refund_requested') then raise exception 'nothing to resolve'; end if;
  if p_cancel then
    -- points are cancelled only on the buyer's own request: a dispute opened by the buyer
    if not exists (select 1 from disputes where purchase_id = pu.id and client_id = pu.client_id and status = 'open') then
      raise exception 'buyer confirmation required';
    end if;
    update purchases set status = 'refunded' where id = pu.id;
    if pu.points > 0 then
      insert into points_ledger(client_id, purchase_id, kind, points, available_at) values (pu.client_id, pu.id, 'refund', -pu.points, now());
    end if;
    update refunds set status = 'confirmed', answered_at = now() where purchase_id = pu.id and status in ('waiting_client','under_review');
  else
    update purchases set status = 'confirmed' where id = pu.id;
    update refunds set status = 'rejected', answered_at = now() where purchase_id = pu.id and status in ('waiting_client','under_review');
  end if;
  update disputes set status = 'resolved' where purchase_id = pu.id and status = 'open';
  perform notify(pu.client_id, case when p_cancel then 'resolved_cancel' else 'resolved_keep' end, jsonb_build_object('amount', pu.amount));
  insert into audit_log(actor, action, details) values (auth.uid(), 'owner_resolve', jsonb_build_object('purchase', pu.id, 'cancel', p_cancel));
end $function$;
CREATE OR REPLACE FUNCTION public.create_invoice(p_venue uuid)
 RETURNS invoices
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare inv invoices;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  inv := _make_invoice(p_venue);
  if inv.id is null then raise exception 'nothing to invoice'; end if;
  return inv;
end $function$;
CREATE OR REPLACE FUNCTION public.pay_invoice(p_invoice uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_owner() then raise exception 'owner only'; end if;
  update invoices set paid = true, paid_at = now() where id = p_invoice and not paid;
  update purchases set paid_at = now() where invoice_id = p_invoice and paid_at is null and status = 'confirmed';
end $function$;
CREATE OR REPLACE FUNCTION public.leave_review(p_purchase uuid, p_rating integer, p_comment text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pu purchases;
begin
  select * into pu from purchases where id = p_purchase;
  if not found or pu.client_id <> auth.uid() then raise exception 'not your purchase'; end if;
  if pu.status = 'refunded' then raise exception 'purchase refunded'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'bad rating'; end if;
  insert into reviews(purchase_id, venue_id, client_id, rating, comment)
  values (pu.id, pu.venue_id, auth.uid(), p_rating, nullif(left(trim(coalesce(p_comment,'')), 300), ''));
end $function$;
CREATE OR REPLACE FUNCTION public.set_my_address(p_address text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(coalesce(p_address,'')) > 300 then raise exception 'address too long'; end if;
  update profiles set address = nullif(trim(p_address),'') where id = auth.uid();
end $function$;
CREATE OR REPLACE FUNCTION public.register_venue(p_name text, p_category text, p_address text, p_phone text, p_contact text, p_description text, p_tax_id text, p_pct numeric DEFAULT NULL::numeric, p_return_days integer DEFAULT NULL::integer, p_offer text DEFAULT NULL::text)
 RETURNS venues
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v venues;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_pct is not null and (p_pct < 0 or p_pct > 50) then raise exception 'bad percent'; end if;
  if p_return_days is not null and (p_return_days < 1 or p_return_days > 60) then raise exception 'bad days'; end if;
  insert into venues(name, category, address, description, owner_id, status, proposed_pct, proposed_return_days, offer)
  values (p_name, p_category, p_address, p_description, auth.uid(), 'pending', p_pct, p_return_days, left(p_offer,200))
  returning * into v;
  insert into venue_private(venue_id, tax_id, phone, contact_name) values (v.id, p_tax_id, p_phone, p_contact);
  insert into venue_staff(venue_id, user_id, role) values (v.id, auth.uid(), 'manager');
  update profiles set role = 'venue_staff' where id = auth.uid() and role = 'client';
  insert into audit_log(actor, action, details) values (auth.uid(), 'venue_registered', jsonb_build_object('venue', v.id));
  return v;
end $function$;
CREATE OR REPLACE FUNCTION public.apply_proposed_terms(p_venue uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v venues;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  select * into v from venues where id = p_venue;
  if not found then raise exception 'no venue'; end if;
  if v.proposed_pct is not null then
    insert into percent_rules(level, venue_id, total_pct, discount_network_share, points_network_share, created_by)
    values ('venue', v.id, v.proposed_pct, 30, 50, auth.uid());
  end if;
  if v.proposed_return_days is not null then update venues set return_days = v.proposed_return_days where id = v.id; end if;
  insert into audit_log(actor, action, details) values (auth.uid(), 'terms_applied', jsonb_build_object('venue', v.id));
end $function$;
CREATE OR REPLACE FUNCTION public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(coalesce(p_endpoint,'')) < 20 or length(p_endpoint) > 1000 then raise exception 'bad endpoint'; end if;
  insert into push_subs(user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $function$;
CREATE OR REPLACE FUNCTION public.remove_push_sub(p_endpoint text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid();
end $function$;
CREATE OR REPLACE FUNCTION public.bot_username()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select value from internal_secrets where key = 'bot_username' $function$;
CREATE OR REPLACE FUNCTION public.claim_purchase(p_code text, p_amount bigint)
 RETURNS purchase_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v venues; c profiles; mx numeric; lim numeric; ex numeric; r purchase_requests; s record; cname text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into c from profiles where id = auth.uid() and role = 'client';
  if not found then raise exception 'clients only'; end if;
  select * into v from venues where public_code = upper(trim(p_code)) and status = 'active';
  if not found then raise exception 'venue not found'; end if;
  if v.paused then raise exception 'venue paused'; end if;
  select value into mx from settings where key = 'claim_max_amount';
  select value into lim from settings where key = 'claim_daily_limit';
  select value into ex from settings where key = 'claim_expire_days';
  if p_amount is null or p_amount < 100 or p_amount > mx then raise exception 'bad amount'; end if;
  if exists (select 1 from purchase_requests where client_id = c.id and venue_id = v.id and status = 'pending' and created_at > now() - make_interval(days => ex::int)) then
    raise exception 'already pending';
  end if;
  if (select count(*) from purchase_requests where client_id = c.id and created_at > now() - interval '1 day') >= lim then
    raise exception 'too many requests';
  end if;
  insert into purchase_requests(venue_id, client_id, amount) values (v.id, c.id, p_amount) returning * into r;
  cname := coalesce(c.display_name, '');
  for s in select user_id from venue_staff where venue_id = v.id loop
    perform notify(s.user_id, 'claim', jsonb_build_object('venue', v.name, 'amount', p_amount, 'client', cname));
  end loop;
  return r;
end $function$;
CREATE OR REPLACE FUNCTION public.pending_claims(p_venue uuid)
 RETURNS TABLE(id uuid, client_name text, amount bigint, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ex numeric;
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  select value into ex from settings where key = 'claim_expire_days';
  return query select q.id, coalesce(p.display_name, ''), q.amount, q.created_at
    from purchase_requests q join profiles p on p.id = q.client_id
    where q.venue_id = p_venue and q.status = 'pending' and q.created_at > now() - make_interval(days => ex::int)
    order by q.created_at;
end $function$;
CREATE OR REPLACE FUNCTION public.decide_claim(p_claim uuid, p_accept boolean)
 RETURNS purchase_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q purchase_requests; pu purchases; ex numeric; vn text;
begin
  select * into q from purchase_requests where id = p_claim for update;
  if not found then raise exception 'claim not found'; end if;
  if not is_staff_of(q.venue_id) then raise exception 'not staff of this venue'; end if;
  if q.status <> 'pending' then raise exception 'already decided'; end if;
  select value into ex from settings where key = 'claim_expire_days';
  if q.created_at < now() - make_interval(days => ex::int) then
    update purchase_requests set status = 'expired', decided_at = now() where id = q.id;
    raise exception 'claim expired';
  end if;
  if p_accept then
    pu := create_purchase(q.client_id, q.venue_id, q.amount);
    update purchase_requests set status = 'confirmed', decided_by = auth.uid(), decided_at = now(), purchase_id = pu.id where id = q.id returning * into q;
  else
    update purchase_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now() where id = q.id returning * into q;
    select name into vn from venues where id = q.venue_id;
    perform notify(q.client_id, 'claim_rejected', jsonb_build_object('venue', vn, 'amount', q.amount));
  end if;
  insert into audit_log(actor, action, details) values (auth.uid(), case when p_accept then 'claim_confirmed' else 'claim_rejected' end, jsonb_build_object('claim', q.id));
  return q;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_referral_reward()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r referrals; bonus numeric; mx numeric; valid numeric; cnt bigint;
begin
  select * into r from referrals where invitee_id = new.client_id and rewarded_at is null for update;
  if not found then return new; end if;
  select value into bonus from settings where key = 'referral_bonus_points';
  select value into mx from settings where key = 'referral_max_per_user';
  select value into valid from settings where key = 'points_valid_days';
  if coalesce(bonus, 0) <= 0 then return new; end if;
  select count(*) into cnt from referrals where inviter_id = r.inviter_id and rewarded_at is not null;
  update referrals set rewarded_at = now() where id = r.id;
  insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at)
    values (r.invitee_id, null, 'bonus', bonus::bigint, new.points_available_at, now() + make_interval(days => valid::int));
  perform notify(r.invitee_id, 'referral_bonus', jsonb_build_object('points', bonus::bigint));
  if cnt < mx then
    insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at)
      values (r.inviter_id, null, 'bonus', bonus::bigint, new.points_available_at, now() + make_interval(days => valid::int));
    perform notify(r.inviter_id, 'referral_bonus', jsonb_build_object('points', bonus::bigint));
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.set_venue_location(p_venue uuid, p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_owner() or exists (select 1 from venue_staff s where s.venue_id = p_venue and s.user_id = auth.uid() and s.role = 'manager')) then
    raise exception 'not allowed';
  end if;
  if p_lat is null or p_lng is null or p_lat not between 38 and 42.5 or p_lng not between 43 and 47 then
    raise exception 'bad location';
  end if;
  update venues set lat = p_lat, lng = p_lng where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.set_venue_profile(p_venue uuid, p_description text, p_photo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_owner() or exists (select 1 from venue_staff s where s.venue_id = p_venue and s.user_id = auth.uid() and s.role = 'manager')) then
    raise exception 'not allowed';
  end if;
  update venues set description = left(coalesce(p_description, ''), 600), photo_url = nullif(left(coalesce(p_photo, ''), 500), '') where id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.set_venue_mix(p_venue uuid, p_share integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_owner() then raise exception 'owner only'; end if;
  if p_share is not null and (p_share < 0 or p_share > 100) then raise exception 'bad share'; end if;
  update venues set mix_discount_share = p_share where id = p_venue;
  if not found then raise exception 'no venue'; end if;
  insert into audit_log(actor, action, details) values (auth.uid(), 'venue_mix', jsonb_build_object('venue', p_venue, 'share', p_share));
end $function$;
CREATE OR REPLACE FUNCTION public.pin_weak(p text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select p is null or p !~ '^[0-9]{4}$' or p ~ '^([0-9])\1{3}$' or p in ('1234','4321') $function$;
CREATE OR REPLACE FUNCTION public.set_pin_for(p_user uuid, p_pin text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if pin_weak(p_pin) then raise exception 'weak pin'; end if;
  if not exists (select 1 from profiles where id = p_user and role = 'client') then raise exception 'not client'; end if;
  insert into client_pins(user_id, pin_hash) values (p_user, crypt(p_pin, gen_salt('bf')))
  on conflict (user_id) do update set pin_hash = excluded.pin_hash, attempts = 0, total_fails = 0, locked_until = null, updated_at = now();
end $function$;
CREATE OR REPLACE FUNCTION public.set_my_pin(p_pin text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select set_pin_for(auth.uid(), p_pin) $function$;
CREATE OR REPLACE FUNCTION public._make_invoice(p_venue uuid)
 RETURNS invoices
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare inv invoices; s bigint; n int; c bigint; u timestamptz := now();
begin
  perform 1 from venues where id = p_venue for update;
  select coalesce(sum(network_fee),0), count(*) into s, n from purchases where venue_id = p_venue and status = 'confirmed' and invoice_id is null and paid_at is null and created_at <= u;
  if n = 0 then return null; end if;
  select coalesce(sum(amount),0) into c from venue_credits where venue_id = p_venue and invoice_id is null and settled_at is null;
  insert into invoices(venue_id, month, amount, purchases_count, period_to, fee_total, credit_total, paid, paid_at)
    values (p_venue, date_trunc('month', u)::date, greatest(s - c, 0), n, u, s, least(c, s), s - c <= 0, case when s - c <= 0 then u end) returning * into inv;
  update purchases set invoice_id = inv.id, paid_at = case when inv.paid then u end
    where venue_id = p_venue and status = 'confirmed' and invoice_id is null and paid_at is null and created_at <= u;
  update venue_credits set invoice_id = inv.id where venue_id = p_venue and invoice_id is null and settled_at is null;
  if c > s then insert into venue_credits(venue_id, kind, amount) values (p_venue, 'carry', c - s); end if;
  insert into notifications(user_id, kind, data) select user_id, 'invoice', jsonb_build_object('amount', inv.amount, 'venue', (select name from venues where id = p_venue)) from venue_staff where venue_id = p_venue and role = 'manager';
  return inv;
end $function$;
CREATE OR REPLACE FUNCTION public.settle_credits(p_venue uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s bigint;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  with u as (update venue_credits set settled_at = now() where venue_id = p_venue and invoice_id is null and settled_at is null returning amount) select coalesce(sum(amount),0) into s from u;
  insert into audit_log(actor, action, details) values (auth.uid(), 'settle_credits', jsonb_build_object('venue', p_venue, 'amount', s));
  return s;
end $function$;
CREATE OR REPLACE FUNCTION public.auto_invoices()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d int; rd int; x record;
begin
  select value::int into d from settings where key = 'invoice_every_days';
  select value::int into rd from settings where key = 'invoice_remind_days';
  for x in select venue_id from purchases where status = 'confirmed' and invoice_id is null and paid_at is null group by venue_id having min(created_at) <= now() - make_interval(days => coalesce(d,14)) loop
    perform _make_invoice(x.venue_id);
  end loop;
  for x in select i.id, i.venue_id, i.amount, v.name from invoices i join venues v on v.id = i.venue_id where not i.paid and coalesce(i.reminded_at, i.created_at) <= now() - make_interval(days => coalesce(rd,3)) loop
    insert into notifications(user_id, kind, data) select user_id, 'invoice_late', jsonb_build_object('amount', x.amount, 'venue', x.name) from venue_staff where venue_id = x.venue_id and role = 'manager';
    update invoices set reminded_at = now() where id = x.id;
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_purchase_money()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i invoices; b bigint; av timestamptz; ex timestamptz;
begin
  if new.status = old.status then return new; end if;
  if new.status = 'refunded' then
    if (new.invoice_id is not null or new.paid_at is not null) and new.network_fee > 0 then
      insert into venue_credits(venue_id, kind, amount, purchase_id) values (new.venue_id, 'refund', new.network_fee, new.id) on conflict do nothing;
    end if;
    select sum(points), max(available_at), max(expires_at) into b, av, ex from points_ledger where purchase_id = new.id and note = 'first_bonus';
    if coalesce(b,0) > 0 then
      insert into points_ledger(client_id, purchase_id, kind, points, available_at, note) values (new.client_id, new.id, 'bonus', -b, av, 'first_bonus');
    end if;
  elsif new.status = 'confirmed' and new.paid_at is null and new.invoice_id is not null then
    select * into i from invoices where id = new.invoice_id;
    if i.paid then new.paid_at := i.paid_at; end if;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_first_bonus()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b bigint; m bigint; vd int;
begin
  select value::bigint into b from settings where key = 'first_bonus_points';
  select value::bigint into m from settings where key = 'first_bonus_min_amount';
  if coalesce(b,0) <= 0 or new.amount < coalesce(m,0) then return new; end if;
  if exists (select 1 from purchases where client_id = new.client_id and id <> new.id and status <> 'refunded') then return new; end if;
  if (select coalesce(sum(points),0) from points_ledger where client_id = new.client_id and note = 'first_bonus') > 0 then return new; end if;
  select value::int into vd from settings where key = 'points_valid_days';
  insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at, note) values (new.client_id, new.id, 'bonus', b, new.points_available_at, now() + make_interval(days => vd), 'first_bonus');
  perform notify(new.client_id, 'first_bonus', jsonb_build_object('points', b));
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.set_first_bonus(p_points bigint, p_min bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_owner() then raise exception 'owner only'; end if;
  if p_points is null or p_points < 0 or p_points > 100000 or p_min is null or p_min < 0 then raise exception 'bad value'; end if;
  update settings set value = p_points where key = 'first_bonus_points';
  update settings set value = p_min where key = 'first_bonus_min_amount';
end $function$;
CREATE OR REPLACE FUNCTION public.gift_by_code(p_code text, p_venue uuid)
 RETURNS TABLE(title text, client_name text, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  return query select g.title, p.display_name, o.status from gift_orders o join gifts g on g.id = o.gift_id join profiles p on p.id = o.client_id where o.code = upper(trim(p_code)) and o.venue_id = p_venue;
end $function$;
CREATE OR REPLACE FUNCTION public.redeem_gift(p_code text, p_venue uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o gift_orders; c bigint; gt text;
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  select * into o from gift_orders where code = upper(trim(p_code)) and venue_id = p_venue for update;
  if not found then raise exception 'gift code not found'; end if;
  if o.status <> 'ready' then raise exception 'gift already used'; end if;
  update gift_orders set status = 'redeemed', redeemed_at = now(), redeemed_by = auth.uid() where id = o.id;
  select cost into c from gift_order_costs where order_id = o.id;
  if coalesce(c,0) > 0 then insert into venue_credits(venue_id, kind, amount, order_id) values (p_venue, 'gift', c, o.id); end if;
  select title into gt from gifts where id = o.gift_id;
  insert into audit_log(actor, action, details) values (auth.uid(), 'gift_redeemed', jsonb_build_object('order', o.id));
  return gt;
end $function$;
CREATE OR REPLACE FUNCTION public.cancel_gift_order(p_order uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o gift_orders; vd int;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  select * into o from gift_orders where id = p_order for update;
  if not found or o.status not in ('new','ready') then raise exception 'cannot cancel'; end if;
  select value::int into vd from settings where key = 'points_valid_days';
  update gift_orders set status = 'cancelled' where id = o.id;
  update gifts set stock = stock + 1 where id = o.gift_id;
  insert into points_ledger(client_id, kind, points, available_at, expires_at, note) values (o.client_id, 'bonus', o.points_spent, now(), now() + make_interval(days => vd), 'gift_back');
  insert into audit_log(actor, action, details) values (auth.uid(), 'gift_cancelled', jsonb_build_object('order', o.id));
end $function$;
CREATE OR REPLACE FUNCTION public._quote(p_venue uuid, p_amount bigint, OUT disc bigint, OUT pts bigint, OUT mix boolean)
 RETURNS record
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r percent_rules; v venues; rate numeric; pool bigint; dp bigint; pp bigint;
begin
  select * into v from venues where id = p_venue; r := effective_rule(p_venue);
  if v.id is null or r.id is null or p_amount is null or p_amount <= 0 then return; end if;
  select value into rate from settings where key = 'points_per_dram';
  pool := floor(p_amount * r.total_pct / 100); mix := v.mix_discount_share is not null;
  if mix then dp := floor(pool * v.mix_discount_share / 100.0); pp := pool - dp; else dp := pool; pp := pool; end if;
  disc := dp - floor(dp * r.discount_network_share / 100);
  pts := floor((pp - floor(pp * r.points_network_share / 100)) * rate);
end $function$;
CREATE OR REPLACE FUNCTION public.quote_purchase(p_venue uuid, p_amount bigint)
 RETURNS TABLE(disc bigint, pts bigint, mix boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select q.disc, q.pts, q.mix from venues v, lateral _quote(v.id, p_amount) q where v.id = p_venue and v.status = 'active' and q.disc is not null $function$;
CREATE OR REPLACE FUNCTION public.set_venue_percent(p_venue uuid, p_pct numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o percent_rules;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  if p_pct is null or p_pct <= 0 or p_pct > 50 then raise exception 'bad percent'; end if;
  if not exists (select 1 from venues where id = p_venue) then raise exception 'no venue'; end if;
  select * into o from percent_rules where level = 'venue' and venue_id = p_venue order by starts_at desc limit 1;
  insert into percent_rules(level, venue_id, total_pct, discount_network_share, points_network_share, created_by) values ('venue', p_venue, p_pct, coalesce(o.discount_network_share,30), coalesce(o.points_network_share,50), auth.uid());
  insert into audit_log(actor, action, details) values (auth.uid(), 'venue_percent', jsonb_build_object('venue', p_venue, 'pct', p_pct));
end $function$;
CREATE TRIGGER purchase_notify AFTER INSERT ON public.purchases FOR EACH ROW EXECUTE FUNCTION trg_purchase_ins();
CREATE TRIGGER purchase_status_notify AFTER UPDATE OF status ON public.purchases FOR EACH ROW EXECUTE FUNCTION trg_purchase_upd();
CREATE TRIGGER refund_notify_ins AFTER INSERT ON public.refunds FOR EACH ROW EXECUTE FUNCTION trg_refund_ins();
CREATE TRIGGER refund_notify_upd AFTER UPDATE OF status ON public.refunds FOR EACH ROW EXECUTE FUNCTION trg_refund_upd();
CREATE TRIGGER gift_order_notify_ins AFTER INSERT ON public.gift_orders FOR EACH ROW EXECUTE FUNCTION trg_gift_order();
CREATE TRIGGER gift_order_notify_upd AFTER UPDATE OF status ON public.gift_orders FOR EACH ROW EXECUTE FUNCTION trg_gift_order();
CREATE TRIGGER venue_status_notify AFTER UPDATE OF status ON public.venues FOR EACH ROW EXECUTE FUNCTION trg_venue_status();
CREATE TRIGGER referral_reward AFTER INSERT ON public.purchases FOR EACH ROW EXECUTE FUNCTION trg_referral_reward();
CREATE TRIGGER ledger_no_update BEFORE DELETE OR UPDATE ON public.points_ledger FOR EACH ROW EXECUTE FUNCTION forbid_ledger_change();
CREATE TRIGGER purchase_money BEFORE UPDATE OF status ON public.purchases FOR EACH ROW EXECUTE FUNCTION trg_purchase_money();
CREATE TRIGGER first_bonus AFTER INSERT ON public.purchases FOR EACH ROW EXECUTE FUNCTION trg_first_bonus();
insert into settings(key,value) values ('points_per_dram',2), ('points_valid_days',365), ('refund_wait_hours',48), ('default_return_days',14), ('referral_bonus_points',200), ('referral_max_per_user',20), ('claim_max_amount',1000000000), ('claim_daily_limit',1000), ('claim_expire_days',14), ('invoice_every_days',14), ('invoice_remind_days',3), ('first_bonus_points',500), ('first_bonus_min_amount',5000);
insert into app_settings(key,value) values ('help_whatsapp',''), ('help_viber',''), ('help_telegram',''), ('help_phone','');
-- ===== подготовка к большому числу людей =====
alter table profiles add column digits text generated always as (regexp_replace(coalesce(phone,''), '\D', '', 'g')) stored;
create unique index profiles_digits_u on profiles(digits) where digits <> '';
create index profiles_tg on profiles(tg_chat_id) where tg_chat_id is not null;
create index profiles_created on profiles(created_at) where role = 'client';
create index profiles_role on profiles(role) where role = 'owner';
alter table venues add column rating_sum bigint not null default 0, add column rating_n bigint not null default 0;
create index venues_status on venues(status, name);
create index venue_staff_user on venue_staff(user_id);
create index venue_staff_mgr on venue_staff(venue_id) where role = 'manager';
create index percent_rules_v on percent_rules(venue_id, starts_at desc) where level = 'venue';
create index percent_rules_l on percent_rules(level, category, starts_at desc) where level <> 'venue';
create index purchases_open on purchases(venue_id, created_at) where status = 'confirmed' and paid_at is null and invoice_id is null;
create index purchases_invoice on purchases(invoice_id) where invoice_id is not null;
create index purchases_check on purchases(created_at desc) where status in ('disputed','refund_requested');
create index purchases_created on purchases(created_at);
create index ledger_purchase on points_ledger(purchase_id) where purchase_id is not null;
create index refunds_wait on refunds(requested_at) where status in ('waiting_client','under_review');
create index disputes_purchase on disputes(purchase_id);
create index gift_orders_client on gift_orders(client_id, created_at desc);
create index gift_orders_status on gift_orders(status, created_at desc);
create index gift_orders_venue on gift_orders(venue_id, redeemed_at) where venue_id is not null;
create index gift_orders_gift on gift_orders(gift_id);
create index gifts_active on gifts(price_points, id) where active;
create index reviews_venue on reviews(venue_id, created_at desc);
create index invoices_venue on invoices(venue_id, created_at desc);
create index invoices_unpaid on invoices(venue_id, created_at) where not paid;
create index credits_open on venue_credits(venue_id) where invoice_id is null and settled_at is null;
create index push_subs_user on push_subs(user_id);
create index referrals_inviter on referrals(inviter_id);
create index support_msgs_chat on support_msgs(user_chat, created_at);
create index notifications_user on notifications(user_id, id desc);
create index notifications_unread on notifications(user_id) where not read;
create index notifications_old on notifications(created_at);
create index audit_created on audit_log(created_at);

create table auth_users(id uuid primary key references profiles(id) on delete cascade, pass_hash text, ver int not null default 1, fails int not null default 0, locked_until timestamptz);
create table images(id uuid primary key default gen_random_uuid(), owner uuid not null, mime text not null, data bytea not null check (octet_length(data) <= 600000), created_at timestamptz not null default now());
create index images_owner on images(owner, created_at);
create table dash_cache(days int primary key, data jsonb not null, at timestamptz not null default now());
create table api_fns(name text primary key, lvl text not null check (lvl in ('anon','user','svc')));

-- правило процента: сразу нужная строка, без перебора
create or replace function effective_rule(p_venue uuid) returns percent_rules language plpgsql stable set search_path to 'public' as $$
declare r percent_rules; c text;
begin
  select * into r from percent_rules where level = 'venue' and venue_id = p_venue and starts_at <= now() order by starts_at desc limit 1;
  if found then return r; end if;
  select category into c from venues where id = p_venue; if not found then return null; end if;
  select * into r from percent_rules where level = 'category' and category = c and starts_at <= now() order by starts_at desc limit 1;
  if found then return r; end if;
  select * into r from percent_rules where level = 'all' and starts_at <= now() order by starts_at desc limit 1;
  return r;
end $$;

-- уведомления: кому послать сигнал на телефон, собираем за одно действие
create or replace function trg_push_collect() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from push_subs where user_id = new.user_id) then
    perform set_config('app.push', left(coalesce(current_setting('app.push', true), '') || new.user_id::text || ',', 40000), true);
  end if;
  return new;
end $$;
create trigger push_collect after insert on notifications for each row execute function trg_push_collect();
create or replace function trg_rating() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin update venues set rating_sum = rating_sum + new.rating, rating_n = rating_n + 1 where id = new.venue_id; return new; end $$;
create trigger review_rating after insert on reviews for each row execute function trg_rating();

-- ===== вход =====
-- 094..., 94..., +374 94... это один и тот же номер
create or replace function _norm(p text) returns text language sql immutable as $$
  select case when length(d) = 9 and left(d,1) = '0' then '374' || substr(d,2) when length(d) = 8 then '374' || d when length(d) = 13 and left(d,2) = '00' then substr(d,3) else d end from (select regexp_replace(coalesce(p,''), '\D', '', 'g') d) x $$;
create or replace function _secret(k text) returns text language sql stable set search_path to 'public' as $$ select value from internal_secrets where key = k $$;
create or replace function _sess(p_user uuid) returns jsonb language sql set search_path to 'public' as $$ select jsonb_build_object('uid', id, 'ver', ver) from auth_users where id = p_user $$;

create or replace function auth_kind(p_phone text) returns text language sql stable security definer set search_path to 'public' as $$
  select case when role = 'client' then 'client' else 'staff' end from profiles where digits = _norm(p_phone) and digits <> '' $$;

create or replace function auth_register(p_phone text, p_name text, p_role text, p_lang text, p_pin text default null, p_password text default null, p_ref text default null, p_address text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d text := _norm(p_phone); rl text := case when p_role = 'venue_staff' then 'venue_staff' else 'client' end; u uuid := gen_random_uuid(); inv uuid;
begin
  if length(d) < 8 or length(d) > 15 then return jsonb_build_object('error','bad_phone'); end if;
  if length(trim(coalesce(p_name,''))) = 0 then return jsonb_build_object('error','name'); end if;
  if rl = 'client' and pin_weak(p_pin) then return jsonb_build_object('error','weak_pin'); end if;
  if rl <> 'client' and length(coalesce(p_password,'')) < 8 then return jsonb_build_object('error','weak_password'); end if;
  if rl <> 'client' and octet_length(p_password) > 72 then return jsonb_build_object('error','weak_password'); end if;
  if exists (select 1 from profiles where digits = d) then return jsonb_build_object('error','exists'); end if;
  begin
    insert into profiles(id, phone, role, language, display_name, address, consent_at)
      values (u, '+' || d, rl, case when p_lang in ('hy','ru','en') then p_lang else 'hy' end, left(trim(p_name), 80), nullif(left(trim(coalesce(p_address,'')), 300), ''), now());
  exception when unique_violation then return jsonb_build_object('error','exists'); end;
  insert into auth_users(id, pass_hash) values (u, case when rl <> 'client' then crypt(p_password, gen_salt('bf', 8)) end);
  if rl = 'client' then
    perform set_pin_for(u, p_pin);
    select id into inv from profiles where qr_code = upper(trim(coalesce(p_ref,''))) and role = 'client';
    if inv is not null and inv <> u then insert into referrals(inviter_id, invitee_id) values (inv, u) on conflict (invitee_id) do nothing; end if;
  end if;
  return _sess(u);
end $$;

create or replace function auth_password(p_phone text, p_password text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a auth_users;
begin
  select x.* into a from auth_users x join profiles p on p.id = x.id where p.digits = _norm(p_phone) and p.role <> 'client' for update of x;
  if not found or a.pass_hash is null then return jsonb_build_object('error','bad_login'); end if;
  if a.locked_until > now() then return jsonb_build_object('error','too_many'); end if;
  if a.pass_hash = crypt(coalesce(p_password,''), a.pass_hash) then
    if a.fails > 0 then update auth_users set fails = 0, locked_until = null where id = a.id; end if;
    return _sess(a.id);
  end if;
  update auth_users set fails = case when fails + 1 >= 8 then 0 else fails + 1 end, locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' end where id = a.id;
  return jsonb_build_object('error','bad_login');
end $$;

create or replace function check_pin(p_user uuid, p_pin text) returns text language plpgsql security definer set search_path to 'public' as $$
declare q client_pins;
begin
  select * into q from client_pins where user_id = p_user for update;
  if not found then return 'none'; end if;
  if q.total_fails >= 15 then return 'blocked'; end if;
  if q.locked_until is not null and q.locked_until > now() then return 'locked'; end if;
  if q.pin_hash = crypt(coalesce(p_pin,''), q.pin_hash) then
    update client_pins set attempts = 0, total_fails = 0, locked_until = null where user_id = p_user; return 'ok';
  end if;
  update client_pins set attempts = case when q.attempts + 1 >= 5 then 0 else q.attempts + 1 end,
    locked_until = case when q.attempts + 1 >= 5 then now() + interval '15 minutes' end, total_fails = q.total_fails + 1 where user_id = p_user;
  return 'bad';
end $$;
create or replace function auth_pin(p_phone text, p_pin text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare u uuid; s text;
begin
  select id into u from profiles where digits = _norm(p_phone) and role = 'client';
  if u is null then return jsonb_build_object('error','not_client'); end if;
  s := check_pin(u, p_pin);
  if s = 'ok' then return _sess(u); end if;
  return jsonb_build_object('error', case s when 'none' then 'no_pin' when 'bad' then 'bad_pin' when 'blocked' then 'pin_blocked' else 'pin_locked' end);
end $$;

-- код из Telegram: готовит код (его шлёт сервер) и проверяет
create or replace function auth_code_make(p_phone text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare p profiles; l login_codes; c text; d text := _norm(p_phone);
begin
  select * into p from profiles where digits = d and role = 'client';
  if not found then return jsonb_build_object('error','not_client'); end if;
  if p.tg_chat_id is null then return jsonb_build_object('error','no_telegram','bot',_secret('bot_username')); end if;
  select * into l from login_codes where phone = d for update;
  if found then
    if l.sent_at > now() - interval '1 minute' then return jsonb_build_object('error','wait'); end if;
    if l.window_start > now() - interval '1 hour' and l.sent_count >= 5 then return jsonb_build_object('error','too_many'); end if;
  end if;
  c := (100000 + (('x' || encode(gen_random_bytes(4),'hex'))::bit(32)::bigint % 900000))::text;
  insert into login_codes(phone, code_hash, expires_at, attempts, sent_at, sent_count, window_start)
    values (d, encode(digest(c||':'||d||':'||coalesce(_secret('auth_key'),''),'sha256'),'hex'), now() + interval '10 minutes', 0, now(), 1, now())
  on conflict (phone) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = now(),
    sent_count = case when login_codes.window_start > now() - interval '1 hour' then login_codes.sent_count + 1 else 1 end,
    window_start = case when login_codes.window_start > now() - interval '1 hour' then login_codes.window_start else now() end;
  return jsonb_build_object('chat', p.tg_chat_id, 'code', c);
end $$;
create or replace function auth_code_verify(p_phone text, p_code text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare l login_codes; d text := _norm(p_phone); u uuid;
begin
  select * into l from login_codes where phone = d for update;
  if not found or l.expires_at < now() then return jsonb_build_object('error','expired'); end if;
  if l.attempts >= 5 then return jsonb_build_object('error','too_many'); end if;
  update login_codes set attempts = attempts + 1 where phone = d;
  if l.code_hash <> encode(digest(regexp_replace(coalesce(p_code,''),'\D','','g')||':'||d||':'||coalesce(_secret('auth_key'),''),'sha256'),'hex') then return jsonb_build_object('error','bad_code'); end if;
  select id into u from profiles where digits = d and role = 'client';
  if u is null then return jsonb_build_object('error','not_client'); end if;
  update login_codes set expires_at = now() - interval '1 second' where phone = d;
  update client_pins set attempts = 0, locked_until = null, total_fails = 0 where user_id = u;
  return _sess(u);
end $$;
-- сброс пароля заведения/владельца по коду от владельца
create or replace function _make_reset_code(p_digits text) returns text language plpgsql security definer set search_path to 'public' as $$
declare c text;
begin
  if not exists (select 1 from profiles where digits = p_digits and role <> 'client') then raise exception 'not_staff'; end if;
  c := lpad((('x' || encode(gen_random_bytes(4),'hex'))::bit(32)::bigint % 100000000)::text, 8, '0');
  insert into reset_codes(phone, code_hash, expires_at, attempts) values (p_digits, encode(digest(c||':'||p_digits||':'||coalesce(_secret('auth_key'),''),'sha256'),'hex'), now() + interval '30 minutes', 0)
  on conflict (phone) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, created_at = now();
  return c;
end $$;
create or replace function make_reset_code(p_phone text) returns text language plpgsql security definer set search_path to 'public' as $$
begin if not is_owner() then raise exception 'owner only'; end if; return _make_reset_code(_norm(p_phone)); end $$;
create or replace function auth_reset(p_phone text, p_code text, p_password text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r reset_codes; d text := _norm(p_phone); u uuid;
begin
  if length(coalesce(p_password,'')) < 8 or octet_length(p_password) > 72 then return jsonb_build_object('error','weak_password'); end if;
  select * into r from reset_codes where phone = d for update;
  if not found or r.expires_at < now() then return jsonb_build_object('error','expired'); end if;
  if r.attempts >= 5 then return jsonb_build_object('error','too_many'); end if;
  update reset_codes set attempts = attempts + 1 where phone = d;
  if r.code_hash <> encode(digest(regexp_replace(coalesce(p_code,''),'\D','','g')||':'||d||':'||coalesce(_secret('auth_key'),''),'sha256'),'hex') then return jsonb_build_object('error','bad_code'); end if;
  select id into u from profiles where digits = d and role <> 'client';
  if u is null then return jsonb_build_object('error','bad_code'); end if;
  insert into auth_users(id, pass_hash) values (u, crypt(p_password, gen_salt('bf', 8)))
    on conflict (id) do update set pass_hash = excluded.pass_hash, ver = auth_users.ver + 1, fails = 0, locked_until = null;
  delete from reset_codes where phone = d;
  return _sess(u);
end $$;
-- новый пароль отключает все остальные телефоны
create or replace function change_password(p_password text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if length(coalesce(p_password,'')) < 8 or octet_length(p_password) > 72 then raise exception 'weak_password'; end if;
  if exists (select 1 from profiles where id = auth.uid() and role = 'client') then raise exception 'not allowed'; end if;
  update auth_users set pass_hash = crypt(p_password, gen_salt('bf', 8)), ver = ver + 1 where id = auth.uid();
  return _sess(auth.uid());
end $$;
create or replace function owner_reset_pin(p_phone text, p_pin text) returns void language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  if not is_owner() then raise exception 'owner only'; end if;
  select id into u from profiles where digits = _norm(p_phone) and role = 'client';
  if u is null then raise exception 'not client'; end if;
  perform set_pin_for(u, p_pin);
  update auth_users set ver = ver + 1 where id = u;
  insert into audit_log(actor, action, details) values (auth.uid(), 'pin_reset', jsonb_build_object('user', u));
end $$;
create or replace function add_staff(p_venue uuid, p_phone text, p_role text default 'cashier') returns void language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  if not is_manager_of(p_venue) then raise exception 'not a manager of this venue'; end if;
  if p_role not in ('cashier','manager') then raise exception 'bad role'; end if;
  select id into u from profiles where digits = _norm(p_phone) and digits <> '' and role = 'venue_staff';
  if u is null then raise exception 'no account with this phone'; end if;
  insert into venue_staff(venue_id, user_id, role) values (p_venue, u, p_role) on conflict (venue_id, user_id) do update set role = excluded.role;
end $$;
create or replace function refresh_qr() returns text language plpgsql security definer set search_path to 'public' as $$
declare c text := new_qr();
begin update profiles set qr_code = c where id = auth.uid(); insert into audit_log(actor, action) values (auth.uid(), 'qr_refreshed'); return c; end $$;
create or replace function transfer_points(p_phone text, p_points bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare me profiles; o uuid; ex timestamptz;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null or me.role <> 'client' then raise exception 'not allowed'; end if;
  select id into o from profiles where digits = _norm(p_phone) and role = 'client';
  if o is null or o = me.id then raise exception 'recipient'; end if;
  if p_points is null or p_points <= 0 or p_points > available_points(me.id) then raise exception 'not enough'; end if;
  select min(expires_at) into ex from points_ledger where client_id = me.id and points > 0 and expires_at > now();
  insert into points_ledger(client_id, kind, points, note) values (me.id, 'spent', -p_points, 'gift_out');
  insert into points_ledger(client_id, kind, points, available_at, expires_at, note) values (o, 'bonus', p_points, now(), coalesce(ex, now() + interval '365 days'), 'gift_in');
  insert into notifications(user_id, kind, data) values (o, 'points_gift', jsonb_build_object('from', coalesce(me.display_name, me.phone), 'points', p_points));
end $$;
create or replace function process_refund_timeouts() returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int; h numeric;
begin
  select value into h from settings where key = 'refund_wait_hours';
  update refunds set status = 'under_review' where status = 'waiting_client' and requested_at < now() - make_interval(hours => coalesce(h,48)::int);
  get diagnostics n = row_count; return n;
end $$;
create or replace function set_setting(p_key text, p_value text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_owner() then raise exception 'owner only'; end if;
  if p_key not in ('help_phone','help_viber','help_whatsapp','help_telegram') then raise exception 'bad key'; end if;
  insert into app_settings(key, value) values (p_key, coalesce(trim(p_value),'')) on conflict (key) do update set value = excluded.value;
end $$;
-- ===== экраны: один экран = один запрос, лишнего клиент не получает =====
create or replace function me() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('profile', (select jsonb_build_object('id',id,'phone',phone,'role',role,'language',language,'last_choice',last_choice,'display_name',display_name,'qr_code',qr_code,'address',address,'tg',tg_chat_id is not null) from profiles where id = auth.uid()),
   'venues', coalesce((select jsonb_agg(to_jsonb(v) - 'owner_id' || jsonb_build_object('myRole', s.role) order by v.name) from venue_staff s join venues v on v.id = s.venue_id where s.user_id = auth.uid()), '[]'::jsonb)) $$;

create or replace function set_language(p_lang text) returns void language sql security definer set search_path to 'public' as $$ update profiles set language = p_lang where id = auth.uid() and p_lang in ('hy','ru','en') and language <> p_lang $$;

create or replace function client_home() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); a bigint; tot bigint; r jsonb;
begin
  a := available_points(u);
  select coalesce(sum(points),0) into tot from points_ledger where client_id = u and (expires_at is null or expires_at > now() or points < 0);
  with p as (select x.*, v.name vn from purchases x join venues v on v.id = x.venue_id where x.client_id = u order by x.created_at desc limit 60)
  select jsonb_build_object('bal', jsonb_build_object('total', tot, 'available', a, 'pending', greatest(tot - a, 0)),
    'purchases', coalesce((select jsonb_agg(jsonb_build_object('id',id,'amount',amount,'points',points,'discount_amount',discount_amount,'to_pay',to_pay,'status',status,'created_at',created_at,'points_available_at',points_available_at,'paid_at',case when paid_at is not null then 1 end,'venues',jsonb_build_object('name',vn),'rev',exists(select 1 from reviews w where w.purchase_id = p.id)) order by created_at desc) from p), '[]'),
    'refunds', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'status',f.status,'purchases',jsonb_build_object('amount',x.amount,'points',x.points,'venues',jsonb_build_object('name',v.name)))) from purchases x join refunds f on f.purchase_id = x.id join venues v on v.id = x.venue_id where x.client_id = u and x.status = 'refund_requested' and f.status in ('waiting_client','under_review')), '[]'),
    'orders', coalesce((select jsonb_agg(o order by o.created_at desc) from (select g.id, g.status, g.code, g.points_spent, g.created_at, jsonb_build_object('title', t.title) gifts, case when v.id is not null then jsonb_build_object('name',v.name,'address',v.address) end venues from gift_orders g join gifts t on t.id = g.gift_id left join venues v on v.id = g.venue_id where g.client_id = u order by g.created_at desc limit 20) o), '[]'),
    'transfers', coalesce((select jsonb_agg(l order by l.created_at desc) from (select points, note, created_at from points_ledger where client_id = u and note in ('gift_in','gift_out') order by created_at desc limit 30) l), '[]'),
    'next', (select jsonb_build_object('title',g.title,'price_points',g.price_points) from gifts g left join venues v on v.id = g.venue_id where g.active and g.price_points > a and (g.venue_id is null or (v.status = 'active' and not v.paused)) order by g.price_points limit 1),
    'any_gift', exists(select 1 from gifts where active),
    'set', (select jsonb_object_agg(key, value) from settings where key in ('first_bonus_points','first_bonus_min_amount'))) into r;
  return r;
end $$;

create or replace function gift_list(p_big boolean, p_q text default null, p_off int default 0) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'price_points',price_points,'stock',stock,'image_url',image_url,'venue_id',venue_id,'venues',case when vn is not null then jsonb_build_object('name',vn,'address',va) end) order by price_points, id), '[]') from (
    select g.*, v.name vn, v.address va from gifts g left join venues v on v.id = g.venue_id
    where g.active and (case when p_big then g.price_points > 2000 else g.price_points <= 2000 end) and (g.venue_id is null or (v.status = 'active' and not v.paused))
      and (coalesce(p_q,'') = '' or g.title ilike '%' || p_q || '%' or v.name ilike '%' || p_q || '%')
    order by g.price_points, g.id offset greatest(coalesce(p_off,0),0) limit 21) x $$;

create or replace function _card(v venues) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id',v.id,'name',v.name,'category',v.category,'address',v.address,'offer',v.offer,'description',v.description,'photo_url',v.photo_url,'lat',v.lat,'lng',v.lng,'reviews',v.rating_n,'rating',case when v.rating_n > 0 then round(v.rating_sum::numeric / v.rating_n, 1) end,
    'q', (select case when q.disc is not null then jsonb_build_object('disc',q.disc,'pts',q.pts,'mix',q.mix) end from _quote(v.id, 10000) q)) $$;
-- метки карты: только самое нужное, одним лёгким списком
create or replace function venue_pins() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_array(id, name, category, round(lat::numeric,5), round(lng::numeric,5))), '[]') from venues where status = 'active' and not paused and lat is not null and lng is not null $$;
create or replace function venue_list(p_q text default null, p_cat text default null, p_lat double precision default null, p_lng double precision default null, p_off int default 0) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with f as (select v from venues v where v.status = 'active' and not v.paused and (coalesce(p_cat,'') = '' or v.category = p_cat)
      and (coalesce(p_q,'') = '' or v.name ilike '%' || p_q || '%' or v.address ilike '%' || p_q || '%' or v.offer ilike '%' || p_q || '%')
    order by case when p_lat is null then null when v.lat is null then 1e9 else (v.lat - p_lat)^2 + ((v.lng - p_lng) * cos(radians(p_lat)))^2 end nulls last, v.name, v.id
    offset greatest(coalesce(p_off,0),0) limit 21)
  select coalesce(jsonb_agg(_card(v)), '[]') from f $$;
create or replace function venue_card(p_venue uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$ select _card(v) from venues v where id = p_venue and status = 'active' $$;
create or replace function venue_reviews(p_venue uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(x), '[]') from (select r.rating, r.comment, r.created_at, split_part(coalesce(p.display_name,''), ' ', 1) who from reviews r join profiles p on p.id = r.client_id where r.venue_id = p_venue and r.comment is not null order by r.created_at desc limit 5) x $$;
create or replace function venue_by_code(p_code text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id',id,'name',name,'category',category,'address',address,'paused',paused) from venues where public_code = upper(trim(p_code)) and status = 'active' $$;

-- новое с прошлого раза: очень лёгкий запрос
create or replace function notif_poll(p_after bigint default 0) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('unread', (select count(*) from (select 1 from notifications where user_id = auth.uid() and not read limit 100) x),
    'items', coalesce((select jsonb_agg(n order by n.id desc) from (select id, kind, data, read, created_at from notifications where user_id = auth.uid() and id > coalesce(p_after,0) order by id desc limit 40) n), '[]')) $$;
create or replace function notif_read() returns void language sql security definer set search_path to 'public' as $$ update notifications set read = true where user_id = auth.uid() and not read $$;

-- ===== заведение =====
create or replace function venue_purchases(p_venue uuid, p_before timestamptz default null, p_green boolean default false, p_limit int default 50) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare mg boolean := is_manager_of(p_venue); r jsonb;
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'amount',amount,'discount_amount',discount_amount,'to_pay',to_pay,'network_fee',case when mg then network_fee end,'status',status,'mark',mark,'paid_at',paid_at,'created_at',created_at) order by created_at desc, id), '[]') into r from (
    select * from purchases where venue_id = p_venue and created_at < coalesce(p_before, 'infinity') and (mg or created_at > now() - interval '30 days') and (not coalesce(p_green,false) or mark = 'green')
    order by created_at desc, id limit least(greatest(coalesce(p_limit,50),1),2000)) x;
  return r;
end $$;
create or replace function venue_home(p_venue uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare mg boolean := is_manager_of(p_venue);
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  return jsonb_build_object('v', (select to_jsonb(v) - 'owner_id' from venues v where id = p_venue), 'vp', venue_purchases(p_venue),
    'claims', (select coalesce(jsonb_agg(c), '[]') from pending_claims(p_venue) c),
    'inv', case when mg then (select coalesce(jsonb_agg(i order by i.created_at desc), '[]') from (select * from invoices where venue_id = p_venue order by created_at desc limit 12) i) else '[]' end,
    'staff', case when mg then (select coalesce(jsonb_agg(jsonb_build_object('user_id',s.user_id,'role',s.role,'profiles',jsonb_build_object('display_name',p.display_name,'phone',p.phone))), '[]') from venue_staff s join profiles p on p.id = s.user_id where s.venue_id = p_venue) else '[]' end);
end $$;
create or replace function venue_stats(p_venue uuid, p_days int) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare f timestamptz := case when coalesce(p_days,0) > 0 then now() - make_interval(days => p_days) else '-infinity' end; r jsonb;
begin
  if not (is_manager_of(p_venue) or is_owner()) then raise exception 'not allowed'; end if;
  with g as (select client_id, min(created_at) f0 from purchases where venue_id = p_venue and status <> 'refunded' group by client_id),
       w as (select p.*, p.created_at = g.f0 first from purchases p join g using (client_id) where p.venue_id = p_venue and p.status <> 'refunded' and p.created_at >= f)
  select jsonb_build_object('n', count(*), 'amount', coalesce(sum(amount),0), 'fee', coalesce(sum(network_fee),0), 'clients', count(distinct client_id),
    'new', count(distinct client_id) filter (where first), 'returned', count(distinct client_id) filter (where not first), 'returned_amount', coalesce(sum(amount) filter (where not first),0),
    'green', count(*) filter (where mark = 'green'), 'discounts', coalesce(sum(discount_amount),0)) into r from w;
  return r || jsonb_build_object(
    'unpaid', (select coalesce(sum(network_fee),0) from purchases where venue_id = p_venue and status = 'confirmed' and paid_at is null and invoice_id is null) + (select coalesce(sum(amount),0) from invoices where venue_id = p_venue and not paid),
    'credit', (select coalesce(sum(amount),0) from venue_credits where venue_id = p_venue and invoice_id is null and settled_at is null),
    'gifts', (select count(*) from gift_orders where venue_id = p_venue and status = 'redeemed' and redeemed_at >= f));
end $$;

-- ===== владелец =====
create or replace function _must_owner() returns void language plpgsql stable security definer set search_path to 'public' as $$ begin if not is_owner() then raise exception 'owner only'; end if; end $$;
create or replace function _dash(p_days int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare f timestamptz := case when p_days > 0 then now() - make_interval(days => p_days) else '-infinity' end; r jsonb; rate numeric;
begin
  select value into rate from settings where key = 'points_per_dram';
  select jsonb_build_object('n', count(*), 'turnover', coalesce(sum(amount),0), 'fee', coalesce(sum(network_fee),0), 'points', coalesce(sum(points),0), 'income', coalesce(sum(network_fee),0) - floor(coalesce(sum(points),0) / rate)) into r
    from purchases where status <> 'refunded' and created_at >= f;
  r := r || jsonb_build_object('buyers', (select count(*) from (select 1 from purchases where status <> 'refunded' and created_at >= f group by client_id) x),
    'clients', (select count(*) from profiles where role = 'client'), 'clients_new', (select count(*) from profiles where role = 'client' and created_at >= f),
    'points_live', (select coalesce(sum(points),0) from points_ledger where expires_at is null or expires_at > now() or points < 0));
  insert into dash_cache(days, data, at) values (p_days, r, clock_timestamp()) on conflict (days) do update set data = excluded.data, at = excluded.at;
  return r;
end $$;
create or replace function owner_dashboard(p_days int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d int := case when p_days in (14,30) then p_days else 0 end; c dash_cache; t0 timestamptz; big boolean; r jsonb;
begin
  perform _must_owner(); perform process_refund_timeouts();
  select reltuples > 300000 into big from pg_class where oid = 'purchases'::regclass;
  select * into c from dash_cache where days = d;
  if c.days is null or c.at < (now() - case when big then interval '1 hour' else interval '5 seconds' end) then r := _dash(d); t0 := now(); else r := c.data; t0 := c.at; end if;
  return r || jsonb_build_object('at', t0,
    'venues', (select count(*) from venues where status = 'active'), 'pending', (select count(*) from venues where status = 'pending'),
    'orders', (select count(*) from gift_orders where status = 'new'), 'checks', (select count(*) from purchases where status in ('disputed','refund_requested')),
    'set', (select jsonb_object_agg(key, value) from settings)) || (
    with a as (select venue_id, sum(network_fee) s from purchases where status = 'confirmed' and paid_at is null and invoice_id is null group by venue_id),
         i as (select venue_id, sum(amount) s, coalesce(sum(amount) filter (where created_at < now() - interval '3 days'),0) late from invoices where not paid group by venue_id),
         k as (select venue_id, sum(amount) s from venue_credits where invoice_id is null and settled_at is null group by venue_id),
         x as (select v.id, v.name, coalesce(a.s,0)+coalesce(i.s,0) unpaid, coalesce(i.late,0) late, coalesce(k.s,0) credit from venues v left join a on a.venue_id = v.id left join i on i.venue_id = v.id left join k on k.venue_id = v.id where a.s > 0 or i.s > 0 or k.s > 0)
    select jsonb_build_object('debt_total', coalesce(sum(unpaid),0), 'debt_late', coalesce(sum(late),0), 'debt_n', count(*) filter (where unpaid > 0), 'debts', coalesce((select jsonb_agg(y) from (select * from x order by late desc, unpaid desc limit 30) y), '[]')) from x);
end $$;
create or replace function owner_venues(p_q text default null, p_status text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r jsonb; d text := regexp_replace(coalesce(p_q,''), '\D', '', 'g');
begin
  perform _must_owner();
  select coalesce(jsonb_agg(z.j), '[]') into r from (
    select to_jsonb(v) || jsonb_build_object('phone',q.phone,'contact_name',q.contact_name,'tax_id',q.tax_id, 'rule', to_jsonb(effective_rule(v.id)),
      'unpaid', (select coalesce(sum(network_fee),0) from purchases p where p.venue_id = v.id and p.status = 'confirmed' and p.paid_at is null and p.invoice_id is null),
      'invoices', (select coalesce(jsonb_agg(i order by i.created_at desc), '[]') from invoices i where i.venue_id = v.id and not i.paid),
      'credit', (select coalesce(sum(amount),0) from venue_credits c where c.venue_id = v.id and c.invoice_id is null and c.settled_at is null)) j
    from venues v left join venue_private q on q.venue_id = v.id
    where (coalesce(p_status,'') = '' or v.status = p_status) and (coalesce(p_q,'') = '' or v.name ilike '%' || p_q || '%' or v.address ilike '%' || p_q || '%' or (length(d) >= 4 and regexp_replace(coalesce(q.phone,''), '\D', '', 'g') like '%' || d || '%'))
    order by (v.status = 'pending') desc, v.created_at desc, v.id offset greatest(coalesce(p_off,0),0) limit 21) z;
  return r;
end $$;
create or replace function owner_find_venue(p_q text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner(); return (select coalesce(jsonb_agg(x), '[]') from (select id, name, address from venues where status = 'active' and name ilike '%' || coalesce(p_q,'') || '%' order by name limit 20) x); end $$;
create or replace function owner_check(p_off int default 0) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner(); perform process_refund_timeouts();
  return (select coalesce(jsonb_agg(x), '[]') from (select p.id, p.amount, p.status, p.created_at, jsonb_build_object('name',v.name) venues, jsonb_build_object('display_name',c.display_name,'phone',c.phone) profiles,
      (select status from refunds f where f.purchase_id = p.id) refund, exists(select 1 from disputes d where d.purchase_id = p.id and d.client_id = p.client_id and d.status = 'open') by_client
    from purchases p join venues v on v.id = p.venue_id join profiles c on c.id = p.client_id where p.status in ('disputed','refund_requested') order by p.created_at desc offset greatest(coalesce(p_off,0),0) limit 21) x);
end $$;
create or replace function owner_rules() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner(); return (select coalesce(jsonb_agg(r order by r.level, r.category), '[]') from (select distinct on (level, category) * from percent_rules where level <> 'venue' order by level, category, starts_at desc) r); end $$;
create or replace function rule_save(p_level text, p_category text, p_total numeric, p_ds numeric, p_ps numeric) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner();
  if p_level not in ('all','category') or (p_level = 'category' and coalesce(p_category,'') = '') then raise exception 'bad rule'; end if;
  if p_total is null or p_total <= 0 or p_total > 50 or p_ds is null or p_ds not between 0 and 100 or p_ps is null or p_ps not between 0 and 100 then raise exception 'bad percent'; end if;
  insert into percent_rules(level, category, total_pct, discount_network_share, points_network_share, created_by) values (p_level, case when p_level = 'category' then p_category end, p_total, p_ds, p_ps, auth.uid());
end $$;
create or replace function owner_gifts(p_q text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner(); return (select coalesce(jsonb_agg(x), '[]') from (select g.*, coalesce(c.cost,0) cost, v.name venue_name from gifts g left join gift_costs c on c.gift_id = g.id left join venues v on v.id = g.venue_id where coalesce(p_q,'') = '' or g.title ilike '%' || p_q || '%' or v.name ilike '%' || p_q || '%' order by g.active desc, g.price_points, g.id offset greatest(coalesce(p_off,0),0) limit 21) x); end $$;
create or replace function gift_save(p_id uuid, p_title text, p_price bigint, p_stock int, p_active boolean, p_venue uuid, p_cost bigint, p_image text default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare g uuid := p_id;
begin
  perform _must_owner();
  if coalesce(p_price,0) <= 0 or coalesce(p_stock,-1) < 0 then raise exception 'bad value'; end if;
  if g is null then
    if length(trim(coalesce(p_title,''))) = 0 then raise exception 'bad value'; end if;
    insert into gifts(title, price_points, stock, active, venue_id, image_url) values (left(trim(p_title),120), p_price, p_stock, coalesce(p_active,true), p_venue, p_image) returning id into g;
  else
    update gifts set price_points = p_price, stock = p_stock, active = coalesce(p_active, active), venue_id = p_venue, image_url = coalesce(p_image, image_url), title = coalesce(nullif(left(trim(p_title),120),''), title) where id = g;
    if not found then raise exception 'no gift'; end if;
  end if;
  insert into gift_costs(gift_id, cost) values (g, case when p_venue is null then 0 else greatest(coalesce(p_cost,0),0) end) on conflict (gift_id) do update set cost = excluded.cost;
  return g;
end $$;
create or replace function gift_image(p_id uuid, p_image text) returns void language plpgsql security definer set search_path to 'public' as $$ begin perform _must_owner(); update gifts set image_url = p_image where id = p_id; end $$;
create or replace function owner_orders(p_status text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner(); return (select coalesce(jsonb_agg(x), '[]') from (select o.*, jsonb_build_object('title',g.title) gifts, jsonb_build_object('display_name',p.display_name,'phone',p.phone) profiles, case when v.id is not null then jsonb_build_object('name',v.name) end venues from gift_orders o join gifts g on g.id = o.gift_id join profiles p on p.id = o.client_id left join venues v on v.id = o.venue_id where coalesce(p_status,'') = '' or o.status = p_status order by o.created_at desc offset greatest(coalesce(p_off,0),0) limit 21) x); end $$;
create or replace function order_set(p_order uuid, p_status text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner();
  update gift_orders set status = p_status where id = p_order and ((status = 'new' and p_status = 'sent') or (status = 'sent' and p_status = 'delivered'));
  if not found then raise exception 'bad status'; end if;
end $$;
create or replace function help_info() returns jsonb language sql stable security definer set search_path to 'public' as $$ select jsonb_object_agg(key, value) || jsonb_build_object('bot', _secret('bot_username')) from app_settings $$;
create or replace function push_key() returns text language sql stable security definer set search_path to 'public' as $$ select _secret('vapid_public') $$;

-- фото хранятся в базе (сжатые), отдаются с вечным кэшем
create or replace function image_save(p_mime text, p_b64 text) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid;
begin
  if not (is_owner() or exists (select 1 from venue_staff where user_id = auth.uid() and role = 'manager')) then raise exception 'not allowed'; end if;
  if p_mime not in ('image/jpeg','image/png','image/webp') then raise exception 'bad image'; end if;
  if not is_owner() and (select count(*) from images where owner = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'too many'; end if;
  insert into images(owner, mime, data) values (auth.uid(), p_mime, decode(p_b64, 'base64')) returning id into i; return i;
end $$;

-- ===== служебное (вызывает только сервер) =====
create or replace function svc_secrets() returns jsonb language sql stable security definer set search_path to 'public' as $$ select coalesce(jsonb_object_agg(key, value), '{}') from internal_secrets $$;
create or replace function svc_set_secret(p_key text, p_value text) returns void language sql security definer set search_path to 'public' as $$ insert into internal_secrets(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value $$;
create or replace function svc_first_vapid(p_pub text, p_priv text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  perform pg_advisory_xact_lock(77);
  if _secret('vapid_private') is null then insert into internal_secrets(key, value) values ('vapid_public', p_pub), ('vapid_private', p_priv); end if;
  return svc_secrets();
end $$;
create or replace function svc_import_done(p_phone text) returns void language plpgsql security definer set search_path to 'public' as $$
begin delete from internal_secrets where key = 'import_code'; if p_phone <> '' then update app_settings set value = p_phone where key = 'help_phone'; end if; end $$;
create or replace function svc_image(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$ select jsonb_build_object('m', mime, 'd', encode(data,'base64')) from images where id = p_id $$;
create or replace function svc_push_subs(p_users uuid[]) returns jsonb language sql stable security definer set search_path to 'public' as $$ select coalesce(jsonb_agg(jsonb_build_object('id',id,'endpoint',endpoint)), '[]') from push_subs where user_id = any(p_users) $$;
create or replace function svc_push_gone(p_ids bigint[]) returns void language sql security definer set search_path to 'public' as $$ delete from push_subs where id = any(p_ids) $$;
create or replace function svc_tg_link(p_phone text, p_chat bigint) returns boolean language plpgsql security definer set search_path to 'public' as $$ begin update profiles set tg_chat_id = p_chat where digits = _norm(p_phone) and digits <> ''; return found; end $$;
create or replace function svc_tg_who(p_chat bigint) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('n', (select count(*) from support_msgs where user_chat = p_chat and created_at > now() - interval '1 hour'), 'p', (select jsonb_build_object('name',display_name,'phone',phone,'role',role) from profiles where tg_chat_id = p_chat limit 1)) $$;
create or replace function svc_tg_map(p_ids bigint[], p_chat bigint) returns void language sql security definer set search_path to 'public' as $$ insert into support_msgs(group_msg_id, user_chat) select unnest(p_ids), p_chat on conflict do nothing $$;
create or replace function svc_tg_find(p_msg bigint) returns bigint language sql stable security definer set search_path to 'public' as $$ select user_chat from support_msgs where group_msg_id = p_msg $$;
create or replace function svc_cron(p_daily boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform process_refund_timeouts();
  if p_daily then
    perform auto_invoices();
    update purchase_requests set status = 'expired', decided_at = now() where status = 'pending' and created_at < now() - interval '15 days';
    delete from notifications where created_at < now() - interval '90 days';
    delete from login_codes where sent_at < now() - interval '2 days'; delete from reset_codes where expires_at < now() - interval '2 days';
    delete from support_msgs where created_at < now() - interval '90 days';
    delete from audit_log where created_at < now() - interval '2 years';
  end if;
end $$;

-- ===== единая дверь =====
create or replace function _call(p_fn text, p_args jsonb) returns jsonb language plpgsql set search_path to 'public' as $$
declare f pg_proc; n int; i int; q text := ''; nm text; r jsonb;
begin
  select * into strict f from pg_proc where proname = p_fn and pronamespace = 'public'::regnamespace;
  n := f.pronargs;
  for i in 1..n loop
    nm := f.proargnames[i];
    if p_args ? nm then
      if format_type(f.proargtypes[i-1], null) like '%[]' then q := q || format('%s%I => (select array_agg(e)::%s from jsonb_array_elements_text($1->%L) e)', case when q = '' then '' else ', ' end, nm, format_type(f.proargtypes[i-1], null), nm);
      else q := q || format('%s%I => ($1->>%L)::%s', case when q = '' then '' else ', ' end, nm, nm, format_type(f.proargtypes[i-1], null)); end if;
    elsif i <= n - f.pronargdefaults then q := q || format('%s%I => null', case when q = '' then '' else ', ' end, nm); end if;
  end loop;
  if f.prorettype = 'void'::regtype then execute format('select 1 from (select %I(%s)) x', p_fn, q) using p_args; return null; end if;
  if f.proretset then execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %I(%s) x', p_fn, q) into r using p_args;
  else execute format('select to_jsonb(x) from (select %I(%s) x) y', p_fn, q) into r using p_args; end if;
  return r;
end $$;
create or replace function api(p_uid uuid, p_ver int, p_fn text, p_args jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare l text; r jsonb; p text;
begin
  select lvl into l from api_fns where name = p_fn;
  if l is null or l = 'svc' then raise exception 'unknown'; end if;
  perform set_config('app.uid', '', true), set_config('app.push', '', true);
  if p_uid is not null then
    if exists (select 1 from auth_users where id = p_uid and ver = p_ver) then perform set_config('app.uid', p_uid::text, true);
    elsif l = 'user' then raise exception 'session'; end if;
  elsif l = 'user' then raise exception 'session'; end if;
  r := _call(p_fn, coalesce(p_args, '{}'));
  p := current_setting('app.push', true);
  return jsonb_build_object('d', r) || case when p <> '' then jsonb_build_object('p', to_jsonb(string_to_array(rtrim(p, ','), ','))) else '{}' end;
end $$;
create or replace function svc(p_fn text, p_args jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r jsonb; p text;
begin
  if not exists (select 1 from api_fns where name = p_fn and lvl = 'svc') then raise exception 'unknown'; end if;
  perform set_config('app.uid', '', true), set_config('app.push', '', true);
  r := _call(p_fn, coalesce(p_args, '{}')); p := current_setting('app.push', true);
  return jsonb_build_object('d', r) || case when p <> '' then jsonb_build_object('p', to_jsonb(string_to_array(rtrim(p, ','), ','))) else '{}' end;
end $$;
insert into api_fns(name, lvl) select unnest(string_to_array('auth_kind auth_register auth_password auth_pin auth_code_verify auth_reset venue_pins', ' ')), 'anon';
insert into api_fns(name, lvl) select unnest(string_to_array('me set_language client_home gift_list venue_list venue_card venue_reviews venue_by_code notif_poll notif_read venue_purchases venue_home venue_stats owner_dashboard owner_venues owner_find_venue owner_check owner_rules rule_save owner_gifts gift_save gift_image owner_orders order_set help_info push_key image_save change_password owner_reset_pin make_reset_code add_staff refresh_qr transfer_points set_setting set_choice confirm_refund reject_refund dispute_purchase set_mark set_venue_paused set_return_days set_venue_offer leave_review set_my_address register_venue save_push_sub remove_push_sub set_venue_location set_venue_profile set_my_pin lookup_client create_purchase decide_claim claim_purchase quote_purchase order_gift gift_by_code redeem_gift request_refund approve_venue apply_proposed_terms set_venue_percent set_venue_mix create_invoice pay_invoice mark_paid settle_credits set_first_bonus owner_resolve_purchase cancel_gift_order', ' ')), 'user';
insert into api_fns(name, lvl) select unnest(string_to_array('svc_secrets svc_set_secret svc_first_vapid svc_import_done svc_image svc_push_subs svc_push_gone svc_tg_link svc_tg_who svc_tg_map svc_tg_find svc_cron auth_code_make', ' ')), 'svc';
revoke all on all tables in schema public from public;
revoke execute on all functions in schema public from public;

-- ключи создаются прямо в базе, их никто не видит
insert into internal_secrets(key, value) select k, encode(gen_random_bytes(32),'hex') from unnest(array['auth_key','bot_webhook_secret','import_code']) k;

-- новая заявка заведения: сигнал владельцу сети
create or replace function trg_venue_new() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin if new.status = 'pending' then perform notify_owners('venue_new', jsonb_build_object('venue', new.name)); end if; return new; end $$;
create trigger venue_new_notify after insert on venues for each row execute function trg_venue_new();
revoke execute on function trg_venue_new() from public;

-- пробное уведомление самому себе (кнопка в разделе «Уведомления»)
create or replace function push_test() returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from notifications where user_id = auth.uid() and kind = 'test' and created_at > now() - interval '8 seconds') then return; end if;
  delete from notifications where user_id = auth.uid() and kind = 'test';
  perform notify(auth.uid(), 'test', '{}'::jsonb);
end $$;
insert into api_fns(name, lvl) values ('push_test', 'user');
revoke execute on function push_test() from public;

-- владельцу: с каждой покупки кому сколько (комиссия, выгода клиента, бонусы, остаток сети)
create index ledger_bonus on points_ledger(created_at) where kind = 'bonus' and purchase_id is not null;
create or replace function _dash(p_days int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare f timestamptz := case when p_days > 0 then now() - make_interval(days => p_days) else '-infinity' end; r jsonb; rate numeric; b bigint;
begin
  select value into rate from settings where key = 'points_per_dram';
  select coalesce(sum(points),0) into b from points_ledger where kind = 'bonus' and purchase_id is not null and created_at >= f;
  select jsonb_build_object('n', count(*), 'turnover', coalesce(sum(amount),0), 'fee', coalesce(sum(network_fee),0), 'points', coalesce(sum(points),0), 'discounts', coalesce(sum(discount_amount),0),
    'cost_points', ceil(coalesce(sum(points),0) / rate), 'cost_bonus', ceil(b / rate), 'paid', coalesce(sum(network_fee) filter (where paid_at is not null),0),
    'income', coalesce(sum(network_fee),0) - ceil(coalesce(sum(points),0) / rate) - ceil(b / rate)) into r
    from purchases where status <> 'refunded' and created_at >= f;
  r := r || jsonb_build_object('buyers', (select count(*) from (select 1 from purchases where status <> 'refunded' and created_at >= f group by client_id) x),
    'clients', (select count(*) from profiles where role = 'client'), 'clients_new', (select count(*) from profiles where role = 'client' and created_at >= f),
    'points_live', (select coalesce(sum(points),0) from points_ledger where expires_at is null or expires_at > now() or points < 0));
  r := r || jsonb_build_object('gift_fund', ceil(greatest((r->>'points_live')::numeric,0) / rate));
  insert into dash_cache(days, data, at) values (p_days, r, clock_timestamp()) on conflict (days) do update set data = excluded.data, at = excluded.at;
  return r;
end $$;
create or replace function owner_purchases(p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r jsonb; rate numeric;
begin
  perform _must_owner();
  select value into rate from settings where key = 'points_per_dram';
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'venue',v.name,'client',c.display_name,'amount',x.amount,'status',x.status,'created_at',x.created_at,'fee',x.network_fee,'discount',x.discount_amount,'points',x.points,'bonus',x.b,
      'left', x.network_fee - ceil(x.points / rate) - ceil(x.b / rate)) order by x.created_at desc, x.id), '[]') into r
    from (select p.*, (select coalesce(sum(l.points),0) from points_ledger l where l.purchase_id = p.id and l.kind = 'bonus') b from purchases p order by p.created_at desc, p.id offset greatest(coalesce(p_off,0),0) limit 21) x
    join venues v on v.id = x.venue_id join profiles c on c.id = x.client_id;
  return r;
end $$;
insert into api_fns(name, lvl) values ('owner_purchases', 'user');
revoke execute on function _dash(int), owner_purchases(int) from public;

-- видео подарка: ссылка (YouTube, Instagram, TikTok...)
alter table gifts add column video_url text;
drop function gift_save(uuid,text,bigint,int,boolean,uuid,bigint,text);
create function gift_save(p_id uuid, p_title text, p_price bigint, p_stock int, p_active boolean, p_venue uuid, p_cost bigint, p_image text default null, p_video text default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare g uuid := p_id; vd text := left(trim(coalesce(p_video,'')),500);
begin
  perform _must_owner();
  if coalesce(p_price,0) <= 0 or coalesce(p_stock,-1) < 0 then raise exception 'bad value'; end if;
  if vd <> '' and vd !~ '^https://[^\s"''<>]+$' then raise exception 'bad video'; end if;
  if g is null then
    if length(trim(coalesce(p_title,''))) = 0 then raise exception 'bad value'; end if;
    insert into gifts(title, price_points, stock, active, venue_id, image_url, video_url) values (left(trim(p_title),120), p_price, p_stock, coalesce(p_active,true), p_venue, p_image, nullif(vd,'')) returning id into g;
  else
    update gifts set price_points = p_price, stock = p_stock, active = coalesce(p_active, active), venue_id = p_venue, image_url = coalesce(p_image, image_url), video_url = case when p_video is null then video_url else nullif(vd,'') end, title = coalesce(nullif(left(trim(p_title),120),''), title) where id = g;
    if not found then raise exception 'no gift'; end if;
  end if;
  insert into gift_costs(gift_id, cost) values (g, case when p_venue is null then 0 else greatest(coalesce(p_cost,0),0) end) on conflict (gift_id) do update set cost = excluded.cost;
  return g;
end $$;
create or replace function gift_list(p_big boolean, p_q text default null, p_off int default 0) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'price_points',price_points,'stock',stock,'image_url',image_url,'video_url',video_url,'venue_id',venue_id,'venues',case when vn is not null then jsonb_build_object('name',vn,'address',va) end) order by price_points, id), '[]') from (
    select g.*, v.name vn, v.address va from gifts g left join venues v on v.id = g.venue_id
    where g.active and (case when p_big then g.price_points > 2000 else g.price_points <= 2000 end) and (g.venue_id is null or (v.status = 'active' and not v.paused))
      and (coalesce(p_q,'') = '' or g.title ilike '%' || p_q || '%' or v.name ilike '%' || p_q || '%')
    order by g.price_points, g.id offset greatest(coalesce(p_off,0),0) limit 21) x $$;
-- владельцу: деньги по каждому заведению
create or replace function owner_money(p_q text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare rate numeric;
begin
  perform _must_owner(); select value into rate from settings where key = 'points_per_dram';
  return (select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'n',s.n,'turnover',s.t,'fee',s.fee,'paid',s.paid,'wait',s.fee-s.paid,'gifts',ceil(s.pts/rate)+ceil(b.b/rate),'left',s.fee-ceil(s.pts/rate)-ceil(b.b/rate)) order by v.name, v.id), '[]') from (
      select id, name from venues where status <> 'pending' and (coalesce(p_q,'') = '' or name ilike '%' || p_q || '%') order by name, id offset greatest(coalesce(p_off,0),0) limit 21) v
    cross join lateral (select count(*) n, coalesce(sum(amount),0) t, coalesce(sum(network_fee),0) fee, coalesce(sum(network_fee) filter (where paid_at is not null),0) paid, coalesce(sum(points),0) pts from purchases p where p.venue_id = v.id and p.status <> 'refunded') s
    cross join lateral (select coalesce(sum(l.points),0) b from points_ledger l join purchases p on p.id = l.purchase_id where l.kind = 'bonus' and l.purchase_id is not null and p.venue_id = v.id) b);
end $$;
-- владельцу: баллы каждого клиента
create or replace function owner_clients(p_q text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare rate numeric; d text := regexp_replace(coalesce(p_q,''), '\D', '', 'g');
begin
  perform _must_owner(); select value into rate from settings where key = 'points_per_dram';
  return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.display_name,'phone',c.phone,'n',k.n,'spent',k.s,'total',greatest(b.tot,0),'ready',greatest(least(available_points(c.id), b.tot),0),'drams',ceil(greatest(b.tot,0)/rate)) order by c.created_at desc, c.id), '[]') from (
      select id, display_name, phone, created_at from profiles where role = 'client' and (coalesce(p_q,'') = '' or display_name ilike '%' || p_q || '%' or (length(d) >= 4 and digits like '%' || d || '%')) order by created_at desc, id offset greatest(coalesce(p_off,0),0) limit 21) c
    cross join lateral (select coalesce(sum(points),0) tot from points_ledger where client_id = c.id and (expires_at is null or expires_at > now() or points < 0)) b
    cross join lateral (select count(*) n, coalesce(sum(amount),0) s from purchases where client_id = c.id and status <> 'refunded') k);
end $$;
insert into api_fns(name, lvl) values ('owner_money', 'user'), ('owner_clients', 'user');
revoke execute on function gift_save(uuid,text,bigint,int,boolean,uuid,bigint,text,text), owner_money(text,int), owner_clients(text,int) from public;

-- бонусы никогда не уводят сеть в минус; учёт потраченного на подарки
CREATE OR REPLACE FUNCTION public.available_points(p_uid uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(sum(l.points), 0)::bigint from points_ledger l
  where l.client_id = p_uid
    and (l.expires_at is null or l.expires_at > now() or l.points < 0)
    and (
      l.kind in ('spent','expired')
      or (l.kind = 'bonus' and l.available_at <= now() and (l.purchase_id is null or exists (select 1 from purchases p where p.id = l.purchase_id and p.paid_at is not null)))
      or (
        l.kind <> 'bonus'
        and exists (select 1 from purchases p where p.id = l.purchase_id and p.paid_at is not null)
        and (case when l.kind = 'refund'
              then coalesce((select min(e.available_at) from points_ledger e where e.purchase_id = l.purchase_id and e.kind = 'earned'), l.available_at)
              else l.available_at end) <= now()
      )
    );
$function$;
CREATE OR REPLACE FUNCTION public.trg_first_bonus()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b bigint; m bigint; vd int; rate numeric;
begin
  select value::bigint into b from settings where key = 'first_bonus_points';
  select value::bigint into m from settings where key = 'first_bonus_min_amount';
  if coalesce(b,0) <= 0 or new.amount < coalesce(m,0) then return new; end if;
  if exists (select 1 from purchases where client_id = new.client_id and id <> new.id and status <> 'refunded') then return new; end if;
  if (select coalesce(sum(points),0) from points_ledger where client_id = new.client_id and note = 'first_bonus') > 0 then return new; end if;
  -- не больше того, что остаётся сети с этой покупки
  select value into rate from settings where key = 'points_per_dram';
  b := least(b, floor((new.network_fee - ceil(new.points / rate)) * rate)); if b <= 0 then return new; end if;
  select value::int into vd from settings where key = 'points_valid_days';
  insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at, note) values (new.client_id, new.id, 'bonus', b, new.points_available_at, now() + make_interval(days => vd), 'first_bonus');
  perform notify(new.client_id, 'first_bonus', jsonb_build_object('points', b));
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_referral_reward()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r referrals; bonus numeric; mx numeric; valid numeric; cnt bigint; rate numeric; room numeric;
begin
  select * into r from referrals where invitee_id = new.client_id and rewarded_at is null for update;
  if not found then return new; end if;
  select value into bonus from settings where key = 'referral_bonus_points';
  select value into mx from settings where key = 'referral_max_per_user';
  select value into valid from settings where key = 'points_valid_days';
  if coalesce(bonus, 0) <= 0 then return new; end if;
  select count(*) into cnt from referrals where inviter_id = r.inviter_id and rewarded_at is not null;
  -- бонус за друга платится целиком и только если покрывается этой покупкой; иначе ждёт следующей
  select value into rate from settings where key = 'points_per_dram';
  select new.network_fee - ceil((new.points + coalesce(sum(points),0)) / rate) into room from points_ledger where purchase_id = new.id and kind = 'bonus';
  if ceil(bonus * (case when cnt < mx then 2 else 1 end) / rate) > room then return new; end if;
  update referrals set rewarded_at = now() where id = r.id;
  insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at, note)
    values (r.invitee_id, new.id, 'bonus', bonus::bigint, new.points_available_at, now() + make_interval(days => valid::int), 'referral');
  perform notify(r.invitee_id, 'referral_bonus', jsonb_build_object('points', bonus::bigint));
  if cnt < mx then
    insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at, note)
      values (r.inviter_id, new.id, 'bonus', bonus::bigint, new.points_available_at, now() + make_interval(days => valid::int), 'referral');
    perform notify(r.inviter_id, 'referral_bonus', jsonb_build_object('points', bonus::bigint));
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.trg_purchase_money()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i invoices; b bigint; av timestamptz; ex timestamptz;
begin
  if new.status = old.status then return new; end if;
  if new.status = 'refunded' then
    if (new.invoice_id is not null or new.paid_at is not null) and new.network_fee > 0 then
      insert into venue_credits(venue_id, kind, amount, purchase_id) values (new.venue_id, 'refund', new.network_fee, new.id) on conflict do nothing;
    end if;
    select sum(points), max(available_at), max(expires_at) into b, av, ex from points_ledger where purchase_id = new.id and note = 'first_bonus';
    if coalesce(b,0) > 0 then
      insert into points_ledger(client_id, purchase_id, kind, points, available_at, note) values (new.client_id, new.id, 'bonus', -b, av, 'first_bonus');
    end if;
    if exists (select 1 from points_ledger where purchase_id = new.id and note = 'referral') then
      insert into points_ledger(client_id, purchase_id, kind, points, available_at, note) select client_id, new.id, 'bonus', -sum(points), max(available_at), 'referral' from points_ledger where purchase_id = new.id and note = 'referral' group by client_id having sum(points) > 0;
      update referrals set rewarded_at = null where invitee_id = new.client_id;
    end if;
  elsif new.status = 'confirmed' and new.paid_at is null and new.invoice_id is not null then
    select * into i from invoices where id = new.invoice_id;
    if i.paid then new.paid_at := i.paid_at; end if;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.order_gift(p_gift uuid, p_delivery text)
 RETURNS gift_orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g gifts; avail bigint; o gift_orders; vn text;
begin
  perform 1 from profiles where id = auth.uid() and role = 'client' for update;
  if not found then raise exception 'not allowed'; end if;
  select * into g from gifts where id = p_gift and active and stock > 0 for update;
  if not found then raise exception 'gift unavailable'; end if;
  if g.venue_id is null then
    if p_delivery is null or length(trim(p_delivery)) < 5 then raise exception 'delivery address required'; end if;
  else
    select name into vn from venues where id = g.venue_id and status = 'active' and not paused;
    if vn is null then raise exception 'gift unavailable'; end if;
  end if;
  avail := available_points(auth.uid());
  if avail < g.price_points then raise exception 'not enough available points'; end if;
  update gifts set stock = stock - 1 where id = g.id;
  insert into points_ledger(client_id, kind, points) values (auth.uid(), 'spent', -g.price_points);
  if g.venue_id is null then
    insert into gift_orders(client_id, gift_id, points_spent, delivery) values (auth.uid(), g.id, g.price_points, trim(p_delivery)) returning * into o;
  else
    insert into gift_orders(client_id, gift_id, points_spent, status, venue_id, code) values (auth.uid(), g.id, g.price_points, 'ready', g.venue_id, 'G-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) returning * into o;
  end if;
  insert into gift_order_costs(order_id, cost) values (o.id, coalesce((select cost from gift_costs where gift_id = g.id), 0));
  return o;
end $function$;
create or replace function gift_save(p_id uuid, p_title text, p_price bigint, p_stock int, p_active boolean, p_venue uuid, p_cost bigint, p_image text default null, p_video text default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare g uuid := p_id; vd text := left(trim(coalesce(p_video,'')),500);
begin
  perform _must_owner();
  if coalesce(p_price,0) <= 0 or coalesce(p_stock,-1) < 0 then raise exception 'bad value'; end if;
  if vd <> '' and vd !~ '^https://[^\s"''<>]+$' then raise exception 'bad video'; end if;
  if g is null then
    if length(trim(coalesce(p_title,''))) = 0 then raise exception 'bad value'; end if;
    insert into gifts(title, price_points, stock, active, venue_id, image_url, video_url) values (left(trim(p_title),120), p_price, p_stock, coalesce(p_active,true), p_venue, p_image, nullif(vd,'')) returning id into g;
  else
    update gifts set price_points = p_price, stock = p_stock, active = coalesce(p_active, active), venue_id = p_venue, image_url = coalesce(p_image, image_url), video_url = case when p_video is null then video_url else nullif(vd,'') end, title = coalesce(nullif(left(trim(p_title),120),''), title) where id = g;
    if not found then raise exception 'no gift'; end if;
  end if;
  insert into gift_costs(gift_id, cost) values (g, greatest(coalesce(p_cost,0),0)) on conflict (gift_id) do update set cost = excluded.cost;
  return g;
end $$;
create or replace function _dash(p_days int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare f timestamptz := case when p_days > 0 then now() - make_interval(days => p_days) else '-infinity' end; r jsonb; rate numeric; b bigint;
begin
  select value into rate from settings where key = 'points_per_dram';
  select coalesce(sum(points),0) into b from points_ledger where kind = 'bonus' and purchase_id is not null and created_at >= f;
  select jsonb_build_object('n', count(*), 'turnover', coalesce(sum(amount),0), 'fee', coalesce(sum(network_fee),0), 'points', coalesce(sum(points),0), 'discounts', coalesce(sum(discount_amount),0),
    'cost_points', ceil(coalesce(sum(points),0) / rate), 'cost_bonus', ceil(b / rate), 'paid', coalesce(sum(network_fee) filter (where paid_at is not null),0),
    'income', coalesce(sum(network_fee),0) - ceil(coalesce(sum(points),0) / rate) - ceil(b / rate)) into r
    from purchases where status <> 'refunded' and created_at >= f;
  r := r || jsonb_build_object('buyers', (select count(*) from (select 1 from purchases where status <> 'refunded' and created_at >= f group by client_id) x),
    'clients', (select count(*) from profiles where role = 'client'), 'clients_new', (select count(*) from profiles where role = 'client' and created_at >= f),
    'points_live', (select coalesce(sum(points),0) from points_ledger where expires_at is null or expires_at > now() or points < 0));
  r := r || (select jsonb_build_object('gifts_n', count(*), 'gifts_points', coalesce(sum(o.points_spent),0), 'gifts_cost', coalesce(sum(c.cost),0)) from gift_orders o left join gift_order_costs c on c.order_id = o.id where o.status <> 'cancelled' and o.created_at >= f);
  r := r || jsonb_build_object('gift_fund', ceil(greatest((r->>'points_live')::numeric,0) / rate));
  insert into dash_cache(days, data, at) values (p_days, r, clock_timestamp()) on conflict (days) do update set data = excluded.data, at = excluded.at;
  return r;
end $$;
create or replace function owner_clients(p_q text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare rate numeric; d text := regexp_replace(coalesce(p_q,''), '\D', '', 'g');
begin
  perform _must_owner(); select value into rate from settings where key = 'points_per_dram';
  return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.display_name,'phone',c.phone,'n',k.n,'spent',k.s,'gifts_n',o.n,'gifts_points',o.s,'total',greatest(b.tot,0),'ready',greatest(least(available_points(c.id), b.tot),0),'drams',ceil(greatest(b.tot,0)/rate)) order by c.created_at desc, c.id), '[]') from (
      select id, display_name, phone, created_at from profiles where role = 'client' and (coalesce(p_q,'') = '' or display_name ilike '%' || p_q || '%' or (length(d) >= 4 and digits like '%' || d || '%')) order by created_at desc, id offset greatest(coalesce(p_off,0),0) limit 21) c
    cross join lateral (select coalesce(sum(points),0) tot from points_ledger where client_id = c.id and (expires_at is null or expires_at > now() or points < 0)) b
    cross join lateral (select count(*) n, coalesce(sum(amount),0) s from purchases where client_id = c.id and status <> 'refunded') k
    cross join lateral (select count(*) n, coalesce(sum(points_spent),0) s from gift_orders where client_id = c.id and status <> 'cancelled') o);
end $$;
create index gift_orders_created on gift_orders(created_at);

-- ===== v108: сумму пишет заведение, подтверждает клиент; без PIN; семья на многих телефонах; проверка номера; важность на карте =====
alter table purchase_requests drop constraint purchase_requests_amount_check;
alter table purchase_requests add constraint purchase_requests_amount_check check (amount > 0 or (status in ('here','cancelled','expired') and amount = 0));
alter table purchase_requests drop constraint purchase_requests_status_check;
alter table purchase_requests add constraint purchase_requests_status_check check (status in ('here','pending','confirmed','rejected','expired','cancelled'));
alter table purchase_requests add column staff_id uuid, add column asked_at timestamptz;
alter table profiles add column phone_ok boolean not null default false;
update profiles set phone_ok = true where tg_chat_id is not null;
alter table venues add column map_level smallint not null default 1 check (map_level between 0 and 3);
create table links(code_hash text primary key, user_id uuid not null references profiles(id) on delete cascade, kind text not null check (kind in ('phone','tg')), expires_at timestamptz not null);
create index links_user on links(user_id, kind);
create table tg_start(chat bigint primary key, user_id uuid not null references profiles(id) on delete cascade, at timestamptz not null default now());

-- клиент у кассы: отсканировал баннер
create or replace function venue_checkin(p_code text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v venues; c profiles; r purchase_requests; s record;
begin
  select * into c from profiles where id = auth.uid() and role = 'client' for update;
  if not found then raise exception 'clients only'; end if;
  select * into v from venues where public_code = upper(trim(p_code)) and status = 'active';
  if not found then raise exception 'venue not found'; end if;
  if v.paused then raise exception 'venue paused'; end if;
  select * into r from purchase_requests where client_id = c.id and venue_id = v.id and ((status = 'here' and created_at > now() - interval '3 hours') or (status = 'pending' and created_at > now() - interval '14 days')) order by created_at desc limit 1;
  if not found then
    if (select count(*) from purchase_requests where client_id = c.id and created_at > now() - interval '1 day') >= 30 then raise exception 'too many requests'; end if;
    insert into purchase_requests(venue_id, client_id, amount, status) values (v.id, c.id, 0, 'here') returning * into r;
    for s in select user_id from venue_staff where venue_id = v.id loop
      perform notify(s.user_id, 'here', jsonb_build_object('venue', v.name, 'client', coalesce(c.display_name,'')));
    end loop;
  elsif r.status = 'here' then update purchase_requests set created_at = now() where id = r.id; end if;
  return jsonb_build_object('id', r.id, 'venue', v.name, 'status', r.status);
end $$;

-- заведение пишет сумму: клиент найден по QR или уже отметился у кассы
create or replace function offer_purchase(p_venue uuid, p_amount bigint, p_client uuid default null, p_request uuid default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v venues; r purchase_requests; cl uuid; mx numeric;
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  select * into v from venues where id = p_venue and status = 'active';
  if not found then raise exception 'venue not active'; end if;
  if v.paused then raise exception 'venue paused'; end if;
  if (effective_rule(p_venue)).id is null then raise exception 'no percent rule'; end if;
  select value into mx from settings where key = 'claim_max_amount';
  if p_amount is null or p_amount < 1 or p_amount > coalesce(mx, 1e8) then raise exception 'bad amount'; end if;
  if p_request is not null then select client_id into cl from purchase_requests where id = p_request and venue_id = p_venue; else cl := p_client; end if;
  perform 1 from profiles where id = cl and role = 'client' for update;
  if not found then raise exception 'client not found'; end if;
  if exists (select 1 from purchase_requests where client_id = cl and venue_id = p_venue and status = 'pending' and created_at > now() - interval '14 days') then raise exception 'already pending'; end if;
  update purchase_requests set status = 'pending', amount = p_amount, staff_id = auth.uid(), asked_at = now(), created_at = now() where id = (select id from purchase_requests where client_id = cl and venue_id = p_venue and status = 'here' order by created_at desc limit 1) returning * into r;
  if not found then insert into purchase_requests(venue_id, client_id, amount, status, staff_id, asked_at) values (p_venue, cl, p_amount, 'pending', auth.uid(), now()) returning * into r; end if;
  perform notify(cl, 'ask', jsonb_build_object('venue', v.name, 'amount', p_amount));
  return jsonb_build_object('id', r.id, 'amount', r.amount, 'status', r.status);
end $$;
create or replace function cancel_offer(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare r purchase_requests;
begin
  select * into r from purchase_requests where id = p_id for update;
  if not found or not is_staff_of(r.venue_id) then raise exception 'not staff of this venue'; end if;
  if r.status not in ('here','pending') then raise exception 'already decided'; end if;
  update purchase_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now() where id = r.id;
end $$;
-- подтверждает только сам покупатель
create or replace function answer_offer(p_id uuid, p_yes boolean, p_choice text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r purchase_requests; me uuid := auth.uid(); st uuid; pu purchases; v venues; old text;
begin
  select * into r from purchase_requests where id = p_id for update;
  if not found or r.client_id is distinct from me then raise exception 'not your purchase'; end if;
  if r.status <> 'pending' then raise exception 'already decided'; end if;
  if r.created_at < now() - interval '14 days' then raise exception 'claim expired'; end if;
  select * into v from venues where id = r.venue_id;
  if p_yes then
    select last_choice into old from profiles where id = me;
    -- скидку дают у кассы: если подтвердили позже, приходят баллы
    if r.asked_at < now() - interval '3 hours' then p_choice := 'points'; end if;
    if p_choice in ('discount','points') then update profiles set last_choice = p_choice where id = me and last_choice <> p_choice; end if;
    select user_id into st from venue_staff where venue_id = r.venue_id order by (user_id = r.staff_id) desc, (role = 'manager') desc limit 1;
    perform set_config('app.uid', st::text, true);
    pu := create_purchase(me, r.venue_id, r.amount);
    perform set_config('app.uid', me::text, true);
    if r.asked_at < now() - interval '3 hours' then update profiles set last_choice = old where id = me; end if;
    update purchase_requests set status = 'confirmed', decided_by = me, decided_at = now(), purchase_id = pu.id where id = r.id;
    perform notify(r.staff_id, 'ask_yes', jsonb_build_object('venue', v.name, 'amount', pu.amount, 'to_pay', pu.to_pay));
    return jsonb_build_object('status', 'confirmed', 'amount', pu.amount, 'to_pay', pu.to_pay, 'discount', pu.discount_amount, 'points', pu.points);
  end if;
  update purchase_requests set status = 'rejected', decided_by = me, decided_at = now() where id = r.id;
  perform notify(r.staff_id, 'ask_no', jsonb_build_object('venue', v.name, 'amount', r.amount));
  return jsonb_build_object('status', 'rejected');
end $$;
create or replace function _asks(p_user uuid) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'status',r.status,'venue',v.name,'amount',r.amount,'late',r.asked_at < now() - interval '3 hours','disc',q.disc,'pts',q.pts,'mix',q.mix) order by r.created_at desc), '[]')
    from purchase_requests r join venues v on v.id = r.venue_id left join lateral _quote(v.id, r.amount) q on r.status = 'pending'
    where r.client_id = p_user and ((r.status = 'pending' and r.created_at > now() - interval '14 days') or (r.status = 'here' and r.created_at > now() - interval '20 minutes')) $$;
create or replace function my_asks() returns jsonb language sql stable security definer set search_path to 'public' as $$ select _asks(auth.uid()) $$;
-- очередь у кассы: кто стоит, кто думает, кто только что ответил
create or replace function venue_queue(p_venue uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'status',r.status,'client',p.display_name,'amount',r.amount,'at',r.created_at,'to_pay',u.to_pay,'pid',u.id,'mark',u.mark) order by (r.status = 'here') desc, r.created_at desc), '[]')
    from purchase_requests r join profiles p on p.id = r.client_id left join purchases u on u.id = r.purchase_id
    where r.venue_id = p_venue and ((r.status = 'here' and r.created_at > now() - interval '3 hours') or (r.status = 'pending' and r.created_at > now() - interval '14 days') or (r.status in ('confirmed','rejected') and r.staff_id = auth.uid() and r.decided_at > now() - interval '10 minutes')));
end $$;

-- вход без PIN
create or replace function auth_register(p_phone text, p_name text, p_role text, p_lang text, p_password text default null, p_ref text default null, p_address text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d text := _norm(p_phone); rl text := case when p_role = 'venue_staff' then 'venue_staff' else 'client' end; u uuid := gen_random_uuid(); inv uuid;
begin
  if length(d) < 8 or length(d) > 15 then return jsonb_build_object('error','bad_phone'); end if;
  if length(trim(coalesce(p_name,''))) = 0 then return jsonb_build_object('error','name'); end if;
  if rl <> 'client' and (length(coalesce(p_password,'')) < 8 or octet_length(p_password) > 72) then return jsonb_build_object('error','weak_password'); end if;
  if exists (select 1 from profiles where digits = d) then return jsonb_build_object('error','exists'); end if;
  begin
    insert into profiles(id, phone, role, language, display_name, address, consent_at)
      values (u, '+' || d, rl, case when p_lang in ('hy','ru','en') then p_lang else 'hy' end, left(trim(p_name), 80), nullif(left(trim(coalesce(p_address,'')), 300), ''), now());
  exception when unique_violation then return jsonb_build_object('error','exists'); end;
  insert into auth_users(id, pass_hash) values (u, case when rl <> 'client' then crypt(p_password, gen_salt('bf', 8)) end);
  if rl = 'client' then
    select id into inv from profiles where qr_code = upper(trim(coalesce(p_ref,''))) and role = 'client';
    if inv is not null and inv <> u then insert into referrals(inviter_id, invitee_id) values (inv, u) on conflict (invitee_id) do nothing; end if;
  end if;
  return _sess(u);
end $$;
drop function auth_register(text,text,text,text,text,text,text,text);
create or replace function _link(p_user uuid, p_kind text, p_min int) returns text language plpgsql security definer set search_path to 'public' as $$
declare c text := encode(gen_random_bytes(12), 'hex');
begin
  delete from links where user_id = p_user and kind = p_kind;
  insert into links(code_hash, user_id, kind, expires_at) values (encode(digest(c,'sha256'),'hex'), p_user, p_kind, now() + make_interval(mins => p_min));
  return c;
end $$;
-- телефон семьи: ссылка действует 15 минут, по ней могут войти несколько телефонов
create or replace function link_make() returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'client') then raise exception 'clients only'; end if;
  return _link(auth.uid(), 'phone', 15);
end $$;
create or replace function owner_link(p_client uuid) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner();
  if not exists (select 1 from profiles where id = p_client and role = 'client') then raise exception 'client not found'; end if;
  insert into audit_log(actor, action, details) values (auth.uid(), 'owner_link', jsonb_build_object('user', p_client));
  return _link(p_client, 'phone', 60);
end $$;
create or replace function auth_link(p_code text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  select user_id into u from links where code_hash = encode(digest(coalesce(p_code,''),'sha256'),'hex') and kind = 'phone' and expires_at > now();
  if u is null then return jsonb_build_object('error','link_old'); end if;
  return _sess(u);
end $$;
create or replace function drop_phones() returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'client') then raise exception 'clients only'; end if;
  update auth_users set ver = ver + 1 where id = auth.uid(); delete from links where user_id = auth.uid(); delete from push_subs where user_id = auth.uid();
  return _sess(auth.uid());
end $$;
-- номер: исправить можно, пока он не подтверждён
create or replace function change_phone(p_phone text) returns text language plpgsql security definer set search_path to 'public' as $$
declare d text := _norm(p_phone); p profiles;
begin
  select * into p from profiles where id = auth.uid() and role = 'client' for update;
  if not found then raise exception 'clients only'; end if;
  if p.phone_ok then raise exception 'phone confirmed'; end if;
  if length(d) < 8 or length(d) > 15 then raise exception 'bad phone'; end if;
  if exists (select 1 from profiles where digits = d and id <> p.id) then raise exception 'phone taken'; end if;
  update profiles set phone = '+' || d where id = p.id;
  insert into audit_log(actor, action, details) values (p.id, 'phone_changed', jsonb_build_object('from', p.digits, 'to', d));
  return '+' || d;
end $$;
create or replace function tg_code() returns text language sql security definer set search_path to 'public' as $$ select 'c' || _link(auth.uid(), 'tg', 60) where auth.uid() is not null $$;
create or replace function owner_confirm_phone(p_client uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner(); update profiles set phone_ok = true where id = p_client and role = 'client';
  insert into audit_log(actor, action, details) values (auth.uid(), 'phone_ok', jsonb_build_object('user', p_client));
end $$;
-- бот: человек открыл ссылку из приложения
create or replace function svc_tg_start(p_code text, p_chat bigint) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  select user_id into u from links where code_hash = encode(digest(coalesce(p_code,''),'sha256'),'hex') and kind = 'tg' and expires_at > now();
  if u is null then return false; end if;
  insert into tg_start(chat, user_id) values (p_chat, u) on conflict (chat) do update set user_id = excluded.user_id, at = now();
  return true;
end $$;
-- бот: прислан контакт, номер от самого Telegram. Если в приложении записан другой номер, исправляем
create or replace function svc_tg_contact(p_phone text, p_chat bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d text := _norm(p_phone); p profiles; o profiles; old text;
begin
  select x.* into p from tg_start s join profiles x on x.id = s.user_id where s.chat = p_chat and s.at > now() - interval '1 hour' for update of x;
  select * into o from profiles where digits = d and d <> '';
  if p.id is null or p.id = o.id then
    if o.id is null then return jsonb_build_object('r','none'); end if;
    update profiles set tg_chat_id = p_chat, phone_ok = true where id = o.id; delete from tg_start where chat = p_chat;
    return jsonb_build_object('r','ok','phone',o.phone);
  end if;
  if o.id is not null then return jsonb_build_object('r','taken','phone',o.phone); end if;
  if p.phone_ok then return jsonb_build_object('r','other','phone',p.phone); end if;
  old := p.phone; update profiles set phone = '+' || d, tg_chat_id = p_chat, phone_ok = true where id = p.id; delete from tg_start where chat = p_chat;
  insert into audit_log(actor, action, details) values (p.id, 'phone_changed', jsonb_build_object('from', p.digits, 'to', d));
  return jsonb_build_object('r','fixed','phone','+' || d,'old',old);
end $$;
create or replace function me() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('profile', (select jsonb_build_object('id',id,'phone',phone,'role',role,'language',language,'last_choice',last_choice,'display_name',display_name,'qr_code',qr_code,'address',address,'tg',tg_chat_id is not null,'phone_ok',phone_ok) from profiles where id = auth.uid()),
   'venues', coalesce((select jsonb_agg(to_jsonb(v) - 'owner_id' || jsonb_build_object('myRole', s.role) order by v.name) from venue_staff s join venues v on v.id = s.venue_id where s.user_id = auth.uid()), '[]'::jsonb)) $$;

-- карта: важность места ставит владелец сети (0 слабо, 1 обычно, 2 заметно, 3 первым)
create or replace function set_map_level(p_venue uuid, p_level int) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform _must_owner(); if p_level is null or p_level not between 0 and 3 then raise exception 'bad value'; end if;
  update venues set map_level = p_level where id = p_venue; if not found then raise exception 'no venue'; end if;
end $$;
create or replace function venue_pins() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_array(id, name, category, round(lat::numeric,5), round(lng::numeric,5), map_level)), '[]') from venues where status = 'active' and not paused and lat is not null and lng is not null $$;
create or replace function owner_pins() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner(); return (select coalesce(jsonb_agg(jsonb_build_array(id, name, category, round(lat::numeric,5), round(lng::numeric,5), map_level, status, address)), '[]') from venues where lat is not null and lng is not null); end $$;
create or replace function _card(v venues) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id',v.id,'name',v.name,'category',v.category,'address',v.address,'offer',v.offer,'description',v.description,'photo_url',v.photo_url,'lat',v.lat,'lng',v.lng,'top',v.map_level = 3,'reviews',v.rating_n,'rating',case when v.rating_n > 0 then round(v.rating_sum::numeric / v.rating_n, 1) end,
    'q', (select case when q.disc is not null then jsonb_build_object('disc',q.disc,'pts',q.pts,'mix',q.mix) end from _quote(v.id, 10000) q)) $$;
-- без места: сначала важные. Рядом со мной: важные считаются ближе, но далёкие вперёд не лезут
create or replace function venue_list(p_q text default null, p_cat text default null, p_lat double precision default null, p_lng double precision default null, p_off int default 0) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with f as (select v from venues v where v.status = 'active' and not v.paused and (coalesce(p_cat,'') = '' or v.category = p_cat)
      and (coalesce(p_q,'') = '' or v.name ilike '%' || p_q || '%' or v.address ilike '%' || p_q || '%' or v.offer ilike '%' || p_q || '%')
    order by case when p_lat is null then null when v.lat is null then 1e9 else ((v.lat - p_lat)^2 + ((v.lng - p_lng) * cos(radians(p_lat)))^2) * (array[4, 1, 0.25, 0.06])[v.map_level + 1] end nulls last, v.map_level desc, v.name, v.id
    offset greatest(coalesce(p_off,0),0) limit 21)
  select coalesce(jsonb_agg(_card(v)), '[]') from f $$;
create or replace function client_home() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); a bigint; tot bigint; r jsonb;
begin
  a := available_points(u);
  select coalesce(sum(points),0) into tot from points_ledger where client_id = u and (expires_at is null or expires_at > now() or points < 0);
  with p as (select x.*, v.name vn from purchases x join venues v on v.id = x.venue_id where x.client_id = u order by x.created_at desc limit 60)
  select jsonb_build_object('bal', jsonb_build_object('total', tot, 'available', a, 'pending', greatest(tot - a, 0)),
    'asks', _asks(u), 'purchases', coalesce((select jsonb_agg(jsonb_build_object('id',id,'amount',amount,'points',points,'discount_amount',discount_amount,'to_pay',to_pay,'status',status,'created_at',created_at,'points_available_at',points_available_at,'paid_at',case when paid_at is not null then 1 end,'venues',jsonb_build_object('name',vn),'rev',exists(select 1 from reviews w where w.purchase_id = p.id)) order by created_at desc) from p), '[]'),
    'refunds', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'status',f.status,'purchases',jsonb_build_object('amount',x.amount,'points',x.points,'venues',jsonb_build_object('name',v.name)))) from purchases x join refunds f on f.purchase_id = x.id join venues v on v.id = x.venue_id where x.client_id = u and x.status = 'refund_requested' and f.status in ('waiting_client','under_review')), '[]'),
    'orders', coalesce((select jsonb_agg(o order by o.created_at desc) from (select g.id, g.status, g.code, g.points_spent, g.created_at, jsonb_build_object('title', t.title) gifts, case when v.id is not null then jsonb_build_object('name',v.name,'address',v.address) end venues from gift_orders g join gifts t on t.id = g.gift_id left join venues v on v.id = g.venue_id where g.client_id = u order by g.created_at desc limit 20) o), '[]'),
    'transfers', coalesce((select jsonb_agg(l order by l.created_at desc) from (select points, note, created_at from points_ledger where client_id = u and note in ('gift_in','gift_out') order by created_at desc limit 30) l), '[]'),
    'next', (select jsonb_build_object('title',g.title,'price_points',g.price_points) from gifts g left join venues v on v.id = g.venue_id where g.active and g.price_points > a and (g.venue_id is null or (v.status = 'active' and not v.paused)) order by g.price_points limit 1),
    'any_gift', exists(select 1 from gifts where active),
    'set', (select jsonb_object_agg(key, value) from settings where key in ('first_bonus_points','first_bonus_min_amount'))) into r;
  return r;
end $$;
CREATE OR REPLACE FUNCTION public.order_gift(p_gift uuid, p_delivery text)
 RETURNS gift_orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g gifts; avail bigint; o gift_orders; vn text;
begin
  perform 1 from profiles where id = auth.uid() and role = 'client' for update;
  if not found then raise exception 'not allowed'; end if;
  if not (select phone_ok from profiles where id = auth.uid()) then raise exception 'phone not confirmed'; end if;
  select * into g from gifts where id = p_gift and active and stock > 0 for update;
  if not found then raise exception 'gift unavailable'; end if;
  if g.venue_id is null then
    if p_delivery is null or length(trim(p_delivery)) < 5 then raise exception 'delivery address required'; end if;
  else
    select name into vn from venues where id = g.venue_id and status = 'active' and not paused;
    if vn is null then raise exception 'gift unavailable'; end if;
  end if;
  avail := available_points(auth.uid());
  if avail < g.price_points then raise exception 'not enough available points'; end if;
  update gifts set stock = stock - 1 where id = g.id;
  insert into points_ledger(client_id, kind, points) values (auth.uid(), 'spent', -g.price_points);
  if g.venue_id is null then
    insert into gift_orders(client_id, gift_id, points_spent, delivery) values (auth.uid(), g.id, g.price_points, trim(p_delivery)) returning * into o;
  else
    insert into gift_orders(client_id, gift_id, points_spent, status, venue_id, code) values (auth.uid(), g.id, g.price_points, 'ready', g.venue_id, 'G-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) returning * into o;
  end if;
  insert into gift_order_costs(order_id, cost) values (o.id, coalesce((select cost from gift_costs where gift_id = g.id), 0));
  return o;
end $function$;
create or replace function owner_clients(p_q text default null, p_off int default 0) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare rate numeric; d text := regexp_replace(coalesce(p_q,''), '\D', '', 'g');
begin
  perform _must_owner(); select value into rate from settings where key = 'points_per_dram';
  return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.display_name,'phone',c.phone,'ok',c.phone_ok,'n',k.n,'spent',k.s,'gifts_n',o.n,'gifts_points',o.s,'total',greatest(b.tot,0),'ready',greatest(least(available_points(c.id), b.tot),0),'drams',ceil(greatest(b.tot,0)/rate)) order by c.created_at desc, c.id), '[]') from (
      select id, display_name, phone, phone_ok, created_at from profiles where role = 'client' and (coalesce(p_q,'') = '' or display_name ilike '%' || p_q || '%' or (length(d) >= 4 and digits like '%' || d || '%')) order by created_at desc, id offset greatest(coalesce(p_off,0),0) limit 21) c
    cross join lateral (select coalesce(sum(points),0) tot from points_ledger where client_id = c.id and (expires_at is null or expires_at > now() or points < 0)) b
    cross join lateral (select count(*) n, coalesce(sum(amount),0) s from purchases where client_id = c.id and status <> 'refunded') k
    cross join lateral (select count(*) n, coalesce(sum(points_spent),0) s from gift_orders where client_id = c.id and status <> 'cancelled') o);
end $$;
create or replace function svc_cron(p_daily boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform process_refund_timeouts();
  if p_daily then
    perform auto_invoices();
    update purchase_requests set status = 'expired', decided_at = now() where (status = 'pending' and created_at < now() - interval '15 days') or (status = 'here' and created_at < now() - interval '1 day');
    delete from links where expires_at < now(); delete from tg_start where at < now() - interval '1 day';
    delete from notifications where created_at < now() - interval '90 days';
    delete from login_codes where sent_at < now() - interval '2 days'; delete from reset_codes where expires_at < now() - interval '2 days';
    delete from support_msgs where created_at < now() - interval '90 days';
    delete from audit_log where created_at < now() - interval '2 years';
  end if;
end $$;
create or replace function venue_home(p_venue uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare mg boolean := is_manager_of(p_venue);
begin
  if not is_staff_of(p_venue) then raise exception 'not staff of this venue'; end if;
  return jsonb_build_object('v', (select to_jsonb(v) - 'owner_id' from venues v where id = p_venue), 'vp', venue_purchases(p_venue),
    'claims', venue_queue(p_venue),
    'inv', case when mg then (select coalesce(jsonb_agg(i order by i.created_at desc), '[]') from (select * from invoices where venue_id = p_venue order by created_at desc limit 12) i) else '[]' end,
    'staff', case when mg then (select coalesce(jsonb_agg(jsonb_build_object('user_id',s.user_id,'role',s.role,'profiles',jsonb_build_object('display_name',p.display_name,'phone',p.phone))), '[]') from venue_staff s join profiles p on p.id = s.user_id where s.venue_id = p_venue) else '[]' end);
end $$;
delete from api_fns where name in ('claim_purchase','decide_claim','create_purchase','auth_pin','set_my_pin','owner_reset_pin');
insert into api_fns(name, lvl) values ('auth_link','anon'),('venue_checkin','user'),('offer_purchase','user'),('cancel_offer','user'),('answer_offer','user'),('my_asks','user'),('venue_queue','user'),('link_make','user'),('owner_link','user'),('drop_phones','user'),('change_phone','user'),('tg_code','user'),('owner_confirm_phone','user'),('set_map_level','user'),('owner_pins','user'),('svc_tg_start','svc'),('svc_tg_contact','svc');
revoke all on links, tg_start from public;
revoke execute on all functions in schema public from public;

-- ===== v109: свой пароль у клиента, заведение само поправляет место =====
create or replace function _pass_bad(p_pass text, p_name text, p_digits text) returns boolean language sql immutable set search_path to 'public' as $$
  select length(coalesce(p_pass,'')) < 6 or octet_length(p_pass) > 72 or lower(trim(p_pass)) = lower(trim(coalesce(p_name,''))) or p_pass ~ '^(.)\1+$' or lower(p_pass) in ('123456','1234567','12345678','123456789','654321','qwerty','password','111222','123123')
    or (length(regexp_replace(p_pass,'\D','','g')) >= 6 and p_pass ~ '^[\d\s+]+$' and position(right(regexp_replace(p_pass,'\D','','g'),8) in p_digits) > 0) $$;
create or replace function auth_register(p_phone text, p_name text, p_role text, p_lang text, p_password text default null, p_ref text default null, p_address text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d text := _norm(p_phone); rl text := case when p_role = 'venue_staff' then 'venue_staff' else 'client' end; u uuid := gen_random_uuid(); inv uuid;
begin
  if length(d) < 8 or length(d) > 15 then return jsonb_build_object('error','bad_phone'); end if;
  if length(trim(coalesce(p_name,''))) = 0 then return jsonb_build_object('error','name'); end if;
  if rl <> 'client' and (length(coalesce(p_password,'')) < 8 or octet_length(p_password) > 72) then return jsonb_build_object('error','weak_password'); end if;
  if exists (select 1 from profiles where digits = d) then return jsonb_build_object('error','exists'); end if;
  if rl = 'client' and _pass_bad(p_password, p_name, d) then return jsonb_build_object('error','weak_client'); end if;
  begin
    insert into profiles(id, phone, role, language, display_name, address, consent_at)
      values (u, '+' || d, rl, case when p_lang in ('hy','ru','en') then p_lang else 'hy' end, left(trim(p_name), 80), nullif(left(trim(coalesce(p_address,'')), 300), ''), now());
  exception when unique_violation then return jsonb_build_object('error','exists'); end;
  insert into auth_users(id, pass_hash) values (u, crypt(p_password, gen_salt('bf', 8)));
  if rl = 'client' then
    select id into inv from profiles where qr_code = upper(trim(coalesce(p_ref,''))) and role = 'client';
    if inv is not null and inv <> u then insert into referrals(inviter_id, invitee_id) values (inv, u) on conflict (invitee_id) do nothing; end if;
  end if;
  return _sess(u);
end $$;
create or replace function auth_password(p_phone text, p_password text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a auth_users;
begin
  select x.* into a from auth_users x join profiles p on p.id = x.id where p.digits = _norm(p_phone) for update of x;
  if not found or a.pass_hash is null then return jsonb_build_object('error','bad_login'); end if;
  if a.locked_until > now() then return jsonb_build_object('error','too_many'); end if;
  if a.pass_hash = crypt(coalesce(p_password,''), a.pass_hash) then
    if a.fails > 0 then update auth_users set fails = 0, locked_until = null where id = a.id; end if;
    return _sess(a.id);
  end if;
  update auth_users set fails = case when fails + 1 >= 8 then 0 else fails + 1 end, locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' end where id = a.id;
  return jsonb_build_object('error','bad_login');
end $$;
-- новый пароль клиента: телефоны семьи остаются в счёте
create or replace function set_my_password(p_password text) returns text language plpgsql security definer set search_path to 'public' as $$
declare p profiles;
begin
  select * into p from profiles where id = auth.uid() and role = 'client'; if not found then raise exception 'clients only'; end if;
  if _pass_bad(p_password, p.display_name, p.digits) then return 'weak_client'; end if;
  update auth_users set pass_hash = crypt(p_password, gen_salt('bf', 8)), fails = 0, locked_until = null where id = p.id; return 'ok';
end $$;
-- заведение само исправляет адрес и метку; владелец сети узнаёт
create or replace function set_venue_place(p_venue uuid, p_address text, p_lat double precision, p_lng double precision) returns void language plpgsql security definer set search_path to 'public' as $$
declare o venues; a text := nullif(left(trim(coalesce(p_address,'')), 200), '');
begin
  if not is_manager_of(p_venue) then raise exception 'not staff of this venue'; end if;
  select * into o from venues where id = p_venue for update;
  perform set_venue_location(p_venue, p_lat, p_lng);
  update venues set address = coalesce(a, address) where id = p_venue;
  if o.status = 'active' and (o.address is distinct from coalesce(a, o.address) or o.lat is distinct from p_lat or o.lng is distinct from p_lng) then
    perform notify_owners('venue_moved', jsonb_build_object('venue', o.name, 'address', coalesce(a, o.address, ''))); end if;
end $$;
insert into api_fns(name, lvl) values ('set_my_password','user'),('set_venue_place','user');
revoke execute on function _pass_bad(text,text,text), auth_register(text,text,text,text,text,text,text), auth_password(text,text), set_my_password(text), set_venue_place(uuid,text,double precision,double precision) from public;

-- ===== v110: подтверждение номера не обязательно (Telegram только для восстановления пароля) =====
do $do$ declare f text := pg_get_functiondef('order_gift'::regproc); a text := $a$  if not (select phone_ok from profiles where id = auth.uid()) then raise exception 'phone not confirmed'; end if;$a$;
begin if position(a in f) = 0 then raise exception 'order_gift'; end if; execute replace(f, a, ''); end $do$;
delete from api_fns where name = 'owner_confirm_phone';

-- ===== v111: клиенту нужны только номер и пароль, имя спрашиваем при доставке; пароль восстанавливается сам через Telegram =====
alter table tg_start alter column user_id drop not null;
alter table tg_start add column mode text;
create or replace function _who(p_name text, p_digits text) returns text language sql immutable as $$ select coalesce(nullif(trim(p_name),''), '№ …' || right(p_digits,4)) $$;
do $do$ declare f text; r record; n int;
begin
  for r in select * from (values
    ('auth_register', $a$if length(trim(coalesce(p_name,''))) = 0 then$a$, $a$if rl <> 'client' and length(trim(coalesce(p_name,''))) = 0 then$a$),
    ('auth_register', $a$left(trim(p_name), 80)$a$, $a$nullif(left(trim(coalesce(p_name,'')), 80), '')$a$),
    ('venue_checkin', $a$coalesce(c.display_name,'')$a$, $a$_who(c.display_name, c.digits)$a$),
    ('venue_queue', $a$'client',p.display_name$a$, $a$'client',_who(p.display_name, p.digits)$a$),
    ('lookup_client', $a$select p.id, p.display_name, p.last_choice$a$, $a$select p.id, _who(p.display_name, p.digits), p.last_choice$a$),
    ('gift_by_code', $a$select g.title, p.display_name, o.status$a$, $a$select g.title, _who(p.display_name, p.digits), o.status$a$),
    ('transfer_points', $a$coalesce(me.display_name, me.phone)$a$, $a$_who(me.display_name, me.digits)$a$),
    ('owner_purchases', $a$'client',c.display_name$a$, $a$'client',_who(c.display_name, c.digits)$a$),
    ('auth_code_make', $a$role = 'client'$a$, $a$role <> 'owner'$a$),
    ('auth_code_verify', $a$role = 'client'$a$, $a$role <> 'owner'$a$),
    ('auth_code_verify', $a$  return _sess(u);$a$, $a$  update auth_users set fails = 0, locked_until = null where id = u;
  return _sess(u);$a$)) x(fn, a, b)
  loop
    f := pg_get_functiondef(r.fn::regproc); n := (length(f) - length(replace(f, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception 'правка % не подошла: %', r.fn, n; end if;
    execute replace(f, r.a, r.b);
  end loop;
  -- имя нужно только для доставки
  f := pg_get_functiondef('order_gift'::regproc);
  if position($a$raise exception 'delivery address required'; end if;$a$ in f) = 0 or position('p_delivery text)' in f) = 0 then raise exception 'order_gift'; end if;
  f := replace(f, 'p_delivery text)', 'p_delivery text, p_name text DEFAULT NULL::text)');
  f := replace(f, $a$raise exception 'delivery address required'; end if;$a$, $a$raise exception 'delivery address required'; end if;
    if length(trim(coalesce(p_name,''))) > 0 then update profiles set display_name = left(trim(p_name), 80) where id = auth.uid(); end if;
    if not exists (select 1 from profiles where id = auth.uid() and length(trim(coalesce(display_name,''))) > 1) then raise exception 'name required'; end if;$a$);
  drop function order_gift(uuid, text); execute f;
end $do$;
create or replace function set_my_name(p_name text) returns void language plpgsql security definer set search_path to 'public' as $$
begin update profiles set display_name = nullif(left(trim(coalesce(p_name,'')), 80), '') where id = auth.uid() and role = 'client'; if not found then raise exception 'clients only'; end if; end $$;
-- бот: человек забыл пароль. Уже привязан → код сразу; нет → запомнить и попросить контакт
create or replace function svc_tg_forgot(p_chat bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare p profiles;
begin
  select * into p from profiles where tg_chat_id = p_chat and role <> 'owner' order by created_at desc limit 1;
  if found then return auth_code_make(p.phone) || jsonb_build_object('phone', p.phone); end if;
  insert into tg_start(chat, user_id, mode) values (p_chat, null, 'reset') on conflict (chat) do update set user_id = null, mode = 'reset', at = now();
  return jsonb_build_object('ask', true);
end $$;
do $do$ declare f text := pg_get_functiondef('svc_tg_contact'::regproc); a text;
begin
  a := $a$    update profiles set tg_chat_id = p_chat, phone_ok = true where id = o.id; delete from tg_start where chat = p_chat;
    return jsonb_build_object('r','ok','phone',o.phone);$a$;
  if position(a in f) = 0 then raise exception 'svc_tg_contact'; end if;
  execute replace(f, a, $b$    update profiles set tg_chat_id = null where tg_chat_id = p_chat and id <> o.id;
    update profiles set tg_chat_id = p_chat, phone_ok = true where id = o.id;
    if o.role <> 'owner' and exists (select 1 from tg_start where chat = p_chat and mode = 'reset' and at > now() - interval '1 hour') then
      delete from tg_start where chat = p_chat; return auth_code_make(o.phone) || jsonb_build_object('r','code','phone',o.phone); end if;
    delete from tg_start where chat = p_chat;
    return jsonb_build_object('r','ok','phone',o.phone);$b$);
end $do$;
create or replace function svc_tg_start(p_code text, p_chat bigint) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  select user_id into u from links where code_hash = encode(digest(coalesce(p_code,''),'sha256'),'hex') and kind = 'tg' and expires_at > now();
  if u is null then return false; end if;
  insert into tg_start(chat, user_id) values (p_chat, u) on conflict (chat) do update set user_id = excluded.user_id, mode = null, at = now();
  return true;
end $$;
insert into api_fns(name, lvl) values ('set_my_name','user'),('svc_tg_forgot','svc');
revoke execute on all functions in schema public from public;
-- ===== v112: контакты заведения для клиентов и рекламные места =====
-- Телефон, часы работы и сайт заведения видны клиентам в карточке; реклама на главной и в подарках
alter table venues add column if not exists phone text, add column if not exists hours text, add column if not exists link text;
update venues v set phone = nullif(trim(q.phone), '') from venue_private q where q.venue_id = v.id and v.phone is null;

create or replace function _clean_phone(p text) returns text language plpgsql immutable as $$
declare s text := nullif(trim(coalesce(p,'')), '');
begin
  if s is null then return null; end if;
  if s !~ '^[0-9+()\- ]{5,25}$' or length(regexp_replace(s, '[^0-9]', '', 'g')) < 6 then raise exception 'bad phone'; end if;
  return s;
end $$;
create or replace function _clean_link(p text) returns text language plpgsql immutable as $$
declare s text := nullif(trim(coalesce(p,'')), '');
begin
  if s is null then return null; end if;
  if s !~* '^https?://[^\s<>"'']{3,}$' or length(s) > 200 then raise exception 'bad link'; end if;
  return s;
end $$;

-- _card: к карточке добавлены телефон, часы и сайт
create or replace function _card(v venues) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id',v.id,'name',v.name,'category',v.category,'address',v.address,'offer',v.offer,'description',v.description,'photo_url',v.photo_url,'lat',v.lat,'lng',v.lng,'top',v.map_level = 3,'reviews',v.rating_n,'rating',case when v.rating_n > 0 then round(v.rating_sum::numeric / v.rating_n, 1) end,
    'phone',v.phone,'hours',v.hours,'link',v.link,
    'q', (select case when q.disc is not null then jsonb_build_object('disc',q.disc,'pts',q.pts,'mix',q.mix) end from _quote(v.id, 10000) q)) $$;

-- регистрация: те же поля плюс часы и сайт; телефон виден клиентам
drop function if exists register_venue(text, text, text, text, text, text, text, numeric, integer, text);
create or replace function register_venue(p_name text, p_category text, p_address text, p_phone text, p_contact text, p_description text, p_tax_id text, p_pct numeric default null, p_return_days integer default null, p_offer text default null, p_hours text default null, p_link text default null) returns venues language plpgsql security definer set search_path to 'public' as $$
declare v venues; ph text := _clean_phone(p_phone); lk text := _clean_link(p_link);
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_pct is not null and (p_pct < 0 or p_pct > 50) then raise exception 'bad percent'; end if;
  if p_return_days is not null and (p_return_days < 1 or p_return_days > 60) then raise exception 'bad days'; end if;
  insert into venues(name, category, address, description, owner_id, status, proposed_pct, proposed_return_days, offer, phone, hours, link)
  values (p_name, p_category, p_address, left(p_description, 600), auth.uid(), 'pending', p_pct, p_return_days, left(p_offer,200), ph, nullif(left(trim(coalesce(p_hours,'')), 120), ''), lk)
  returning * into v;
  insert into venue_private(venue_id, tax_id, phone, contact_name) values (v.id, p_tax_id, ph, p_contact);
  insert into venue_staff(venue_id, user_id, role) values (v.id, auth.uid(), 'manager');
  update profiles set role = 'venue_staff' where id = auth.uid() and role = 'client';
  insert into audit_log(actor, action, details) values (auth.uid(), 'venue_registered', jsonb_build_object('venue', v.id));
  return v;
end $$;

-- заведение само меняет телефон, часы и сайт
create or replace function set_venue_contacts(p_venue uuid, p_phone text, p_hours text, p_link text) returns void language plpgsql security definer set search_path to 'public' as $$
declare ph text := _clean_phone(p_phone); lk text := _clean_link(p_link);
begin
  if not is_manager_of(p_venue) and not is_owner() then raise exception 'not allowed'; end if;
  update venues set phone = ph, hours = nullif(left(trim(coalesce(p_hours,'')), 120), ''), link = lk where id = p_venue;
  if not found then raise exception 'no venue'; end if;
  update venue_private set phone = coalesce(ph, phone) where venue_id = p_venue;
end $$;

-- реклама: место на главной экране клиента ('home') и в подарках ('gift'); показывает и выключает владелец сети
create table if not exists ads(
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references venues(id) on delete cascade,
  place text not null check (place in ('home','gift')),
  body text,
  active boolean not null default true,
  sort integer not null default 0,
  ends_at timestamptz,
  clicks bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ads_place on ads(place) where active;

create or replace function _ads_for(p_place text) returns jsonb language sql volatile set search_path to 'public' as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select a.id, a.venue_id, a.body, v.name, v.category, v.photo_url, v.offer, v.address
    from ads a join venues v on v.id = a.venue_id
    where a.place = p_place and a.active and (a.ends_at is null or a.ends_at > now()) and v.status = 'active' and not v.paused
    order by a.sort desc, random() limit 3) x $$;
create or replace function ads_list() returns jsonb language sql volatile security definer set search_path to 'public' as $$
  select jsonb_build_object('home', _ads_for('home'), 'gift', _ads_for('gift')) $$;
create or replace function ad_click(p_id uuid) returns void language sql security definer set search_path to 'public' as $$
  update ads set clicks = clicks + 1 where id = p_id and active $$;

create or replace function owner_ads() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner();
  return (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (select a.id, a.venue_id, v.name, a.place, a.body, a.active, a.sort, a.ends_at, a.clicks, a.created_at from ads a join venues v on v.id = a.venue_id order by a.created_at desc limit 100) x);
end $$;
create or replace function owner_ad_save(p_venue uuid, p_place text, p_body text, p_days integer default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid;
begin perform _must_owner();
  if p_place not in ('home','gift') then raise exception 'bad place'; end if;
  if p_days is not null and (p_days < 1 or p_days > 365) then raise exception 'bad days'; end if;
  if not exists (select 1 from venues where id = p_venue and status = 'active') then raise exception 'no venue'; end if;
  insert into ads(venue_id, place, body, ends_at) values (p_venue, p_place, nullif(left(trim(coalesce(p_body,'')), 120), ''), case when p_days is not null then now() + make_interval(days => p_days) end) returning id into i;
  return i;
end $$;
create or replace function owner_ad_set(p_id uuid, p_active boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform _must_owner(); update ads set active = coalesce(p_active, false) where id = p_id; if not found then raise exception 'no ad'; end if; end $$;
create or replace function owner_ad_delete(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform _must_owner(); delete from ads where id = p_id; end $$;

insert into api_fns(name, lvl) values ('ads_list','user'),('ad_click','user'),('set_venue_contacts','user'),('owner_ads','user'),('owner_ad_save','user'),('owner_ad_set','user'),('owner_ad_delete','user') on conflict (name) do nothing;
revoke execute on function _clean_phone(text), _clean_link(text), _ads_for(text), ads_list(), ad_click(uuid), set_venue_contacts(uuid,text,text,text), owner_ads(), owner_ad_save(uuid,text,text,integer), owner_ad_set(uuid,boolean), owner_ad_delete(uuid), register_venue(text,text,text,text,text,text,text,numeric,integer,text,text,text) from public;
-- ===== v113: расписание рекламы: даты, часы показа (по Еревану), лимит в день на клиента, приоритет =====
alter table ads add column if not exists starts_at timestamptz, add column if not exists hour_from smallint, add column if not exists hour_to smallint, add column if not exists max_per_day smallint;

create or replace function _ads_for(p_place text) returns jsonb language sql volatile set search_path to 'public' as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select a.id, a.venue_id, a.body, v.name, v.category, v.photo_url, v.offer, v.address, a.max_per_day
    from ads a join venues v on v.id = a.venue_id,
      lateral (select extract(hour from now() at time zone 'Asia/Yerevan')::int h) t
    where a.place = p_place and a.active and (a.starts_at is null or a.starts_at <= now()) and (a.ends_at is null or a.ends_at > now())
      and (a.hour_from is null or a.hour_to is null or a.hour_from = a.hour_to or (a.hour_from < a.hour_to and t.h >= a.hour_from and t.h < a.hour_to) or (a.hour_from > a.hour_to and (t.h >= a.hour_from or t.h < a.hour_to)))
      and v.status = 'active' and not v.paused
    order by a.sort desc, random() limit 3) x $$;

create or replace function owner_ads() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin perform _must_owner();
  return (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (select a.id, a.venue_id, v.name, a.place, a.body, a.active, a.sort, a.starts_at, a.ends_at, a.hour_from, a.hour_to, a.max_per_day, a.clicks, a.created_at from ads a join venues v on v.id = a.venue_id order by a.created_at desc limit 100) x);
end $$;

create or replace function _ad_check(p_place text, p_body text, p_start date, p_end date, p_hf integer, p_ht integer, p_max integer, p_sort integer) returns void language plpgsql immutable as $$
begin
  if p_place not in ('home','gift') then raise exception 'bad place'; end if;
  if (p_hf is null) <> (p_ht is null) then raise exception 'bad hours'; end if;
  if p_hf is not null and (p_hf not between 0 and 23 or p_ht not between 0 and 24) then raise exception 'bad hours'; end if;
  if p_max is not null and p_max not between 1 and 50 then raise exception 'bad limit'; end if;
  if p_sort is not null and p_sort not between 0 and 9 then raise exception 'bad priority'; end if;
  if p_start is not null and p_end is not null and p_end < p_start then raise exception 'bad dates'; end if;
end $$;

drop function if exists owner_ad_save(uuid, text, text, integer);
create or replace function owner_ad_save(p_venue uuid, p_place text, p_body text, p_start date default null, p_end date default null, p_hour_from integer default null, p_hour_to integer default null, p_max_day integer default null, p_sort integer default 0) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid;
begin perform _must_owner(); perform _ad_check(p_place, p_body, p_start, p_end, p_hour_from, p_hour_to, p_max_day, p_sort);
  if not exists (select 1 from venues where id = p_venue and status = 'active') then raise exception 'no venue'; end if;
  insert into ads(venue_id, place, body, starts_at, ends_at, hour_from, hour_to, max_per_day, sort)
  values (p_venue, p_place, nullif(left(trim(coalesce(p_body,'')), 120), ''), (p_start::timestamp at time zone 'Asia/Yerevan'), ((p_end + 1)::timestamp at time zone 'Asia/Yerevan'), p_hour_from, p_hour_to, p_max_day, coalesce(p_sort, 0)) returning id into i;
  return i;
end $$;

create or replace function owner_ad_update(p_id uuid, p_place text, p_body text, p_start date default null, p_end date default null, p_hour_from integer default null, p_hour_to integer default null, p_max_day integer default null, p_sort integer default 0) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform _must_owner(); perform _ad_check(p_place, p_body, p_start, p_end, p_hour_from, p_hour_to, p_max_day, p_sort);
  update ads set place = p_place, body = nullif(left(trim(coalesce(p_body,'')), 120), ''), starts_at = (p_start::timestamp at time zone 'Asia/Yerevan'), ends_at = ((p_end + 1)::timestamp at time zone 'Asia/Yerevan'), hour_from = p_hour_from, hour_to = p_hour_to, max_per_day = p_max_day, sort = coalesce(p_sort, 0) where id = p_id;
  if not found then raise exception 'no ad'; end if;
end $$;

insert into api_fns(name, lvl) values ('owner_ad_update','user') on conflict (name) do nothing;
revoke execute on function _ad_check(text,text,date,date,integer,integer,integer,integer), owner_ad_save(uuid,text,text,date,date,integer,integer,integer,integer), owner_ad_update(uuid,text,text,date,date,integer,integer,integer,integer) from public;
-- ===== v114: награда за приглашение при регистрации друга по промокоду (личный код клиента) =====
-- маленькая сумма, потолок на одного приглашающего, баллы доступны после выдержки (защита от фиктивных регистраций)
insert into settings(key, value) values ('referral_signup_points', 50), ('referral_signup_max', 10), ('referral_signup_hold_days', 7) on conflict (key) do nothing;

create or replace function trg_referral_signup() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pts numeric; mx numeric; hold numeric; valid numeric; cnt bigint;
begin
  select value::numeric into pts from settings where key = 'referral_signup_points';
  select value::numeric into mx from settings where key = 'referral_signup_max';
  select value::numeric into hold from settings where key = 'referral_signup_hold_days';
  select value::numeric into valid from settings where key = 'points_valid_days';
  if coalesce(pts, 0) <= 0 then return new; end if;
  select count(*) into cnt from points_ledger where client_id = new.inviter_id and note = 'referral_signup';
  if cnt >= coalesce(mx, 10) then return new; end if;
  insert into points_ledger(client_id, purchase_id, kind, points, available_at, expires_at, note)
    values (new.inviter_id, null, 'bonus', pts::bigint, now() + make_interval(days => coalesce(hold, 7)::int), now() + make_interval(days => (coalesce(valid, 365) + coalesce(hold, 7))::int), 'referral_signup');
  perform notify(new.inviter_id, 'referral_signup', jsonb_build_object('points', pts::bigint));
  return new;
end $$;
drop trigger if exists referral_signup on referrals;
create trigger referral_signup after insert on referrals for each row execute function trg_referral_signup();

create or replace function set_referral_signup(p_points bigint, p_max integer, p_hold_days integer) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform _must_owner();
  if p_points < 0 or p_points > 1000 or p_max < 0 or p_max > 100 or p_hold_days < 0 or p_hold_days > 60 then raise exception 'bad values'; end if;
  update settings set value = p_points where key = 'referral_signup_points';
  update settings set value = p_max where key = 'referral_signup_max';
  update settings set value = p_hold_days where key = 'referral_signup_hold_days';
end $$;
insert into api_fns(name, lvl) values ('set_referral_signup','user') on conflict (name) do nothing;
revoke execute on function trg_referral_signup(), set_referral_signup(bigint,integer,integer) from public;
