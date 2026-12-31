/**
 * Tailwind hanya menghasilkan utility. Token warna, radius, shadow, dan font
 * dideklarasikan sekali di css/style.css (:root) lalu dibaca di sini lewat
 * var(--...). Jangan menulis nilai hex di file ini.
 *
 * darkMode dimatikan karena mode gelap ditangani prefers-color-scheme di CSS,
 * sehingga hanya ada satu mekanisme tema.
 */
module.exports = {
  content: ["./*.html", "./**/*.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        brand: "var(--green)",
        "brand-soft": "var(--green-soft)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        "line-strong": "var(--line-strong)",
        paper: "var(--paper)",
        canvas: "var(--bg)",
        sunken: "var(--surface-sunken)",
        info: "var(--blue)",
        danger: "var(--red)",
        warning: "var(--status-warn-fg)"
      },
      borderRadius: {
        "field-sm": "var(--radius-field-sm)",
        field: "var(--radius-field)",
        control: "var(--radius-control)",
        "card-sm": "var(--radius-card-sm)",
        card: "var(--radius-card)",
        sheet: "var(--radius-sheet)",
        pill: "var(--radius-pill)"
      },
      boxShadow: {
        card: "var(--shadow-card)",
        raised: "var(--shadow-raised)",
        float: "var(--shadow-float)"
      },
      fontFamily: {
        sans: "var(--font-sans)"
      },
      minHeight: {
        tap: "var(--tap-min)"
      },
      maxWidth: {
        shell: "var(--shell-width)"
      }
    }
  },
  // Hanya utility yang benar-benar dipakai markup, supaya output tidak membengkak.
  safelist: ["min-h-screen", "antialiased"],
  // Token ini tertangkap dari potongan JavaScript (nama variabel, opsi grafik)
  // atau sudah didefinisikan sendiri di css/style.css, jadi tidak perlu digenerate.
  blocklist: ["text-danger", "hidden", "block", "grid", "border", "fixed", "visible", "blur", "filter"],
  plugins: []
};
