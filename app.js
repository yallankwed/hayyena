// حيّنا — بلاغات الحي
// تلات ملفات: index.html للهيكل، styles.css للشكل، وده للمنطق.

const STORE = 'hayyena.reports.v1';
const LIKES = 'hayyena.liked.v1';
const MAX_W = 720;          // أقصى عرض للصورة بعد التصغير
const MAX_BYTES = 180 * 1024; // أقصى حجم نقبله للصورة

const TYPES = {
  hole: 'حفرة', lamp: 'لمبة', garbage: 'زبالة',
  water: 'مية', walk: 'رصيف', other: 'تاني',
};

const STATUS = { new: 'جديد', sent: 'اتبلغ', done: 'اتحل' };
const NEXT_STATUS = { new: 'sent', sent: 'done', done: 'new' };

const now = Date.now();
const SEED = [
  { id: 's1', type: 'hole', desc: 'حفرة كبيرة قدام مدخل العمارة، بتوقف العجل', hood: 'المعادي', place: 'شارع العشرين، قدام مسجد الرحمة', photo: null, lat: null, lon: null, ts: now - 20 * 60000, status: 'new', likes: 12 },
  { id: 's2', type: 'lamp', desc: 'عمود النور مطفّي من أسبوعين، الشارع ضلمة بعد المغرب', hood: 'مدينة نصر', place: 'عباس العقاد، جنب صيدلية العزبي', photo: null, lat: null, lon: null, ts: now - 2 * 3600000, status: 'sent', likes: 8 },
  { id: 's3', type: 'garbage', desc: 'زبالة متراكمة في الناصية، والريحة وحشة', hood: 'الدقي', place: 'شارع التحرير، ناصية شارع المساحة', photo: null, lat: null, lon: null, ts: now - 5 * 3600000, status: 'new', likes: 21 },
  { id: 's4', type: 'water', desc: 'ماسورة مية مكسورة في الرصيف، المية بتجري على الأسفلت', hood: 'شبرا', place: 'شارع شبرا الرئيسي، قدام محطة المترو', photo: null, lat: null, lon: null, ts: now - 26 * 3600000, status: 'done', likes: 15 },
  { id: 's5', type: 'walk', desc: 'الرصيف مكسور، وكبار السن بيعثروا فيه', hood: 'حلوان', place: 'شارع منصور، قدام المستشفى', photo: null, lat: null, lon: null, ts: now - 50 * 3600000, status: 'new', likes: 4 },
];

let reports = [];
let live = false; // true لما البلاغات جاية من قاعدة البيانات

const SUPA_URL = 'https://csuspnpjdwyymwwjtjcr.supabase.co';
const SUPA_KEY = 'sb_publishable_CFD8ycA9Kb3MSLN141raTQ_ZSggDnyv';

function api(path, opts) {
  opts = opts || {};
  return fetch(SUPA_URL + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers: {
      apikey: SUPA_KEY,
      Authorization: 'Bearer ' + SUPA_KEY,
      'Content-Type': 'application/json',
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).then(function (res) {
    if (!res.ok) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        throw new Error(j.message || 'http ' + res.status);
      });
    }
    return res.json();
  });
}

function fromRow(r) {
  return {
    id: r.id, type: r.type, desc: r.descr, hood: r.hood, place: r.place,
    photo: r.photo, lat: r.lat, lon: r.lon, status: r.status, likes: r.likes,
    ts: new Date(r.created_at).getTime(),
  };
}

async function load() {
  try {
    const rows = await api('hayyena_reports?select=*&order=created_at.desc&limit=100');
    reports = rows.map(fromRow);
    live = true;
  } catch (e) {
    live = false;
    reports = SEED.slice();
  }
  setNote();
}

function setNote() {
  const el = document.getElementById('liveNote');
  if (!el) return;
  el.textContent = live
    ? 'البلاغات حقيقية وبتظهر لكل الناس. ده موقع تجريبي، ومش بيوصل للمحافظة لوحدها.'
    : 'مقدرناش نوصل لقاعدة البيانات دلوقتي، فاللي ظاهر بيانات للعرض بس.';
}

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function deviceId() {
  try {
    let d = localStorage.getItem('hayyena.device.v1');
    if (!d || !/^[A-Za-z0-9-]{16,64}$/.test(d)) {
      d = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
      localStorage.setItem('hayyena.device.v1', d);
    }
    return d;
  } catch (e) { return null; }
}

function liked() {
  try { return JSON.parse(localStorage.getItem(LIKES) || '[]'); } catch (e) { return []; }
}

function markLiked(id) {
  const list = liked();
  list.push(id);
  try { localStorage.setItem(LIKES, JSON.stringify(list)); } catch (e) {}
}

function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'دلوقتي';
  if (m < 60) return 'من ' + m + ' دقيقة';
  const h = Math.round(m / 60);
  if (h < 24) return 'من ' + h + ' ساعة';
  const d = Math.round(h / 24);
  return d === 1 ? 'من يوم' : 'من ' + d + ' أيام';
}

function shareLink(r) {
  const text = 'بلاغ في ' + r.hood + ': ' + TYPES[r.type] + ' — ' + r.desc + ' (' + r.place + ')';
  return 'https://wa.me/?text=' + encodeURIComponent(text);
}

function card(r) {
  const mine = liked().indexOf(r.id) !== -1;
  return '<article class="card ' + esc(r.type) + '">'
    + (r.photo ? '<img class="photo" src="' + esc(r.photo) + '" alt="صورة البلاغ" />' : '')
    + '<div class="body">'
    + '<div class="tags"><span class="tag">' + esc(TYPES[r.type] || TYPES.other) + '</span>'
    + '<span class="status ' + esc(r.status) + '">' + esc(STATUS[r.status] || '') + '</span></div>'
    + '<p class="desc">' + esc(r.desc) + '</p>'
    + '<p class="meta">' + esc(r.hood) + ' · ' + esc(r.place) + ' · ' + ago(r.ts) + '</p>'
    + '<div class="acts">'
    + '<button class="like' + (mine ? ' on' : '') + '" data-like="' + esc(r.id) + '" type="button">أنا كمان · ' + r.likes + '</button>'
    + '<a class="share" href="' + shareLink(r) + '" target="_blank" rel="noopener">شارك</a>'
    + (live ? '' : '<button class="next" data-next="' + esc(r.id) + '" type="button">' + (r.status === 'done' ? 'رجّع' : STATUS[NEXT_STATUS[r.status]]) + '</button>')
    + '</div></div></article>';
}

function render() {
  const type = document.getElementById('fType').value;
  const status = document.getElementById('fStatus').value;
  const sort = document.getElementById('fSort').value;

  let list = reports.filter(function (r) {
    return (!type || r.type === type) && (!status || r.status === status);
  });

  list.sort(function (a, b) {
    return sort === 'top' ? b.likes - a.likes : b.ts - a.ts;
  });

  document.getElementById('list').innerHTML = list.map(card).join('');
  document.getElementById('empty').hidden = list.length > 0;

  const done = reports.filter(function (r) { return r.status === 'done'; }).length;
  document.getElementById('stTotal').textContent = reports.length;
  document.getElementById('stDone').textContent = done;
  document.getElementById('stOpen').textContent = reports.length - done;
  document.getElementById('count').textContent = list.length + ' بلاغ ظاهر من ' + reports.length;
}

function like(id) {
  const r = reports.find(function (x) { return x.id === id; });
  if (!r || liked().indexOf(id) !== -1) return;
  r.likes += 1;
  markLiked(id);
  render();
  if (live) {
    api('rpc/like_hayyena_report', { method: 'POST', body: { p_id: id, p_device: deviceId() } })
      .then(function (n) { if (typeof n === 'number') { r.likes = n; render(); } })
      .catch(function () {});
  }
}

function nextStatus(id) {
  const r = reports.find(function (x) { return x.id === id; });
  if (!r) return;
  if (live) return;
  r.status = NEXT_STATUS[r.status];
  render();
}

function shrink(file) {
  return new Promise(function (resolve) {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = function () { img.src = reader.result; };
    img.onload = function () {
      const scale = Math.min(1, MAX_W / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    reader.readAsDataURL(file);
  });
}

let photo = null;
let firstInput = 0; // وقت أول كتابة في الفورم، بيساعد نفرّق بين إنسان وبوت

async function onPhoto(event) {
  const file = event.target.files[0];
  const msg = document.getElementById('photoMsg');
  const prev = document.getElementById('photoPrev');
  photo = null;
  prev.hidden = true;
  msg.textContent = '';
  if (!file) return;

  photo = await shrink(file);
  if (photo.length > MAX_BYTES) {
    photo = null;
    msg.textContent = 'الصورة كبيرة، جرّب صورة تانية أقرب للمشكلة.';
    return;
  }
  prev.src = photo;
  prev.hidden = false;
  msg.textContent = 'الصورة جاهزة، ' + Math.round(photo.length / 1024) + ' كيلو.';
}

function locate() {
  const msg = document.getElementById('geoMsg');
  if (!navigator.geolocation) { msg.textContent = 'المتصفح مش بيدعم تحديد الموقع، اكتب المكان بإيدك.'; return; }
  msg.textContent = 'بندور على موقعك…';
  navigator.geolocation.getCurrentPosition(function (pos) {
    const lat = pos.coords.latitude.toFixed(5);
    const lon = pos.coords.longitude.toFixed(5);
    msg.dataset.lat = lat;
    msg.dataset.lon = lon;
    msg.textContent = 'تم تحديد الموقع (' + lat + ', ' + lon + '). كمّل الحي والمكان.';
  }, function () {
    msg.textContent = 'مفيش إذن للوصول للموقع، اكتب الحي والمكان بإيدك.';
  });
}

const ERRORS = {
  rate_limited: 'بعتّ بلاغات كتير في وقت قصير. استنى شوية وجرّب تاني.',
  duplicate: 'البلاغ ده اتبعت قبل كده.',
  no_links: 'ممنوع حط لينكات في البلاغ.',
  too_fast: 'استنى ثواني واكتب البلاغ بتفاصيله، وبعدين ابعته.',
  blocked: 'مقدرناش نبعت البلاغ.',
  busy: 'الموقع مزدحم دلوقتي. جرّب بعد شوية.',
};

async function submit(event) {
  event.preventDefault();
  const f = event.target;
  const msg = document.getElementById('formMsg');
  const geo = document.getElementById('geoMsg');
  const btn = f.querySelector('button[type=submit]');

  const desc = f.desc.value.trim();
  const hood = f.hood.value;
  const place = f.place.value.trim();
  if (!desc || !hood || !place) {
    msg.textContent = 'كمّل النوع والوصف والحي والمكان.';
    return;
  }
  if (desc.length < 3 || desc.length > 500 || place.length < 2 || place.length > 120) {
    msg.textContent = 'الوصف لحد 500 حرف والمكان لحد 120 حرف.';
    return;
  }

  btn.disabled = true;
  msg.textContent = 'بنبعت البلاغ…';
  try {
    const row = await api('rpc/submit_hayyena_report', {
      method: 'POST',
      body: {
        p_type: f.type.value, p_desc: desc, p_hood: hood, p_place: place,
        p_photo: photo, p_lat: geo.dataset.lat ? Number(geo.dataset.lat) : null,
        p_lon: geo.dataset.lon ? Number(geo.dataset.lon) : null,
        p_hp: f.website.value, p_device: deviceId(), p_ms: firstInput ? Date.now() - firstInput : 0,
      },
    });
    live = true;
    const created = fromRow(Array.isArray(row) ? row[0] : row);
    reports.unshift(created);
    markLiked(created.id);
  } catch (e) {
    btn.disabled = false;
    msg.textContent = ERRORS[String(e.message)] || 'مقدرناش نبعت البلاغ دلوقتي. جرّب تاني بعد شوية.';
    return;
  }
  btn.disabled = false;

  photo = null;
  firstInput = 0;
  f.reset();
  delete geo.dataset.lat; delete geo.dataset.lon;
  document.getElementById('photoPrev').hidden = true;
  document.getElementById('photoMsg').textContent = '';
  document.getElementById('form').close();
  msg.textContent = '';
  render();
}

async function boot() {
  await load();
  render();
  setInterval(function () { if (!document.hidden) load().then(render); }, 60000);
  document.getElementById('openForm').addEventListener('click', function () {
    document.getElementById('form').showModal();
  });
  document.getElementById('closeForm').addEventListener('click', function () {
    document.getElementById('form').close();
  });
  document.getElementById('geoBtn').addEventListener('click', locate);
  document.getElementById('fPhoto').addEventListener('change', onPhoto);
  document.getElementById('reportForm').addEventListener('submit', submit);
  document.getElementById('reportForm').addEventListener('input', function () { if (!firstInput) firstInput = Date.now(); });
  ['fType', 'fStatus', 'fSort'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', render);
  });
  document.getElementById('list').addEventListener('click', function (event) {
    const likeId = event.target.dataset.like;
    const nextId = event.target.dataset.next;
    if (likeId) like(likeId);
    if (nextId) nextStatus(nextId);
  });
}

boot();
