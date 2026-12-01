const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const MAXD = 50, CXMAX = 8, LIM = 4;
const TY = ['キャラ', 'イベント', 'クライマックス'];
const DOT = { 黄: '#f2c230', 緑: '#3fae5a', 赤: '#e5484d', 青: '#3b82f6' };

let CARDS = [], BY = {}, cur = null, zid = null;
let decks = JSON.parse(localStorage.getItem('ws_decks') || '[]');
const save = () => localStorage.setItem('ws_decks', JSON.stringify(decks));

/* ---------- 共通 ---------- */
// 同じ番号のカード(レアリティ違い)は合計4枚まで
const key = c => c.number.replace(/^(.*\d)[A-Za-z]+$/, '$1');
const isCX = c => c.typeLabel === 'クライマックス';
const total = d => Object.values(d.cards).reduce((a, b) => a + b, 0);
const cnt = (d, t) => Object.entries(d.cards).reduce((a, [id, n]) => a + (BY[id] && BY[id].typeLabel === t ? n : 0), 0);
const sortC = (a, b) => a.number.localeCompare(b.number, 'ja', { numeric: true });
// デッキ内の並び: d.order(手動の並び)を優先。未登録のカードは番号順で末尾へ。表示は種類ごとにまとめる
function sortedIds(d) {
  const o = (d.order || []).filter(i => d.cards[i] && BY[i]);
  Object.keys(d.cards).filter(i => BY[i] && !o.includes(i)).sort((a, b) => sortC(BY[a], BY[b])).forEach(i => o.push(i));
  d.order = o;
  return TY.flatMap(t => o.filter(i => BY[i].typeLabel === t)).concat(o.filter(i => !TY.includes(BY[i].typeLabel)));
}
// 画像が読めないとき: ファイル名を小文字にして1回だけ再試行(GitHubは大文字小文字を区別するため)。それでも駄目なら、探したパスを表示
function imgFail(el) {
  const s = el.dataset.orig || el.getAttribute('src');
  const low = s.replace(/[^/]*$/, m => m.toLowerCase());
  if (low !== s && !el.dataset.orig) { el.dataset.orig = s; el.src = low; return; }
  el.outerHTML = `<span class="bad">画像なし<br>${s}</span>`;
}
const th = c => `<div class="th" data-id="${c.id}"><img ${c.orientation === 'landscape' ? 'class="land"' : ''} loading="lazy" src="${c.image}" alt="${c.name}" onerror="imgFail(this)"></div>`;
const info = c => [c.color, c.level != null && 'Lv' + c.level, c.cost != null && 'コスト' + c.cost, c.power != null && 'パワー' + c.power, c.soul != null && 'ソウル' + c.soul].filter(Boolean).join(' ・ ');

let tt;
function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800);
}

/* ---------- ホーム ---------- */
function renderHome() {
  const q = $('#dq').value.trim();
  const list = decks.filter(d => d.name.includes(q)).sort((a, b) => b.updated - a.updated);
  $('#decks').innerHTML = list.length ? list.map(d => {
    const ids = sortedIds(d), n = total(d);
    return `<div class="dk" data-d="${d.id}">
      <div class="cov">${ids.length ? th(BY[ids[0]]) : ''}</div>
      <b>${d.name}</b><small class="${n === MAXD ? 'ok' : ''}">${n}/${MAXD}枚</small>
      <div class="acts"><button data-act="img">画像</button><button data-act="edit">編集</button><button data-act="del">削除</button></div>
    </div>`;
  }).join('') : '<p class="empty">デッキがありません。右下の＋で作成</p>';
}

function newDeck() {
  const name = prompt('デッキ名', 'ガルパンデッキ');
  if (name === null) return;
  const d = { id: 'd' + Date.now(), name: name.trim() || '名称未設定', cards: {}, updated: Date.now() };
  decks.push(d); save(); openDeck(d.id);
}

function openDeck(id) {
  cur = decks.find(d => d.id === id);
  $('#home').classList.add('hidden'); $('#editor').classList.remove('hidden');
  $('#dname').value = cur.name; renderDeck();
}
function closeDeck() {
  closeSheet(); cur = null;
  $('#editor').classList.add('hidden'); $('#home').classList.remove('hidden'); renderHome();
}

/* ---------- デッキ編集 ---------- */
function add(id, n) {
  const c = BY[id], d = cur, have = d.cards[id] || 0;
  if (n > 0) {
    if (total(d) >= MAXD) return toast('デッキは50枚までです');
    if (isCX(c) && cnt(d, 'クライマックス') >= CXMAX) return toast('CXは8枚までです');
    const same = Object.entries(d.cards).filter(([i]) => BY[i] && key(BY[i]) === key(c)).reduce((a, [, v]) => a + v, 0);
    if (same >= LIM) return toast('同じカードは4枚までです');
  }
  if (!have) {  // 新規カードは同じ種類の中で番号順の位置に入れる
    sortedIds(d);
    const k = d.order.findIndex(i => BY[i].typeLabel === c.typeLabel && sortC(BY[i], c) > 0);
    k < 0 ? d.order.push(id) : d.order.splice(k, 0, id);
  }
  const v = have + n;
  if (v <= 0) delete d.cards[id]; else d.cards[id] = v;
  d.updated = Date.now(); save(); renderDeck(); updBadges();
}

function move(id, dir) {
  const sec = sortedIds(cur).filter(i => BY[i].typeLabel === BY[id].typeLabel);
  const j = sec.indexOf(id) + dir; if (j < 0 || j >= sec.length) return;
  const o = cur.order, a = o.indexOf(id), b = o.indexOf(sec[j]);
  [o[a], o[b]] = [o[b], o[a]]; save(); renderDeck();
}

function renderDeck() {
  const d = cur, ids = sortedIds(d), n = total(d);
  $('#stat').innerHTML = `<b class="${n === MAXD ? 'ok' : ''}">${n}/${MAXD}</b>キャラ${cnt(d, 'キャラ')}　イベント${cnt(d, 'イベント')}　CX ${cnt(d, 'クライマックス')}/${CXMAX}`;
  $('#mini').innerHTML = ids.map(i => `<div class="mc">${th(BY[i])}<span class="bd">${d.cards[i]}</span></div>`).join('') ||
    '<p class="empty" style="grid-column:1/-1">右下の＋でカードを追加</p>';
  $('#rows').innerHTML = TY.map(t => {
    const sec = ids.filter(i => BY[i].typeLabel === t); if (!sec.length) return '';
    return `<div class="sec"><h3>${t}<span>${sec.reduce((a, i) => a + d.cards[i], 0)}</span></h3><div class="tiles">` +
      sec.map((i, k) => `<div class="tile">
        <div class="mv"><button data-m="-1" data-id="${i}" ${k === 0 ? 'disabled' : ''} aria-label="前へ">‹</button><button data-m="1" data-id="${i}" ${k === sec.length - 1 ? 'disabled' : ''} aria-label="後ろへ">›</button></div>
        ${th(BY[i])}
        <div class="st"><button data-a="-1" data-id="${i}" aria-label="減らす">−</button><span>${d.cards[i]}</span><button data-a="1" data-id="${i}" aria-label="増やす">＋</button></div>
      </div>`).join('') + '</div></div>';
  }).join('');
}

/* ---------- 検索・絞り込み ---------- */
const F = { type: new Set(), color: new Set(), level: new Set(), tag: new Set(), cmin: '', cmax: '', pmin: '', pmax: '' };
const uniq = f => [...new Set(CARDS.flatMap(c => [].concat(c[f] ?? [])))];
const chips = (name, vals, dot) => `<div class="chips" data-f="${name}">` + vals.map(v =>
  `<button class="chip" data-v="${v}">${dot && DOT[v] ? `<i style="background:${DOT[v]}"></i>` : ''}${v}</button>`).join('') + '</div>';
const rng = (a, b) => `<div class="rng"><input type="number" inputmode="numeric" data-r="${a}" placeholder="最小"> ～ <input type="number" inputmode="numeric" data-r="${b}" placeholder="最大"></div>`;

function buildFilters() {
  const lv = uniq('level').sort((a, b) => a - b), tags = uniq('effectTags').sort();
  $('#filters').innerHTML =
    `<h4>種類</h4>${chips('type', TY.filter(t => uniq('typeLabel').includes(t)))}
     <h4>色</h4>${chips('color', uniq('color'), true)}
     <h4>レベル</h4>${chips('level', lv)}
     <h4>コスト</h4>${rng('cmin', 'cmax')}
     <h4>パワー</h4>${rng('pmin', 'pmax')}
     <h4>効果タグ</h4>${chips('tag', tags)}`;
}

function match(c) {
  const hay = [c.name, c.number, c.effectText, (c.traits || []).join(' ')].join(' ').toLowerCase();
  if (!$('#q').value.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
  if (F.type.size && !F.type.has(c.typeLabel)) return false;
  if (F.color.size && !F.color.has(c.color)) return false;
  if (F.level.size && !F.level.has(String(c.level))) return false;
  if (F.tag.size && !(c.effectTags || []).some(t => F.tag.has(t))) return false;
  if (F.cmin !== '' && !(c.cost >= +F.cmin)) return false;
  if (F.cmax !== '' && !(c.cost <= +F.cmax)) return false;
  if (F.pmin !== '' && !(c.power >= +F.pmin)) return false;
  if (F.pmax !== '' && !(c.power <= +F.pmax)) return false;
  return true;
}

function renderResults() {
  const list = CARDS.filter(match).sort(sortC);
  $('#hits').textContent = `${list.length}件`;
  $('#results').innerHTML = list.map(c => `<div class="rc">${th(c)}<span class="bd"></span>
    <button class="add" data-a="1" data-id="${c.id}" aria-label="${c.name}を追加">＋</button></div>`).join('');
  const act = F.type.size + F.color.size + F.level.size + F.tag.size + ['cmin', 'cmax', 'pmin', 'pmax'].filter(k => F[k] !== '').length;
  $('#fcount').textContent = act ? `(${act})` : '';
  updBadges();
}

function updBadges() {
  if (!cur) return;
  $$('#results .rc').forEach(el => {
    const n = cur.cards[el.querySelector('.th').dataset.id] || 0;
    el.querySelector('.bd').textContent = n ? '×' + n : '';
  });
  if (zid && $('#zc')) $('#zc').textContent = cur.cards[zid] || 0;
}

/* ---------- シート（✕・下スワイプで閉じる） ---------- */
const wide = on => $('#sheet').classList.toggle('wide', on);
const openSheet = () => { $('#editor').classList.add('adding'); $('#sheet').classList.add('open'); renderResults(); };
const closeSheet = () => { const s = $('#sheet'); s.style.transform = ''; s.classList.remove('open', 'wide'); $('#editor').classList.remove('adding'); };
let sy = null;
$('#grab').addEventListener('touchstart', e => { sy = e.touches[0].clientY; $('#sheet').classList.add('drag'); }, { passive: true });
$('#grab').addEventListener('touchmove', e => {
  if (sy === null) return;
  const dy = Math.max(0, e.touches[0].clientY - sy);
  $('#sheet').style.transform = `translateY(${dy}px)`;
}, { passive: true });
$('#grab').addEventListener('touchend', e => {
  const dy = e.changedTouches[0].clientY - sy; sy = null;
  $('#sheet').classList.remove('drag');
  $('#sheet').style.transform = '';
  if (dy < -50) wide(true);                                  // 上に引っ張る → 広げる
  else if (dy > 90) $('#sheet').classList.contains('wide') ? wide(false) : closeSheet();  // 下に引っ張る → 狭める/閉じる
});

/* ---------- 拡大 ---------- */
function zoom(id) {
  const c = BY[id]; zid = id;
  $('#zbody').innerHTML = `<img src="${c.image}" alt="${c.name}"><h3>${c.name}</h3>
    <p class="meta">${c.number}　${c.rarity || ''}　${c.typeLabel}</p>
    <p class="meta">${info(c)}</p>
    ${c.traits && c.traits.length ? `<p class="meta">特徴：${c.traits.join('・')}</p>` : ''}
    <p>${c.effectText || ''}</p>
    ${cur ? `<div class="st zs"><button data-a="-1" data-id="${id}">−</button><span id="zc">${cur.cards[id] || 0}</span><button data-a="1" data-id="${id}">＋</button></div>` : ''}`;
  $('#zoom').classList.remove('hidden');
}
const closeZoom = () => { $('#zoom').classList.add('hidden'); zid = null; };

/* ---------- デッキ画像の書き出し ---------- */
async function exportImg(d) {
  const ids = sortedIds(d); if (!ids.length) return toast('カードがありません');
  const cols = 8, w = 160, h = 224, g = 10, top = 96, rows = Math.ceil(ids.length / cols);
  const cv = document.createElement('canvas');
  cv.width = cols * (w + g) + g; cv.height = top + rows * (h + g) + g;
  const x = cv.getContext('2d');
  x.fillStyle = '#f1f7e6'; x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#e6007e'; x.fillRect(0, 0, cv.width, top - 6);
  x.fillStyle = '#5bb26d'; x.fillRect(0, top - 6, cv.width, 6);
  x.fillStyle = '#fff'; x.font = 'bold 38px sans-serif'; x.textBaseline = 'top';
  x.fillText(d.name, g + 6, 14);
  x.font = '24px sans-serif'; x.fillStyle = '#ffe3f1';
  x.fillText(`${total(d)}枚　キャラ${cnt(d, 'キャラ')}　イベント${cnt(d, 'イベント')}　CX${cnt(d, 'クライマックス')}`, g + 6, 60);
  const imgs = await Promise.all(ids.map(i => new Promise(r => {
    const im = new Image(); im.onload = () => r(im); im.onerror = () => { if (im.dataset.r) return r(null); im.dataset.r = 1; im.src = BY[i].image.replace(/[^/]*$/, m => m.toLowerCase()); }; im.src = BY[i].image;
  })));
  ids.forEach((id, k) => {
    const px = g + (k % cols) * (w + g), py = top + Math.floor(k / cols) * (h + g), im = imgs[k];
    x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip();
    x.fillStyle = '#d9d7e6'; x.fillRect(px, py, w, h);
    if (im) {
      if (BY[id].orientation === 'landscape') {
        x.translate(px + w / 2, py + h / 2); x.rotate(Math.PI / 2); x.drawImage(im, -h / 2, -w / 2, h, w);
      } else x.drawImage(im, px, py, w, h);
    }
    x.restore();
    x.fillStyle = '#000c'; x.fillRect(px + w - 44, py + h - 36, 44, 36);
    x.fillStyle = '#fff'; x.font = 'bold 24px sans-serif'; x.textAlign = 'center';
    x.fillText(d.cards[id], px + w - 22, py + h - 31); x.textAlign = 'left';
  });
  let url;
  try { url = cv.toDataURL('image/png'); }
  catch { return toast('画像化はサーバー経由(Live Server/GitHub Pages)で開いてください'); }
  $('#zbody').innerHTML = `<h3>${d.name}</h3><p class="meta">画像を長押しして「"写真"に追加」で保存できます</p>
    <img src="${url}" alt="デッキ画像" style="max-height:none"><a class="dl" download="${d.name}.png" href="${url}">ダウンロード</a>`;
  $('#zoom').classList.remove('hidden');
}

/* ---------- イベント ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const m = t.closest('button[data-m]');
  if (m && cur) return move(m.dataset.id, +m.dataset.m);
  const b = t.closest('button[data-a]');
  if (b && cur) return add(b.dataset.id, +b.dataset.a);
  const h = t.closest('.th'); if (h && BY[h.dataset.id]) return zoom(h.dataset.id);
  const ch = t.closest('.chip');
  if (ch) {
    const s = F[ch.parentNode.dataset.f], v = ch.dataset.v;
    s.has(v) ? s.delete(v) : s.add(v); ch.classList.toggle('on'); return renderResults();
  }
  const a = t.closest('[data-act]');
  if (a) {
    const d = decks.find(x => x.id === a.closest('.dk').dataset.d);
    if (a.dataset.act === 'edit') openDeck(d.id);
    if (a.dataset.act === 'img') exportImg(d);
    if (a.dataset.act === 'del' && confirm(`「${d.name}」を削除しますか？`)) { decks = decks.filter(x => x !== d); save(); renderHome(); }
  }
});
$('#newDeck').onclick = newDeck;
$('#fold').onclick = () => $('#editor').classList.toggle('fold');
$('#back').onclick = closeDeck;
$('#exp').onclick = () => exportImg(cur);
$('#openSheet').onclick = openSheet;
$('#closeSheet').onclick = closeSheet;
$('.filters').addEventListener('toggle', e => wide(e.target.open));  // 絞り込みを開く → 広げる
$('#zx').onclick = closeZoom;
$('#zoom').addEventListener('click', e => { if (e.target.id === 'zoom') closeZoom(); });
$('#dq').oninput = renderHome;
$('#q').oninput = renderResults;
$('#dname').oninput = e => { cur.name = e.target.value || '名称未設定'; cur.updated = Date.now(); save(); };
$('#filters').addEventListener('input', e => {
  if (e.target.dataset.r) { F[e.target.dataset.r] = e.target.value; renderResults(); }
});
$('#reset').onclick = () => {
  ['type', 'color', 'level', 'tag'].forEach(k => F[k].clear());
  ['cmin', 'cmax', 'pmin', 'pmax'].forEach(k => F[k] = '');
  $$('#filters .chip').forEach(c => c.classList.remove('on'));
  $$('#filters input').forEach(i => i.value = ''); $('#q').value = ''; renderResults();
};

/* ---------- 起動 ---------- */
fetch('cards.json').then(r => r.json()).then(j => {
  CARDS = Array.isArray(j) ? j : (j.cards || []);
  CARDS.forEach(c => BY[c.id] = c);
  buildFilters(); renderHome();
}).catch(() => {
  $('#decks').innerHTML = '<p class="empty">cards.json を読み込めません。Live Server などで開いてください。</p>';
});

// iPhoneのピンチ拡大を無効化(カード拡大はアプリ内の拡大表示を使う)
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));