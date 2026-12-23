pdf.js bundles jsPDF 2.5.2 and svg2pdf.js 2.2.4 (both MIT licence), built with esbuild 0.24.0:
esbuild entry.js --bundle --format=esm --minify --external:html2canvas --external:dompurify --external:canvg
