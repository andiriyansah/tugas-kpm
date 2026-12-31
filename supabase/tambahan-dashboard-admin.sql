-- ============================================================================
-- TUGAS KPM - Tambahan untuk Dashboard Pantau Admin (jalankan di SQL Editor)
-- Cukup bagian ini bila schema.sql versi lama sudah pernah dijalankan.
-- Aman dijalankan ulang; tidak menghapus data.
-- ============================================================================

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
