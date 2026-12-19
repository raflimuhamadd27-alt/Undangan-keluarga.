const TOKEN_KEY = 'pardji_admin_token';
const $ = id => document.getElementById(id);
let rows = [];
const ONLINE = Boolean(String(window.SHEET_URL || '').trim());

function setAlert(html, ok) {
  const el = $('mode-alert');
  el.innerHTML = html;
  el.classList.toggle('ok', Boolean(ok));
}

function render() {
  const coming = rows.filter(row => row.attendance === 'Hadir');
  $('total-rsvp').textContent = rows.length;
  $('total-coming').textContent = coming.length;
  $('total-people').textContent = coming.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  $('total-no').textContent = rows.filter(row => row.attendance === 'Tidak hadir').length;

  const query = $('search').value.toLowerCase();
  const filter = $('filter').value;
  const shown = rows.filter(row =>
    (filter === 'Semua' || row.attendance === filter) &&
    (`${row.name} ${row.family || ''}`).toLowerCase().includes(query)
  );
  const body = $('rsvp-table');
  body.innerHTML = '';
  if (!shown.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">Belum ada data yang cocok.</td></tr>';
    return;
  }

  shown.slice().reverse().forEach(row => {
    const tr = document.createElement('tr');
    const date = new Date(row.createdAt);
    const cells = [
      row.name,
      row.family || '—',
      String(row.count ?? 0),
      row.attendance,
      Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })
    ];
    cells.forEach((value, index) => {
      const td = document.createElement('td');
      if (index === 3) {
        const badge = document.createElement('span');
        badge.className = 'badge' + (value === 'Tidak hadir' ? ' no' : '');
        badge.textContent = value;
        td.appendChild(badge);
      } else {
        td.textContent = value;
      }
      tr.appendChild(td);
    });
    tr.appendChild(document.createElement('td'));
    body.appendChild(tr);
  });
}

function load() {
  if (!ONLINE) {
    setAlert('<b>URL Google Sheets belum diatur.</b><br>Periksa config.js.');
    return;
  }
  $('refresh').hidden = false;
  let token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) token = prompt('Masukkan password admin:');
  if (!token) {
    setAlert('<b>Password diperlukan.</b><br>Muat ulang halaman untuk mencoba lagi.');
    return;
  }

  setAlert('Mengambil daftar hadir dari Google Sheets...');
  const callback = 'pardjiAdminCallback' + Date.now();
  const script = document.createElement('script');
  let finished = false;
  const cleanup = () => {
    try { delete window[callback]; } catch (_) { window[callback] = undefined; }
    script.remove();
  };

  window[callback] = result => {
    if (finished) return;
    finished = true;
    cleanup();
    if (!result || result.ok !== true) {
      sessionStorage.removeItem(TOKEN_KEY);
      rows = [];
      render();
      setAlert('<b>Gagal membuka data.</b><br>' + ((result && result.error) || 'Respons server tidak valid.'));
      return;
    }
    sessionStorage.setItem(TOKEN_KEY, token);
    rows = (result.rows || []).map(item => ({
      id: String(item.id),
      name: String(item.name || ''),
      family: String(item.family || ''),
      attendance: String(item.attendance || ''),
      count: Number(item.count) || 0,
      createdAt: item.createdAt
    }));
    render();
    setAlert('<b>Terhubung ke Google Sheets.</b><br>Data hadir dan tidak hadir berasal dari spreadsheet keluarga.', true);
  };

  script.onerror = () => {
    if (finished) return;
    finished = true;
    cleanup();
    setAlert('<b>Tidak dapat terhubung.</b><br>Periksa URL Web App, izin akses Anyone, dan deployment terbaru Apps Script.');
  };
  script.src = window.SHEET_URL + '?token=' + encodeURIComponent(token) +
    '&callback=' + encodeURIComponent(callback) + '&_ts=' + Date.now();
  document.body.appendChild(script);
}

$('search').addEventListener('input', render);
$('filter').addEventListener('change', render);
$('refresh').addEventListener('click', load);
$('export-csv').addEventListener('click', () => {
  const header = ['Nama', 'Asal keluarga', 'Jumlah orang', 'Status', 'Waktu konfirmasi'];
  const escapeCsv = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const csv = [header, ...rows.map(row => [row.name, row.family, row.count, row.attendance, row.createdAt])]
    .map(line => line.map(escapeCsv).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'daftar-hadir-keluarga-pardji.csv';
  link.click();
  URL.revokeObjectURL(url);
});

load();
