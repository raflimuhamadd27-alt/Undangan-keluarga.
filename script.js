// UNDANGAN KELUARGA PARDJI - RSVP ONLINE
// Pilihan status berupa tombol sungguhan dan dikirim ke Google Sheets melalui POST form.

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (window.location.hash) {
  history.replaceState(null, '', window.location.pathname + window.location.search);
  window.scrollTo(0, 0);
}

const RSVP_KEY = 'pardji_family_rsvp_v1';
const EVENT_DATE = new Date('2026-12-26T00:00:00');

function updateCountdown() {
  const now = new Date();
  const diff = EVENT_DATE - now;
  if (diff <= 0) {
    ['days', 'hours', 'minutes', 'seconds'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '00';
    });
    const note = document.getElementById('countdown-note');
    if (note) note.textContent = 'Hari kebersamaan telah tiba. Sampai berjumpa!';
    return;
  }
  const values = {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000)
  };
  Object.entries(values).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value).padStart(2, '0');
  });
}
updateCountdown();
setInterval(updateCountdown, 1000);

const form = document.getElementById('rsvp-form');
const countInput = document.getElementById('guest-count');
const countWrap = document.getElementById('guest-count-wrap');
const feedback = document.getElementById('form-feedback');
const attendanceInput = document.getElementById('attendance-value');
const attendanceButtons = [...form.querySelectorAll('button[data-attendance]')];
const submitButton = form.querySelector('button[type="submit"]');

function selectedAttendance() {
  return attendanceInput.value || '';
}

function setFeedback(message, type) {
  feedback.className = 'form-feedback' + (type ? ' ' + type : '');
  feedback.textContent = message || '';
}

function setAttendance(value) {
  attendanceInput.value = value;
  attendanceButtons.forEach(button => {
    const active = button.dataset.attendance === value;
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    button.classList.toggle('selected', active);
  });

  const hadir = value === 'Hadir';
  const tidakHadir = value === 'Tidak hadir';
  countWrap.hidden = tidakHadir;
  // Input jumlah dinonaktifkan saat Tidak hadir agar validasi browser (min=1) tidak memblokir pengiriman.
  countInput.disabled = tidakHadir;
  countInput.required = hadir || !value;
  if (tidakHadir) countInput.value = '0';
  else if (Number(countInput.value) < 1) countInput.value = '1';
  setFeedback('', '');
}

// Delegasi event pada form membuat tombol tetap merespons meskipun teks/span yang disentuh.
form.addEventListener('click', event => {
  const choice = event.target.closest('button[data-attendance]');
  if (choice && form.contains(choice)) {
    event.preventDefault();
    setAttendance(choice.dataset.attendance);
    return;
  }

  if (event.target.closest('#minus')) {
    event.preventDefault();
    countInput.value = Math.max(1, (Number(countInput.value) || 1) - 1);
  }
  if (event.target.closest('#plus')) {
    event.preventDefault();
    countInput.value = Math.min(30, (Number(countInput.value) || 1) + 1);
  }
});

form.addEventListener('keydown', event => {
  if (event.target.matches('button[data-attendance]') && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    setAttendance(event.target.dataset.attendance);
  }
});

setAttendance('');

function saveLocal(entry) {
  const rows = JSON.parse(localStorage.getItem(RSVP_KEY) || '[]');
  rows.push(entry);
  localStorage.setItem(RSVP_KEY, JSON.stringify(rows));
}

function buildHiddenFrame() {
  let frame = document.getElementById('pardji-rsvp-frame');
  if (!frame) {
    frame = document.createElement('iframe');
    frame.name = 'pardji-rsvp-frame';
    frame.id = 'pardji-rsvp-frame';
    frame.title = 'Pengiriman konfirmasi';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-10000px;top:-10000px;border:0;';
    document.body.appendChild(frame);
  }
  return frame;
}

function sendToGoogleSheets(entry) {
  return new Promise((resolve, reject) => {
    const endpoint = String(window.SHEET_URL || '').trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(endpoint)) {
      reject(new Error('Alamat Google Sheets belum diatur dengan benar.'));
      return;
    }

    const frame = buildHiddenFrame();
    const payloadForm = document.createElement('form');
    payloadForm.method = 'POST';
    payloadForm.action = endpoint;
    payloadForm.target = frame.name;
    payloadForm.acceptCharset = 'UTF-8';
    payloadForm.style.display = 'none';

    const payload = document.createElement('input');
    payload.type = 'hidden';
    payload.name = 'payload';
    payload.value = JSON.stringify(entry);
    payloadForm.appendChild(payload);
    document.body.appendChild(payloadForm);

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      payloadForm.remove();
      window.clearTimeout(timer);
    };
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(result);
    };
    const onMessage = event => {
      const trustedGoogleOrigin = event.origin === 'null' ||
        event.origin === 'https://script.google.com' ||
        event.origin.endsWith('.googleusercontent.com');
      if (event.source !== frame.contentWindow && !trustedGoogleOrigin) return;
      const data = event.data;
      if (!data || data.type !== 'pardji-rsvp-result' || data.id !== entry.id) return;
      if (data.ok === true) finish(null, data);
      else finish(new Error(data.error || 'Google Sheets menolak konfirmasi.'));
    };
    window.addEventListener('message', onMessage);
    const timer = window.setTimeout(() => {
      finish(new Error('Konfirmasi belum menerima balasan dari Google Sheets. Periksa koneksi dan deployment Apps Script, lalu cek sheet RSVP sebelum mencoba lagi.'));
    }, 30000);

    try {
      payloadForm.submit();
    } catch (error) {
      finish(error);
    }
  });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitButton.disabled) return;

  const attendance = selectedAttendance();
  const name = document.getElementById('guest-name').value.trim();
  const family = document.getElementById('family-origin').value.trim();

  if (!name || !attendance) {
    setFeedback('Mohon isi nama dan pilih status kehadiran.', 'error');
    return;
  }

  const count = attendance === 'Hadir'
    ? Math.max(1, Math.min(30, Math.floor(Number(countInput.value) || 1)))
    : 0;

  const entry = {
    id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2),
    name,
    family,
    attendance: attendance,
    count: count,
    createdAt: new Date().toISOString()
  };

  const originalLabel = submitButton.textContent;
  submitButton.disabled = true;
  attendanceButtons.forEach(button => { button.disabled = true; });
  submitButton.textContent = 'Mengirim...';
  setFeedback('Mengirim konfirmasi ke daftar hadir keluarga...', 'pending');

  try {
    if (window.SHEET_URL) {
      await sendToGoogleSheets(entry);
      setFeedback(
        attendance === 'Tidak hadir'
          ? 'Konfirmasi “Belum bisa ikut” berhasil dikirim dan tercatat sebagai Tidak hadir.'
          : 'Terima kasih, konfirmasi kehadiran Anda berhasil dikirim.',
        'success'
      );
    } else {
      saveLocal(entry);
      setFeedback('Konfirmasi tersimpan di browser ini saja (mode percobaan, belum online).', 'success');
    }

    form.reset();
    setAttendance('');
    countInput.value = '1';
  } catch (error) {
    setFeedback('Konfirmasi belum dapat dipastikan tersimpan. ' + error.message + ' Jangan kirim ulang dulu sebelum memeriksa Google Sheets agar tidak terjadi data ganda.', 'error');
  } finally {
    submitButton.disabled = false;
    attendanceButtons.forEach(button => { button.disabled = false; });
    submitButton.textContent = originalLabel;
  }
});
