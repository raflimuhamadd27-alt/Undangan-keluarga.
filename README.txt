UNDANGAN SILATURAHMI KELUARGA BESAR ALMARHUM BAPAK PARDJI

File penting:
- index.html: halaman undangan dan formulir RSVP.
- config.js: URL Google Apps Script Web App.
- script.js: tombol pilihan kehadiran dan pengiriman konfirmasi.
- halaman-utama.css: gaya tampilan dan tombol responsif.
- apps-script.gs: backend Google Apps Script untuk menulis data ke Sheets.
- admin.html, admin.css, admin.js: panel admin daftar hadir online.
- PANDUAN_GOOGLE_SHEETS.txt: petunjuk update Apps Script dan Netlify.

Perbaikan pada versi ini:
- Tombol Insyaallah hadir dan Belum bisa ikut memakai event delegation.
- Tombol dapat dioperasikan dengan sentuhan HP, mouse, Enter, dan Space.
- Ketika Tidak hadir dipilih, kolom jumlah disembunyikan dan count dikirim sebagai 0.
- Apps Script menyimpan status tepat 'Tidak hadir' dan jumlah 0.
- Pengiriman memakai POST form tersembunyi dan acknowledgement postMessage untuk menghindari
  kendala CORS saat fetch ke Google Apps Script.
- Admin membaca data dengan JSONP dari Apps Script.
- Apps Script mencegah ID RSVP yang sama disimpan dua kali.

Sebelum Netlify dipublikasikan:
1. Perbarui Apps Script menggunakan apps-script.gs dan deploy New version.
2. Pertahankan URL /exec pada config.js.
3. Upload isi folder ini ke deploy Netlify.
4. Tes RSVP dengan melihat hasilnya langsung di Google Sheets tab RSVP.
