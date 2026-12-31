-- ============================================================================
-- TUGAS KPM - Skema database cloud opsional Supabase
-- Konsolidasi data kader KPM untuk admin desa (bukan pengganti aplikasi eHDW).
-- Satu project Supabase = satu kampung/desa.
--
-- Cara pakai:
--   1. Buat project baru di https://supabase.com/dashboard
--   2. Buka menu "SQL Editor" -> "New query"
--   3. Tempel seluruh isi berkas ini lalu klik "Run"
--   4. Salin "Project URL" dan "anon public key" dari Settings -> API
--   5. Masukkan keduanya di aplikasi:
--      Pengaturan Umum -> Koneksi Cloud (Opsional) -> Supabase
--
-- Aman dijalankan ulang (idempotent). Tidak ada data yang dihapus.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tabel data mentah (payload jsonb per record)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
  tabs text[] := array['keluarga','anak','remaja','catin','ibu','pemantauan','status_sasaran'];
begin
  foreach t in array tabs loop
    execute format($f$
      create table if not exists public.%I (
        key text primary key,
        payload jsonb not null default '{}'::jsonb,
        kode_desa text,
        updated_at timestamptz not null default now(),
        server_updated_at timestamptz not null default now(),
        deleted boolean not null default false,
        updated_by_id text,
        updated_by_name text,
        created_by_id text,
        created_by_name text,
        created_at timestamptz
      )
    $f$, t);
    execute format('create index if not exists %I on public.%I (server_updated_at)', t || '_server_updated_idx', t);
    execute format('create index if not exists %I on public.%I (updated_at)', t || '_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    -- Tabel mentah hanya boleh diakses lewat fungsi RPC di bawah (security definer).
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Kolom server_updated_at diisi otomatis oleh server setiap kali baris berubah.
-- Kolom ini dipakai sebagai kursor penarikan data (pull) yang bertahap.
create or replace function public.sync_touch_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.server_updated_at := clock_timestamp();
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['keluarga','anak','remaja','catin','ibu','pemantauan','status_sasaran'] loop
    execute format('drop trigger if exists trg_%I_touch on public.%I', t, t);
    execute format('create trigger trg_%I_touch before insert or update on public.%I for each row execute function public.sync_touch_row()', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Riwayat perubahan (siapa mengubah apa, kapan) - hanya bertambah
-- ----------------------------------------------------------------------------
create table if not exists public.audit_log (
  id bigserial primary key,
  store text not null,
  row_key text not null,
  action text not null check (action in ('insert','update','delete')),
  kader_id text,
  kader_name text,
  record_updated_at timestamptz,
  received_at timestamptz not null default now(),
  payload jsonb
);
create index if not exists audit_log_store_key_idx on public.audit_log (store, row_key, received_at desc);
alter table public.audit_log enable row level security;
revoke all on table public.audit_log from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Fungsi RPC untuk aplikasi
--    Aplikasi hanya memanggil tiga fungsi di bawah ini (lewat /rest/v1/rpc/...).
--    Tabel mentah tidak bisa diakses langsung karena RLS aktif tanpa policy.
-- ----------------------------------------------------------------------------

-- 3a. Cek koneksi
create or replace function public.sync_ping()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object('ok', true, 'server_time', now(), 'app', 'tugas-kpm');
$$;

-- 3b. Kirim perubahan lokal (push). Setiap baris diterima hanya bila
--     updated_at-nya lebih baru dari data server (last-write-wins).
--     Baris yang lebih lama ditolak dan versi server dikembalikan ke HP.
create or replace function public.sync_push(
  p_kader_id text,
  p_kader_name text,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  v_store text;
  v_key text;
  v_deleted boolean;
  v_updated timestamptz;
  v_payload jsonb;
  v_action text;
  v_existing jsonb;
  v_server_row jsonb;
  v_results jsonb := '[]'::jsonb;
  allowed text[] := array['keluarga','anak','remaja','catin','ibu','pemantauan','status_sasaran'];
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows harus berupa array JSON';
  end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    v_store := r->>'store';
    if v_store is null or not (v_store = any(allowed)) then
      raise exception 'store tidak dikenal: %', coalesce(v_store, '(kosong)');
    end if;
    v_key := r->>'key';
    if v_key is null or length(btrim(v_key)) = 0 then
      raise exception 'key wajib diisi untuk store %', v_store;
    end if;
    v_deleted := coalesce((r->>'deleted')::boolean, false);
    v_updated := coalesce(nullif(r->>'updated_at', '')::timestamptz, now());
    v_payload := case when jsonb_typeof(r->'payload') = 'object' then r->'payload' else '{}'::jsonb end;

    -- Ambil baris yang sudah ada (dikunci) sebagai jsonb. Variabel jsonb skalar
    -- dipakai agar aman: bila SELECT tidak menemukan baris, nilainya NULL.
    -- Jangan memakai FOUND setelah EXECUTE dinamis dengan INTO: nilainya bisa
    -- tertinggal dari perintah sebelumnya (mis. INSERT baris pertama), sehingga
    -- baris kedua dan seterusnya dalam satu panggilan salah dianggap sudah ada.
    v_existing := null;
    execute format($f$
      select jsonb_build_object(
        'store', %L, 'key', key, 'payload', payload, 'deleted', deleted,
        'updated_at', updated_at, 'updated_by_id', updated_by_id, 'updated_by_name', updated_by_name,
        'created_by_id', created_by_id, 'created_by_name', created_by_name, 'created_at', created_at
      ) from public.%I where key = $1 for update
    $f$, v_store, v_store)
      into v_existing using v_key;

    if v_existing is null then
      execute format('insert into public.%I (key, payload, updated_at, deleted, updated_by_id, updated_by_name, created_by_id, created_by_name, created_at, kode_desa) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', v_store)
        using v_key, v_payload, v_updated, v_deleted, p_kader_id, p_kader_name,
              coalesce(nullif(r->>'created_by_id', ''), p_kader_id),
              coalesce(nullif(r->>'created_by_name', ''), p_kader_name),
              coalesce(nullif(r->>'created_at', '')::timestamptz, v_updated),
              nullif(r->>'kode_desa', '');
      v_action := case when v_deleted then 'delete' else 'insert' end;
    elsif v_updated > (v_existing->>'updated_at')::timestamptz then
      execute format($f$
        update public.%I set
          payload = case when $4 and $2 = '{}'::jsonb then payload else $2 end,
          updated_at = $3,
          deleted = $4,
          updated_by_id = $5,
          updated_by_name = $6,
          created_by_id = coalesce(created_by_id, nullif($7, '')),
          created_by_name = coalesce(created_by_name, nullif($8, ''))
        where key = $1
      $f$, v_store)
        using v_key, v_payload, v_updated, v_deleted, p_kader_id, p_kader_name,
              r->>'created_by_id', r->>'created_by_name';
      v_action := case when v_deleted then 'delete' else 'update' end;
    else
      v_action := 'skipped';
      v_server_row := v_existing;
    end if;

    if v_action = 'skipped' then
      v_results := v_results || jsonb_build_array(jsonb_build_object('store', v_store, 'key', v_key, 'action', 'skipped', 'row', v_server_row));
    else
      insert into public.audit_log (store, row_key, action, kader_id, kader_name, record_updated_at, payload)
        values (v_store, v_key, v_action, p_kader_id, p_kader_name, v_updated,
                case when v_deleted then null else v_payload end);
      v_results := v_results || jsonb_build_array(jsonb_build_object('store', v_store, 'key', v_key, 'action', v_action));
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'server_time', now(), 'results', v_results);
exception
  when others then
    raise;
end $$;

-- 3c. Tarik perubahan dari server (pull) sejak waktu tertentu.
--     Panggil dengan p_since = null untuk mengambil semuanya (sinkron pertama).
create or replace function public.sync_pull(p_since timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t text;
  v_rows jsonb := '[]'::jsonb;
  v_chunk jsonb;
  v_since timestamptz := coalesce(p_since, 'epoch'::timestamptz);
  v_cursor timestamptz;
begin
  -- Kursor diberi jeda aman 30 detik. Transaksi push yang belum commit saat
  -- pull berjalan bisa memiliki server_updated_at lebih lama dari waktu pull;
  -- tanpa jeda ini baris tersebut dapat terlewat. Baris yang terulang akan
  -- diabaikan aplikasi karena updated_at-nya sama/tidak lebih baru.
  v_cursor := greatest(clock_timestamp() - interval '30 seconds', coalesce(p_since, 'epoch'::timestamptz));
  foreach t in array array['keluarga','anak','remaja','catin','ibu','pemantauan','status_sasaran'] loop
    execute format($f$
      select coalesce(jsonb_agg(jsonb_build_object(
        'store', %L, 'key', key, 'payload', payload, 'deleted', deleted,
        'updated_at', updated_at, 'updated_by_id', updated_by_id, 'updated_by_name', updated_by_name,
        'created_by_id', created_by_id, 'created_by_name', created_by_name, 'created_at', created_at
      ) order by server_updated_at), '[]'::jsonb)
      from public.%I where server_updated_at > $1
    $f$, t, t)
      into v_chunk using v_since;
    v_rows := v_rows || v_chunk;
  end loop;

  return jsonb_build_object('ok', true, 'server_time', v_cursor, 'rows', v_rows);
end $$;

-- Izinkan peran anon (dengan anon key) memanggil fungsi RPC di atas.
grant execute on function public.sync_ping() to anon, authenticated;
grant execute on function public.sync_push(text, text, jsonb) to anon, authenticated;
grant execute on function public.sync_pull(timestamptz) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. View tabel (kolom biasa) untuk dibaca manusia / aplikasi dashboard pantau
-- ----------------------------------------------------------------------------
create or replace view public.v_keluarga as
select key as nik_kk, payload->>'nama_kk' as nama_kk, payload->>'no_hp' as no_hp,
       payload->>'dusun' as dusun, payload->>'rt' as rt, payload->>'alamat' as alamat,
       payload->>'nama_kpm' as nama_kpm, payload->>'posyandu' as posyandu,
       created_by_name, updated_by_name, updated_at, deleted
from public.keluarga;

create or replace view public.v_anak as
select key as nik, payload->>'no_kk' as no_kk, payload->>'nama' as nama,
       payload->>'tgl_lahir' as tgl_lahir, payload->>'jenis_kelamin' as jenis_kelamin,
       payload->>'nama_ayah' as nama_ayah, payload->>'nama_ibu' as nama_ibu,
       payload->>'dusun' as dusun, payload->>'rt' as rt, payload->>'alamat' as alamat,
       payload->>'paud' as paud, payload->>'posyandu' as posyandu,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name, updated_at, deleted
from public.anak;

create or replace view public.v_remaja as
select key as nik, payload->>'no_kk' as no_kk, payload->>'nama' as nama,
       payload->>'tgl_lahir' as tgl_lahir, payload->>'dusun' as dusun, payload->>'rt' as rt,
       payload->>'alamat' as alamat, payload->>'posyandu' as posyandu,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name, updated_at, deleted
from public.remaja;

create or replace view public.v_catin as
select key as nik, payload->>'no_kk' as no_kk, payload->>'nama' as nama,
       payload->>'tgl_lahir' as tgl_lahir, payload->>'pernikahan_ke' as pernikahan_ke,
       payload->>'tgl_pernikahan' as tgl_pernikahan, payload->>'dusun' as dusun,
       payload->>'rt' as rt, payload->>'alamat' as alamat, payload->>'posyandu' as posyandu,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name, updated_at, deleted
from public.catin;

create or replace view public.v_ibu as
select key as nik, payload->>'no_kk' as no_kk, payload->>'nama' as nama,
       payload->>'tgl_lahir' as tgl_lahir, payload->>'kehamilan_ke' as kehamilan_ke,
       payload->>'tph' as tph, payload->>'tpl' as tpl, payload->>'dusun' as dusun,
       payload->>'rt' as rt, payload->>'alamat' as alamat, payload->>'posyandu' as posyandu,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name, updated_at, deleted
from public.ibu;

create or replace view public.v_pemantauan as
select key, payload->>'kategori' as kategori, payload->>'nik_sasaran' as nik_sasaran,
       payload->>'indikator_id' as indikator_id, payload->>'jawaban' as jawaban,
       payload->>'periode' as periode, payload->>'bulan_pemantauan' as bulan_pemantauan,
       payload->>'tgl_pemantauan' as tgl_pemantauan, payload->>'nama_kpm' as nama_kpm,
       created_by_name, updated_by_name, updated_at, deleted
from public.pemantauan;

create or replace view public.v_status_sasaran as
select key, payload->>'kategori' as kategori, payload->>'nik_sasaran' as nik_sasaran,
       payload->>'bulan_pemantauan' as bulan_pemantauan,
       case when jsonb_typeof(payload->'kondisi') = 'array'
            then (select string_agg(x, ', ') from jsonb_array_elements_text(payload->'kondisi') x)
            else payload->>'kondisi' end as kondisi,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name, updated_at, deleted
from public.status_sasaran;

-- Daftar ringkas semua sasaran (untuk pencarian / rekap cepat di dashboard).
create or replace view public.v_sasaran as
select kategori, nik, nama, no_kk, dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from (
  select 'Keluarga Sasaran'::text as kategori, nik_kk as nik, nama_kk as nama, nik_kk as no_kk,
         dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from public.v_keluarga where deleted = false
  union all
  select 'Anak 0-59 Bulan', nik, nama, no_kk, dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from public.v_anak where deleted = false
  union all
  select 'Remaja Putri', nik, nama, no_kk, dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from public.v_remaja where deleted = false
  union all
  select 'Calon Pengantin', nik, nama, no_kk, dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from public.v_catin where deleted = false
  union all
  select 'Ibu Hamil & Nifas', nik, nama, no_kk, dusun, rt, nama_kpm, updated_by_name, updated_at, deleted from public.v_ibu where deleted = false
) s;

-- View juga bisa dibaca oleh anon (hanya-baca) untuk keperluan dashboard nanti.
grant select on public.v_keluarga, public.v_anak, public.v_remaja, public.v_catin,
  public.v_ibu, public.v_pemantauan, public.v_status_sasaran, public.v_sasaran to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. View untuk Dashboard Pantau Admin (aplikasi desktop, baca-saja)
--    Berisi kolom yang dibutuhkan dashboard tanpa membuka tabel mentah.
-- ----------------------------------------------------------------------------
create or replace view public.v_sasaran_pantau as
select 'Keluarga Sasaran'::text as kategori, key as nik, payload->>'nama_kk' as nama,
       key as no_kk, payload->>'dusun' as dusun, payload->>'rt' as rt,
       payload->>'posyandu' as posyandu, null::text as paud,
       payload->>'nama_kpm' as nama_kpm, created_by_name, updated_by_name,
       created_at, updated_at, deleted
from public.keluarga where deleted = false
union all
select 'Anak 0-59 Bulan', key, payload->>'nama', payload->>'no_kk',
       payload->>'dusun', payload->>'rt', payload->>'posyandu', payload->>'paud',
       payload->>'nama_kpm', created_by_name, updated_by_name,
       created_at, updated_at, deleted
from public.anak where deleted = false
union all
select 'Remaja Putri', key, payload->>'nama', payload->>'no_kk',
       payload->>'dusun', payload->>'rt', payload->>'posyandu', null::text,
       payload->>'nama_kpm', created_by_name, updated_by_name,
       created_at, updated_at, deleted
from public.remaja where deleted = false
union all
select 'Calon Pengantin', key, payload->>'nama', payload->>'no_kk',
       payload->>'dusun', payload->>'rt', payload->>'posyandu', null::text,
       payload->>'nama_kpm', created_by_name, updated_by_name,
       created_at, updated_at, deleted
from public.catin where deleted = false
union all
select 'Ibu Hamil & Nifas', key, payload->>'nama', payload->>'no_kk',
       payload->>'dusun', payload->>'rt', payload->>'posyandu', null::text,
       payload->>'nama_kpm', created_by_name, updated_by_name,
       created_at, updated_at, deleted
from public.ibu where deleted = false;

-- Riwayat perubahan untuk audit log dashboard (tanpa payload mentah).
create or replace view public.v_audit_log as
select id, store, row_key, action, kader_id, kader_name, record_updated_at, received_at
from public.audit_log;

grant select on public.v_sasaran_pantau, public.v_audit_log to anon, authenticated;

-- Minta PostgREST (API Supabase) memuat ulang daftar fungsi dan view.
notify pgrst, 'reload schema';
