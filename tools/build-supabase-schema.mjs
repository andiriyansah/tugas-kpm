// Menyalin isi supabase/schema.sql menjadi aset aplikasi (supabase-schema.js)
// agar tombol "Lihat SQL Supabase" di Pengaturan Umum selalu berisi skema terbaru.
// Jalankan: node tools/build-supabase-schema.mjs
import { readFileSync, writeFileSync } from "node:fs";
const sql = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8").replace(/^\uFEFF/, "");
const out = "// Dihasilkan otomatis dari supabase/schema.sql oleh tools/build-supabase-schema.mjs.\n" +
  "// Jangan disunting manual; ubah supabase/schema.sql lalu jalankan ulang skrip tersebut.\n" +
  "window.EHDWSupabaseSchema = " + JSON.stringify(sql) + ";\n";
writeFileSync(new URL("../app/src/main/assets/js/supabase-schema.js", import.meta.url), out);
console.log("supabase-schema.js ditulis:", sql.length, "karakter");
