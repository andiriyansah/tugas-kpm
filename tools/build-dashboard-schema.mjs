// Menyalin isi supabase/schema.sql ke aset Dashboard Pantau Admin
// (dashboard-admin/src/dashboard-schema.js) agar tombol "Lihat SQL Dashboard"
// selalu berisi skema terbaru. Jalankan: node tools/build-dashboard-schema.mjs
import { readFileSync, writeFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8").replace(/^\uFEFF/, "");
const out = "// Dihasilkan otomatis dari supabase/schema.sql oleh tools/build-dashboard-schema.mjs.\n" +
  "// Jangan disunting manual; ubah supabase/schema.sql lalu jalankan ulang skrip tersebut.\n" +
  "window.EHDWDashboardSchema = " + JSON.stringify(sql) + ";\n";
writeFileSync(new URL("../dashboard-admin/src/dashboard-schema.js", import.meta.url), out);
console.log("dashboard-schema.js ditulis:", sql.length, "karakter");
