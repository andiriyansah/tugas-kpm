# Offline UI libraries

These libraries are stored locally so the application does not need a CDN:

- `fontawesome/`: Font Awesome Free 6.7.2 CSS and webfonts (SIL OFL 1.1; see `fontawesome/LICENSE.txt`).
- `chart.umd.min.js`: Chart.js 4.4.7 UMD build (MIT; see `CHARTJS-LICENSE.md`).
- `jspdf.umd.min.js`: jsPDF 4.2.1 UMD build (MIT; see `JSPDF-LICENSE`).
- `jspdf-autotable.min.js`: jsPDF-AutoTable 5.0.9 UMD build (MIT; see `JSPDF-AUTOTABLE-LICENSE.txt`).
- `../css/tailwind-output.css`: statically generated Tailwind CSS 3.4.17 utilities, intentionally kept small (MIT; see `TAILWIND-LICENSE`).

Only the icon font styles and local CSS utilities are loaded on each page. Chart.js is loaded on dashboard and data summary pages only. jsPDF and jsPDF-AutoTable are loaded locally on the export page to generate PDF reports without a browser print dialog or network connection.
