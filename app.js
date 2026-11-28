// حيّنا — بلاغات الحي
// تلات ملفات: index.html للهيكل، styles.css للشكل، وده للمنطق.

const STORE = 'hayyena.reports.v1';
const LIKES = 'hayyena.liked.v1';
const MAX_W = 900;          // أقصى عرض للصورة بعد التصغير
const MAX_BYTES = 400 * 1024; // أقصى حجم نقبله للصورة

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

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    reports = Array.isArray(saved) && saved.length ? saved : SEED.slice();
  } catch (e) {
    reports = SEED.slice();
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(reports));
    return true;
  } catch (e) {
    return false;
  }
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
  return '<article class="card ' + r.type + '">'
    + (r.photo ? '<img class="photo" src="' + r.photo + '" alt="صورة البلاغ" />' : '')
    + '<div class="body">'
    + '<div class="tags"><span class="tag">' + TYPES[r.type] + '</span>'
    + '<span class="status ' + r.status + '">' + STATUS[r.status] + '</span></div>'
    + '<p class="desc">' + r.desc + '</p>'
    + '<p class="meta">' + r.hood + ' · ' + r.place + ' · ' + ago(r.ts) + '</p>'
    + '<div class="acts">'
    + '<button class="like' + (mine ? ' on' : '') + '" data-like="' + r.id + '" type="button">أنا كمان · ' + r.likes + '</button>'
    + '<a class="share" href="' + shareLink(r) + '" target="_blank" rel="noopener">شارك</a>'
    + '<button class="next" data-next="' + r.id + '" type="button">' + (r.status === 'done' ? 'رجّع' : STATUS[NEXT_STATUS[r.status]]) + '</button>'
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
  save();
  render();
}

function nextStatus(id) {
  const r = reports.find(function (x) { return x.id === id; });
  if (!r) return;
  r.status = NEXT_STATUS[r.status];
  save();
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
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    reader.readAsDataURL(file);
  });
}

let photo = null;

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

function submit(event) {
  event.preventDefault();
  const f = event.target;
  const msg = document.getElementById('formMsg');
  const geo = document.getElementById('geoMsg');

  const report = {
    id: 'r' + Date.now(),
    type: f.type.value,
    desc: f.desc.value.trim(),
    hood: f.hood.value,
    place: f.place.value.trim(),
    photo: photo,
    lat: geo.dataset.lat || null,
    lon: geo.dataset.lon || null,
    ts: Date.now(),
    status: 'new',
    likes: 1,
  };

  if (!report.desc || !report.hood || !report.place) {
    msg.textContent = 'كمّل النوع والوصف والحي والمكان.';
    return;
  }

  reports.unshift(report);
  if (!save()) {
    msg.textContent = 'مساحة التخزين اتملت. امسح بلاغ قديم أو صورة، وجرب تاني.';
    return;
  }

  photo = null;
  f.reset();
  document.getElementById('photoPrev').hidden = true;
  document.getElementById('photoMsg').textContent = '';
  document.getElementById('form').close();
  msg.textContent = '';
  render();
}

function boot() {
  load();
  render();
  document.getElementById('openForm').addEventListener('click', function () {
    document.getElementById('form').showModal();
  });
  document.getElementById('closeForm').addEventListener('click', function () {
    document.getElementById('form').close();
  });
  document.getElementById('geoBtn').addEventListener('click', locate);
  document.getElementById('fPhoto').addEventListener('change', onPhoto);
  document.getElementById('reportForm').addEventListener('submit', submit);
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
