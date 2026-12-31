-- ============================================================================
-- PERINGATAN: skrip ini MENGHAPUS SEMUA DATA di tabel sinkronisasi TUGAS KPM
-- dan seluruh riwayat audit_log di project Supabase ini.
--
-- Hanya jalankan bila database memang berisi data uji coba (mis. setelah
-- pengujian dengan data "KADER UJI HYBRID" / "TEST-LIVE-...") dan belum ada
-- data kader sungguhan yang ingin dipertahankan.
--
-- Setelah dijalankan, aplikasi di HP akan mengosongkan data lokalnya pada
-- sinkronisasi berikutnya karena semua baris dibaca sebagai tombstone.
-- ============================================================================

truncate table
  public.keluarga,
  public.anak,
  public.remaja,
  public.catin,
  public.ibu,
  public.pemantauan,
  public.status_sasaran,
  public.audit_log
restart identity;

-- Skema, fungsi RPC, trigger, view, dan hak akses tidak diubah.
notify pgrst, 'reload schema';
