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
      <div class="acts"><button data-act="img">画像</button><button data-act="more" aria-label="その他">…</button></div>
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
  $('#home').classList.add('hidden'); $('#nav').classList.add('hidden'); $('#editor').classList.remove('hidden');
  $('#dname').value = cur.name; renderDeck();
}
function closeDeck() {
  closeSheet(); cur = null;
  $('#editor').classList.add('hidden'); $('#nav').classList.remove('hidden'); tab('home');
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
  if (!have) {  // 新規カードは追加した順(末尾)に入れる。種類ごとのまとまりは表示側で保たれる
    sortedIds(d); d.order.push(id);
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

/* ---------- 検索・絞り込み(シートとカード検索ページで共用) ---------- */
const uniq = f => [...new Set(CARDS.flatMap(c => [].concat(c[f] ?? [])))];
const chips = (name, vals, dot) => `<div class="chips" data-f="${name}">` + vals.map(v =>
  `<button class="chip" data-v="${v}">${dot && DOT[v] ? `<i style="background:${DOT[v]}"></i>` : ''}${v}</button>`).join('') + '</div>';
const rng = (a, b) => `<div class="rng"><input type="number" inputmode="numeric" data-r="${a}" placeholder="最小"> ～ <input type="number" inputmode="numeric" data-r="${b}" placeholder="最大"></div>`;

const panes = [];
function makeSearch(root, canAdd) {
  const F = { type: new Set(), color: new Set(), level: new Set(), tag: new Set(), cmin: '', cmax: '', pmin: '', pmax: '' };
  root.innerHTML = `<input class="search q" type="search" placeholder="カード名・効果・特徴で検索">
    <details class="filters"><summary>絞り込み <span class="fcount"></span></summary><div class="fbody"></div>
    <button class="ghost reset">条件をリセット</button></details>
    <div class="hits"></div><div class="results"></div>`;
  const q = root.querySelector('.q'), fb = root.querySelector('.fbody');

  const match = c => {
    const hay = [c.name, c.number, c.effectText, (c.traits || []).join(' ')].join(' ').toLowerCase();
    if (!q.value.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
    if (F.type.size && !F.type.has(c.typeLabel)) return false;
    if (F.color.size && !F.color.has(c.color)) return false;
    if (F.level.size && !F.level.has(String(c.level))) return false;
    if (F.tag.size && !(c.effectTags || []).some(t => F.tag.has(t))) return false;
    if (F.cmin !== '' && !(c.cost >= +F.cmin)) return false;
    if (F.cmax !== '' && !(c.cost <= +F.cmax)) return false;
    if (F.pmin !== '' && !(c.power >= +F.pmin)) return false;
    if (F.pmax !== '' && !(c.power <= +F.pmax)) return false;
    return true;
  };
  const render = () => {
    const list = CARDS.filter(match).sort(sortC);
    root.querySelector('.hits').textContent = `${list.length}件`;
    root.querySelector('.results').innerHTML = list.map(c => `<div class="rc">${th(c)}<span class="bd"></span>` +
      (canAdd ? `<button class="add" data-a="1" data-id="${c.id}" aria-label="${c.name}を追加">＋</button>` : '') + '</div>').join('');
    const act = F.type.size + F.color.size + F.level.size + F.tag.size + ['cmin', 'cmax', 'pmin', 'pmax'].filter(k => F[k] !== '').length;
    root.querySelector('.fcount').textContent = act ? `(${act})` : '';
    updBadges();
  };
  const build = () => {
    const lv = uniq('level').sort((a, b) => a - b), tags = uniq('effectTags').sort();
    fb.innerHTML =
      `<h4>種類</h4>${chips('type', TY.filter(t => uniq('typeLabel').includes(t)))}
       <h4>色</h4>${chips('color', uniq('color'), true)}
       <h4>レベル</h4>${chips('level', lv)}
       <h4>コスト</h4>${rng('cmin', 'cmax')}
       <h4>パワー</h4>${rng('pmin', 'pmax')}
       <h4>効果タグ</h4>${chips('tag', tags)}`;
    render();
  };
  q.oninput = render;
  fb.addEventListener('click', e => {
    const ch = e.target.closest('.chip'); if (!ch) return;
    const s = F[ch.parentNode.dataset.f], v = ch.dataset.v;
    s.has(v) ? s.delete(v) : s.add(v); ch.classList.toggle('on'); render();
  });
  fb.addEventListener('input', e => { if (e.target.dataset.r) { F[e.target.dataset.r] = e.target.value; render(); } });
  root.querySelector('.reset').onclick = () => {
    ['type', 'color', 'level', 'tag'].forEach(k => F[k].clear());
    ['cmin', 'cmax', 'pmin', 'pmax'].forEach(k => F[k] = '');
    fb.querySelectorAll('.chip').forEach(c => c.classList.remove('on'));
    fb.querySelectorAll('input').forEach(i => i.value = ''); q.value = ''; render();
  };
  const p = { root, render, build }; panes.push(p); return p;
}
const sheetPane = makeSearch($('#paneSheet'), true);
const pagePane = makeSearch($('#paneSearch'), false);

function updBadges() {
  if (!cur) return;
  $$('#paneSheet .rc').forEach(el => {
    const n = cur.cards[el.querySelector('.th').dataset.id] || 0;
    el.querySelector('.bd').textContent = n ? '×' + n : '';
  });
  if (zid && $('#zc')) $('#zc').textContent = cur.cards[zid] || 0;
}

/* ---------- 下部ナビ(ホーム / カード検索) ---------- */
function tab(name) {
  $('#home').classList.toggle('hidden', name !== 'home');
  $('#search').classList.toggle('hidden', name !== 'search');
  $('#tour').classList.toggle('hidden', name !== 'tour');
  if (name === 'tour' && !TOURS) loadTours();
  $$('#nav .nb').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'home') renderHome();
}
$$('#nav .nb').forEach(b => b.onclick = () => tab(b.dataset.tab));

/* ---------- シート（✕・下スワイプで閉じる） ---------- */
const wide = on => $('#sheet').classList.toggle('wide', on);
const openSheet = () => { $('#editor').classList.add('adding'); $('#sheet').classList.add('open'); sheetPane.render(); };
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
  $('#zbody').innerHTML = `<img src="${c.image}" alt="${c.name}" onerror="imgFail(this)"><h3>${c.name}</h3>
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

/* ---------- 大会デッキ(しろくろ速報の記事一覧 + 手動登録 tournaments.json) ---------- */
const TOUR_API = 'https://ws4696.xyz/wp-json/wp/v2/posts?search=' + encodeURIComponent('ガールズ＆パンツァー') +
  '&per_page=100&orderby=date&order=desc&_fields=id,date,link,title,content';
let TOURS = null, TNOTE = '';
const TF = { r: 'all', q: '' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dec = h => new DOMParser().parseFromString(h, 'text/html').documentElement.textContent;

function normTour(o) {
  const t = o.title || '', m = t.match(/[(（]([^)）]+)[)）]/);
  const result = o.result || (/準優勝|入賞|ベスト\d+|TOP\d+/i.test(t) ? '入賞' : /優勝/.test(t) ? '優勝' : 'デッキ');
  return { title: t, date: (o.date || '').slice(0, 10), url: o.url, image: o.image || '', result, shop: o.shop || (m ? m[1] : '') };
}
function tourFromPost(p) {
  const title = dec(p.title.rendered);
  if (!/ガールズ[＆&]パンツァー/.test(title) || !/デッキレシピ/.test(title)) return null;
  const doc = new DOMParser().parseFromString(p.content.rendered, 'text/html');
  const imgs = [...doc.querySelectorAll('img')].map(i => i.getAttribute('data-src') || i.getAttribute('src') || '').filter(s => s.includes('/uploads/'));
  return normTour({ title, date: p.date, url: p.link, image: imgs.find(s => /\/deck-/.test(s)) || imgs[0] });
}

async function loadTours() {
  $('#tcount').textContent = '読み込み中…';
  let items = []; TNOTE = '';
  try {
    const r = await fetch(TOUR_API); if (!r.ok) throw new Error(r.status);
    items = (await r.json()).map(tourFromPost).filter(Boolean);
    try { localStorage.setItem('ws_tours', JSON.stringify(items)); } catch {}
  } catch {
    try { items = JSON.parse(localStorage.getItem('ws_tours') || '[]'); } catch {}
    TNOTE = '自動取得できなかったため、保存済み・手動登録のデータを表示中';
  }
  try { const m = await (await fetch('tournaments.json')).json(); items = items.concat(m.map(normTour)); } catch {}
  const seen = new Set();
  TOURS = items.filter(o => o.url && !seen.has(o.url) && seen.add(o.url)).sort((a, b) => b.date.localeCompare(a.date));
  renderTours();
}

function renderTours() {
  const q = TF.q.toLowerCase();
  const list = TOURS.map((o, i) => ({ o, i })).filter(({ o }) =>
    (TF.r === 'all' || o.result === TF.r) && (o.title + o.shop).toLowerCase().includes(q));
  $('#tcount').textContent = `${list.length}件` + (TNOTE ? '　' + TNOTE : '');
  $('#tourlist').innerHTML = list.length ? list.map(({ o, i }) => `<div class="tt" data-i="${i}" role="button" tabindex="0">
    <div class="tim">${o.image ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(o.image)}" alt="${esc(o.title)}" onerror="this.outerHTML='<span class=bad>画像を読み込めません</span>'">` : '<span class="bad">画像なし</span>'}</div>
    <div class="tcap"><span class="rb">${esc(o.result)}</span><small>${esc(o.date)}</small></div>
    <div class="tshop">${esc(o.shop || o.title)}</div></div>`).join('')
    : '<p class="empty">該当する記事がありません</p>';
}

function showTour(i) {
  const o = TOURS[i];
  $('#zbody').innerHTML = `${o.image ? `<img src="${esc(o.image)}" referrerpolicy="no-referrer" alt="${esc(o.title)}" style="max-height:none;width:100%">` : ''}
    <h3>${esc(o.shop || o.title)}</h3><p class="meta">${esc(o.date)}　${esc(o.result)}</p>
    <p class="meta">出典：しろくろ速報</p>
    <a class="dl" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">元の記事を開く</a>`;
  $('#zoom').classList.remove('hidden');
}
$('#tq').oninput = e => { TF.q = e.target.value; if (TOURS) renderTours(); };
$('#tchips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  TF.r = b.dataset.r; $$('#tchips .chip').forEach(c => c.classList.toggle('on', c === b)); if (TOURS) renderTours();
});

/* ---------- 詳細画像(レベル別・グラフ付き) ---------- */
const FONT = '"Hiragino Sans","Noto Sans JP",sans-serif';
const LVC = { 0: '#7ba7f0', 1: '#5cc48f', 2: '#f2c94c', 3: '#f08a7e', CX: '#b57bee' };
const CCOL = { 黄: '#f5a623', 緑: '#43a047', 赤: '#e53935', 青: '#1e88e5' };
let expD = null;

function rr(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
const loadImg = c => new Promise(r => {
  const im = new Image(); im.onload = () => r(im);
  im.onerror = () => { if (im.dataset.r) return r(null); im.dataset.r = 1; im.src = c.image.replace(/[^/]*$/, m => m.toLowerCase()); };
  im.src = c.image;
});

function showCanvas(cv, name) {
  let url;
  try { url = cv.toDataURL('image/png'); }
  catch { return toast('画像化はサーバー経由(Live Server/GitHub Pages)で開いてください'); }
  $('#zbody').innerHTML = `<h3>${name}</h3><p class="meta">画像を長押しして「"写真"に追加」で保存できます</p>
    <img src="${url}" alt="デッキ画像" style="max-height:none"><a class="dl" download="${name}.png" href="${url}">ダウンロード</a>`;
  $('#zoom').classList.remove('hidden');
}

function expMenu(d) {
  expD = d;
  $('#zbody').innerHTML = `<h3>画像で保存</h3><div class="expm">
    <button data-exp="list">デッキ一覧画像</button>
    <button data-exp="detail">詳細画像（レベル別・グラフ付き）</button></div>`;
  $('#zoom').classList.remove('hidden');
}

function deckMenu(d) {
  expD = d;
  $('#zbody').innerHTML = `<h3>${d.name}</h3><div class="expm">
    <button data-solo="1">一人回し</button>
    <button data-exp="menu">デッキ画像保存</button>
    <button class="danger" data-del="1">デッキ削除</button></div>`;
  $('#zoom').classList.remove('hidden');
}

async function exportDetail(d) {
  const ids = sortedIds(d); if (!ids.length) return toast('カードがありません');
  toast('画像を作成中…');
  const n = total(d), W = 960, S = 2, CW = 84, CH = 118, OFF = 9, GAP = 16, X0 = 150, XM = W - 30;

  // 集計
  const col = {}, lv = { 0: 0, 1: 0, 2: 0, 3: 0, CX: 0 }, cxs = []; let trig = 0;
  ids.forEach(i => {
    const c = BY[i], k = d.cards[i], cc = c.color || '他';
    col[cc] = (col[cc] || 0) + k;
    if ((c.triggers || []).length) trig += k;
    if (isCX(c)) { lv.CX += k; cxs.push(c); } else { const l = c.level ?? 0; lv[l] = (lv[l] || 0) + k; }
  });
  const groups = ['3', '2', '1', '0', 'CX'].filter(g => lv[g]).map(g => ({
    g, ids: ids.filter(i => g === 'CX' ? isCX(BY[i]) : !isCX(BY[i]) && String(BY[i].level ?? 0) === g)
  }));

  // レイアウト
  const panelY = 92, panelH = cxs.length ? 196 : 160;
  let y = panelY + panelH + 24;
  groups.forEach(gr => {
    let xc = X0, line = 0; gr.items = [];
    gr.ids.forEach(i => {
      const c = BY[i], k = d.cards[i], land = c.orientation === 'landscape';
      const cw = land ? CH : CW, ch = land ? CW : CH, sw = cw + (k - 1) * OFF;
      if (xc + sw > XM && xc > X0) { xc = X0; line++; }
      gr.items.push({ i, c, k, cw, ch, x: xc, line }); xc += sw + GAP;
    });
    gr.y = y; gr.h = (line + 1) * (CH + GAP) + 12; y += gr.h;
  });
  const H = y + 24;

  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const x = cv.getContext('2d'); x.scale(S, S); x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);

  // タイトル
  x.fillStyle = '#1f2430'; x.font = `bold 44px ${FONT}`; x.fillText(d.name, 30, 66);

  // 統計パネル
  x.fillStyle = '#f1f5f9'; rr(x, 30, panelY, W - 60, panelH, 18); x.fill();
  x.strokeStyle = '#d8dee6'; x.lineWidth = 2; x.stroke();
  x.fillStyle = '#1f2430'; x.font = `bold 60px ${FONT}`; x.fillText(n, 58, panelY + 66);
  const nw = x.measureText(n).width;
  x.font = `24px ${FONT}`; x.fillStyle = '#6b7280'; x.fillText('枚', 66 + nw, panelY + 66);

  // 色の枚数 (右寄せ)
  const order = ['黄', '緑', '赤', '青'].concat(Object.keys(col).filter(k => !'黄緑赤青'.includes(k)));
  let rx = W - 58; x.font = `22px ${FONT}`;
  order.filter(k => col[k]).reverse().forEach(k => {
    const t = `${k} ${col[k]}`, w = x.measureText(t).width;
    x.fillStyle = '#1f2430'; x.fillText(t, rx - w, panelY + 40);
    x.fillStyle = CCOL[k] || '#999'; x.beginPath(); x.arc(rx - w - 14, panelY + 33, 7, 0, 7); x.fill();
    rx -= w + 44;
  });
  const tr = `トリガー率 ${Math.round(trig / n * 100)}%（${trig}/${n}）`;
  x.fillStyle = '#374151'; x.font = `22px ${FONT}`; x.textAlign = 'right'; x.fillText(tr, W - 58, panelY + 74); x.textAlign = 'left';

  // レベル別バー
  const bx = 58, bw = W - 116, by = panelY + 92;
  x.save(); rr(x, bx, by, bw, 14, 7); x.clip();
  let sx = bx; ['0', '1', '2', '3', 'CX'].forEach(g => {
    if (!lv[g]) return; const w = bw * lv[g] / n;
    x.fillStyle = LVC[g]; x.fillRect(sx, by, w + 0.5, 14); sx += w;
  }); x.restore();

  // 凡例
  let lx = 58; x.font = `22px ${FONT}`;
  ['0', '1', '2', '3', 'CX'].forEach(g => {
    if (!lv[g]) return;
    const t = g === 'CX' ? `CX ${lv.CX}/${CXMAX}` : `Lv ${g} ${lv[g]}`;
    x.fillStyle = LVC[g]; rr(x, lx, panelY + 116, 18, 18, 4); x.fill();
    x.fillStyle = '#1f2430'; x.fillText(t, lx + 26, panelY + 133); lx += 26 + x.measureText(t).width + 26;
  });
  // CX名の凡例(枠の色つき)
  lx = 58; let ly = panelY + 160;
  cxs.forEach(c => {
    const w = x.measureText(c.name).width;
    if (lx + w + 50 > W - 58) { lx = 58; ly += 30; }
    x.strokeStyle = CCOL[c.color] || '#999'; x.lineWidth = 3.5; rr(x, lx + 1.5, ly - 15, 17, 17, 3); x.stroke();
    x.fillStyle = '#1f2430'; x.fillText(c.name, lx + 28, ly); lx += 28 + w + 24;
  });

  // レベル別カード一覧
  const imgs = {}; await Promise.all(ids.map(async i => { imgs[i] = await loadImg(BY[i]); }));
  groups.forEach((gr, gi) => {
    if (gi) { x.strokeStyle = '#e5e7eb'; x.lineWidth = 2; x.beginPath(); x.moveTo(30, gr.y - 6); x.lineTo(W - 30, gr.y - 6); x.stroke(); }
    const cy = gr.y + (gr.h) / 2;
    x.fillStyle = '#1f2430'; x.font = `bold 28px ${FONT}`; x.fillText(gr.g === 'CX' ? 'CX' : 'Lv ' + gr.g, 34, cy - 2);
    x.fillStyle = '#6b7280'; x.font = `22px ${FONT}`; x.fillText(gr.g === 'CX' ? `${lv.CX}/${CXMAX}` : lv[gr.g], 34, cy + 28);
    gr.items.forEach(it => {
      const py = gr.y + it.line * (CH + GAP) + 6 + (CH - it.ch) / 2, im = imgs[it.i], bc = CCOL[it.c.color] || '#9ca3af';
      for (let q = 0; q < it.k; q++) {
        const px = it.x + q * OFF;
        x.save(); rr(x, px, py, it.cw, it.ch, 6); x.clip();
        x.fillStyle = '#d9d7e6'; x.fillRect(px, py, it.cw, it.ch);
        if (im) x.drawImage(im, px, py, it.cw, it.ch);
        x.restore();
        x.strokeStyle = bc; x.lineWidth = 3; rr(x, px + 1, py + 1, it.cw - 2, it.ch - 2, 6); x.stroke();
      }
      const bx2 = it.x + (it.k - 1) * OFF + it.cw - 4, by2 = py + 4;   // 枚数バッジ
      x.fillStyle = '#1f2430'; x.beginPath(); x.arc(bx2, by2, 14, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#fff'; x.font = `bold 18px ${FONT}`; x.textAlign = 'center'; x.fillText(it.k, bx2, by2 + 6.5); x.textAlign = 'left';
    });
  });
  showCanvas(cv, d.name + '_詳細');
}

/* ---------- イベント ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const so = t.closest('[data-solo]');
  if (so) { closeZoom(); return startPlay(expD); }
  const tt = t.closest('.tt');
  if (tt && TOURS) return showTour(+tt.dataset.i);
  const ex = t.closest('[data-exp]');
  if (ex) { const k = ex.dataset.exp; return k === 'list' ? exportImg(expD) : k === 'detail' ? exportDetail(expD) : expMenu(expD); }
  const dl = t.closest('[data-del]');
  if (dl) { if (confirm(`「${expD.name}」を削除しますか？`)) { decks = decks.filter(x => x !== expD); save(); closeZoom(); renderHome(); } return; }
  const dk = t.closest('.dk');   // デッキのカード内(ボタン以外)をタップ → 編集画面
  if (dk && !t.closest('.acts')) return openDeck(dk.dataset.d);
  const m = t.closest('button[data-m]');
  if (m && cur) return move(m.dataset.id, +m.dataset.m);
  const b = t.closest('button[data-a]');
  if (b && cur) return add(b.dataset.id, +b.dataset.a);
  const h = t.closest('.th'); if (h && BY[h.dataset.id]) return zoom(h.dataset.id);
  const a = t.closest('[data-act]');
  if (a) {
    const d = decks.find(x => x.id === a.closest('.dk').dataset.d);
    if (a.dataset.act === 'img') expMenu(d);
    if (a.dataset.act === 'more') deckMenu(d);
  }
});
$('#newDeck').onclick = newDeck;
$('#fold').onclick = () => $('#editor').classList.toggle('fold');
$('#back').onclick = closeDeck;
$('#exp').onclick = () => expMenu(cur);
$('#openSheet').onclick = openSheet;
$('#closeSheet').onclick = closeSheet;
$('#paneSheet .filters').addEventListener('toggle', e => wide(e.target.open));  // 絞り込みを開く → 広げる
$('#zx').onclick = closeZoom;
$('#zoom').addEventListener('click', e => { if (e.target.id === 'zoom') closeZoom(); });
$('#dq').oninput = renderHome;
$('#dname').oninput = e => { cur.name = e.target.value || '名称未設定'; cur.updated = Date.now(); save(); };

/* ---------- 一人回し (ドラッグ&ドロップ) ---------- */
/*PLAYLOGIC*/
const ZN = { deck: '山札', hand: '手札', wait: '控え室', stock: 'ストック', clock: 'クロック', level: 'レベル', cx: 'CX置場', mem: '思い出',
  f0: '前列左', f1: '前列中', f2: '前列右', b0: '後列左', b1: '後列右', res: '効果解決' };
const STAGE = ['f0', 'f1', 'f2', 'b0', 'b1'], HIDE = ['deck', 'stock'];   // 裏向きで表示する場所
let PL = null;   // {d, cards, byU, S:{Z, rest, turn}, hist, view, noClick}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }
const loc = u => Object.keys(PL.S.Z).find(k => PL.S.Z[k].includes(u));
// カードを移動。山札は先頭=一番上。舞台は1枠1枚(埋まっていれば、舞台間は入れ替え/それ以外は控え室へ)
// rest[枠]: 0=スタンド 1=レスト 2=リバース
function mv(u, to, where) {
  const s = PL.S, Z = s.Z, from = loc(u), rk = k => 'r_' + k;   // r_枠 = その枠のキャラに搭乗しているカード
  if (from === to && !where) return;
  const st = s.rest[from] || 0;
  Z[from] = Z[from].filter(x => x !== u);
  if (STAGE.includes(to)) {
    if (Z[to].length) {
      const o = Z[to][0];
      if (STAGE.includes(from)) { Z[from].push(o); s.rest[from] = s.rest[to] || 0; [Z[rk(from)], Z[rk(to)]] = [Z[rk(to)], Z[rk(from)]]; }   // 舞台どうしは搭乗カードごと入れ替え
      else { Z.wait.push(o, ...Z[rk(to)]); Z[rk(to)] = []; }
    } else if (STAGE.includes(from)) { Z[rk(to)] = Z[rk(from)]; Z[rk(from)] = []; }   // 空き枠へ移動: 搭乗カードも一緒に
    Z[to] = [u]; s.rest[to] = STAGE.includes(from) ? st : 0;
    if (STAGE.includes(from) && !Z[from].length) s.rest[from] = 0;
  } else {
    if (STAGE.includes(from)) { s.rest[from] = 0; Z.wait.push(...Z[rk(from)]); Z[rk(from)] = []; }   // 舞台を離れる: 搭乗カードは控え室へ
    if (to === 'deck' && where !== 'bottom') Z.deck.unshift(u); else Z[to].push(u);
  }
}
/*ENDLOGIC*/

function startPlay(d) {
  const cards = []; let n = 0;
  Object.entries(d.cards).forEach(([id, k]) => { if (BY[id]) for (let i = 0; i < k; i++) cards.push({ u: ++n, id }); });
  if (!cards.length) return toast('カードがありません');
  PL = { d, cards, byU: Object.fromEntries(cards.map(c => [c.u, c])), S: null, hist: [], view: null, noClick: false, mull: null };
  newGame();
  $('#play').classList.remove('hidden'); document.body.classList.add('playing');
}
function newGame() {
  const Z = { deck: shuffle(PL.cards.map(c => c.u)), hand: [], wait: [], stock: [], clock: [], level: [], cx: [], mem: [], res: [], f0: [], f1: [], f2: [], b0: [], b1: [], r_f0: [], r_f1: [], r_f2: [], r_b0: [], r_b1: [] };
  for (let i = 0; i < 5 && Z.deck.length; i++) Z.hand.push(Z.deck.shift());
  PL.S = { Z, rest: {}, turn: 1 }; PL.hist = []; PL.mull = null;
  renderPlay();
}
function act(fn) {   // 操作の前に状態を保存(戻す用)
  PL.hist.push(JSON.stringify(PL.S)); if (PL.hist.length > 40) PL.hist.shift();
  fn(); renderPlay();
}
function cardHTML(u, down, cls = '', style = '') {
  const sa = style ? ` style="${style}"` : '';
  if (down) return `<div class="th pc back ${cls}" data-u="${u}"${sa}></div>`;
  const c = BY[PL.byU[u].id];
  return `<div class="th pc ${cls}" data-u="${u}"${sa}><img ${c.orientation === 'landscape' ? 'class="land" ' : ''}loading="lazy" src="${esc(c.image)}" alt="${esc(c.name)}" onerror="imgFail(this)"></div>`;
}
function renderPlay() {
  const s = PL.S, Z = s.Z;
  $('#ptitle').textContent = PL.d.name; $('#pturn').textContent = 'ターン ' + s.turn;
  const slot = k => {
    const rs = Z['r_' + k], c = Z[k].length ? cardHTML(Z[k][0], false, 'st' + (s.rest[k] || 0)) : '<i class="ze"></i>';
    const under = rs.map((u, i) => cardHTML(u, false, 'rdr', `--i:${i}`)).join('');   // 搭乗カード: 横向きで下敷き
    return `<div class="sl ${k}" data-drop="${k}"><div class="slc">${under}${c}${rs.length ? `<span class="rbd" data-k="${k}">搭乗${rs.length}</span>` : ''}</div><small>${ZN[k]}</small></div>`;
  };
  const zb = (k, extra = '') => {
    const z = Z[k], t = k === 'deck' ? z[0] : z[z.length - 1];
    return `<div class="zb" data-z="${k}" data-drop="${k}"><div class="zh"><span>${ZN[k]}</span><b>${z.length}</b></div>
      <div class="zt">${t != null ? cardHTML(t, HIDE.includes(k)) : '<i class="ze"></i>'}</div>${extra}</div>`;
  };
  const deckX = '<button class="zs" data-shuf="1">シャッフル</button>';
  const clock = `<div class="zb" data-z="clock" data-drop="clock"><div class="zh"><span>クロック</span><b>${Z.clock.length}</b></div>
    <div class="fan">${Z.clock.map(u => cardHTML(u, false)).join('') || '<i class="ze"></i>'}</div></div>`;
  $('#pboard').innerHTML = `<div class="field">
    <div class="c-left">${zb('stock')}${zb('cx')}${zb('level')}</div>
    <div class="stage">${['f0', 'f1', 'f2', 'b0', 'b1'].map(slot).join('')}</div>
    <div class="c-right">${zb('mem')}${zb('deck', deckX)}${zb('wait')}</div>
    <div class="c-clock">${clock}</div></div>`;
  $('#phn').textContent = Z.hand.length;
  $('#phand').innerHTML = Z.hand.map(u => cardHTML(u, false, PL.mull && PL.mull.has(u) ? 'sel' : '')).join('') || '<p class="meta">手札なし</p>';
  $('#presn').textContent = Z.res.length;
  $('#presc').innerHTML = Z.res.map(u => cardHTML(u, false)).join('') || '<p class="meta">ここに山札を捲ったカードや、使用中のカードが置かれます</p>';
  $('#pmull').classList.toggle('hidden', !PL.mull); $('#pmn').textContent = PL.mull ? PL.mull.size : 0;
  if (PL.view) renderView();
  if (PL.ride) renderRide();
}
function renderView() {   // 山札・ストックなどの中身(横スクロール。ここからもドラッグで移動できる)
  const k = PL.view, z = PL.S.Z[k];
  $('#pvtitle').textContent = `${ZN[k]}（${z.length}枚）${k === 'deck' ? ' 左が一番上' : ''}`;
  $('#pvact').innerHTML = (k === 'deck' ? '<button data-shuf="1">シャッフル</button>' : '') + (k === 'wait' ? '<button data-refresh="1">リフレッシュ</button>' : '');
  $('#pvgrid').dataset.drop = k;
  $('#pvgrid').innerHTML = z.length ? z.map(u => cardHTML(u, false)).join('') : '<p class="meta">カードがありません</p>';
}
const openView = k => { PL.view = k; renderView(); $('#pview').classList.remove('hidden'); };
const closeView = () => { if (PL) PL.view = null; $('#pview').classList.add('hidden'); };

/* ドラッグ&ドロップ(タッチ/マウス共通)。長押し=カードテキスト、短いタップ=舞台のカードの向きを切替 */
let DR = null, GH = null, OVER = null;
const dropAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest('[data-drop]'); };
const unlock = () => setTimeout(() => { if (PL) PL.noClick = false; }, 80);
document.addEventListener('pointerdown', e => {
  if (!PL || e.button > 0) return;
  const pc = e.target.closest('.pc[data-u]'); if (!pc || !pc.closest('#play, #pride')) return;
  PL.noClick = false;
  DR = { u: +pc.dataset.u, el: pc, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, long: false, hidden: pc.classList.contains('back') };
  DR.timer = setTimeout(() => {
    if (DR && !DR.moved && !DR.hidden) { DR.long = true; PL.noClick = true; zoom(PL.byU[DR.u].id); }
  }, 450);
});
document.addEventListener('pointermove', e => {
  if (!DR || e.pointerId !== DR.id) return;
  if (!DR.moved) {
    if (DR.long || Math.hypot(e.clientX - DR.x0, e.clientY - DR.y0) < 10) return;
    DR.moved = true; clearTimeout(DR.timer); PL.noClick = true;
    GH = DR.el.cloneNode(true); GH.classList.add('ghost'); GH.style.width = DR.el.offsetWidth + 'px';
    document.body.appendChild(GH); DR.el.classList.add('dragsrc'); document.body.classList.add('dragging');
  }
  GH.style.left = e.clientX + 'px'; GH.style.top = e.clientY + 'px';
  const d = dropAt(e.clientX, e.clientY);
  if (d !== OVER) { if (OVER) OVER.classList.remove('over'); OVER = d; if (d) d.classList.add('over'); }
});
function endDrag(cancel) {
  if (!DR) return;
  clearTimeout(DR.timer);
  const r = DR, tgt = OVER; DR = null; OVER = null;
  if (tgt) tgt.classList.remove('over');
  if (GH) { GH.remove(); GH = null; }
  document.body.classList.remove('dragging'); r.el.classList.remove('dragsrc');
  if (!PL) return;
  if (r.moved) {
    unlock();
    if (!cancel && tgt) {
      const to = tgt.dataset.drop;
      const Z = PL.S.Z, from = loc(r.u);
      if (to === 'deck') { if (from !== 'deck') askDeck(r.u); }   // 山札に置くときは上/下を選ぶ
      else if (from === 'r_' + to) { /* 搭乗中のカードを元の枠に戻しても何もしない */ }
      else if (STAGE.includes(to) && Z[to].length && Z[to][0] !== r.u && canBoard(BY[PL.byU[r.u].id])) askBoard(r.u, to);   // 搭乗できるカードを舞台のカードに重ねた
      else act(() => mv(r.u, to));
    }
    return;
  }
  if (r.long) return unlock();
  if (!cancel && PL.mull && loc(r.u) === 'hand') {   // マリガン中: 手札をタップで選択/解除
    PL.mull.has(r.u) ? PL.mull.delete(r.u) : PL.mull.add(r.u); return renderPlay();
  }
  const k = loc(r.u);
  if (!cancel && k && k.startsWith('r_')) {   // 下敷きの搭乗カードをタップ → そのカードの詳細(画像・テキスト)
    const id = PL.byU[r.u].id; setTimeout(() => { if (PL) zoom(id); }, 60); return;
  }
  if (!cancel && STAGE.includes(k)) act(() => { PL.S.rest[k] = ((PL.S.rest[k] || 0) + 1) % 3; });   // 搭乗元のカードも通常どおり スタンド→レスト→リバース→スタンド   // スタンド→レスト→リバース→スタンド
}
function askDeck(u) { PL.ask = u; $('#pask').classList.remove('hidden'); }
function askDone(where) {
  $('#pask').classList.add('hidden');
  const u = PL && PL.ask; if (u == null) return;
  PL.ask = null;
  if (where) act(() => mv(u, 'deck', where));
}
$('#askTop').onclick = () => askDone('top');
$('#askBot').onclick = () => askDone('bottom');
$('#askNo').onclick = () => askDone(null);
$('#pask').addEventListener('click', e => { if (e.target.id === 'pask') askDone(null); });
/* 搭乗: 【起】搭乗 を持つカードを、舞台のカードに重ねると「搭乗させますか？」 → 横向きで下敷き(マーカー) */
const RIDE_RE = /【起】\s*搭乗\s*［[^］]*「([^」]+)」のマーカー/;
const canBoard = c => /【起】\s*搭乗/.test(c.effectText || '');
function askBoard(u, to) {
  const c = BY[PL.byU[u].id], h = BY[PL.byU[PL.S.Z[to][0]].id], t = (c.effectText || '').match(RIDE_RE);
  PL.board = { u, to };
  $('#pbrdt').textContent = `「${c.name}」を「${h.name}」に搭乗させますか？`;
  $('#pbrdn').textContent = t && t[1] !== h.name ? `※このカードの搭乗先は「${t[1]}」です` : '';
  $('#pbrd').classList.remove('hidden');
}
function brdClose() { $('#pbrd').classList.add('hidden'); if (PL) PL.board = null; }
$('#brdYes').onclick = () => { const b = PL.board; brdClose(); if (b) act(() => mv(b.u, 'r_' + b.to)); };
$('#brdPlace').onclick = () => { const b = PL.board; brdClose(); if (b) act(() => mv(b.u, b.to)); };
$('#brdNo').onclick = brdClose;
$('#pbrd').addEventListener('click', e => { if (e.target.id === 'pbrd') brdClose(); });

function openRide(k) { PL.ride = k; renderRide(); }
function closeRide() { if (PL) PL.ride = null; $('#pride').classList.add('hidden'); }
function renderRide() {   // 搭乗中のカード一覧(外す先: 手札/控え室)
  const k = PL.ride, Z = PL.S.Z, rs = k ? Z['r_' + k] : [];
  if (!k || !Z[k].length || !rs.length) return closeRide();
  const h = BY[PL.byU[Z[k][0]].id];
  $('#pridebody').innerHTML = `<b>搭乗中のカード</b><small class="meta">${esc(h.name)}（${ZN[k]}）</small>` + rs.map(u => {
    const c = BY[PL.byU[u].id];
    return `<div class="rrow">${cardHTML(u, false)}<div class="rinf"><b>${esc(c.name)}</b><small>${esc(info(c))}</small>
      <div class="rbt"><button data-rto="hand" data-ru="${u}">手札へ</button><button data-rto="wait" data-ru="${u}">控え室へ</button></div></div></div>`;
  }).join('') + '<div class="rfoot"><button id="rcyc">向きを切り替え</button><button id="rcls">閉じる</button></div>';
  $('#pride').classList.remove('hidden');
}
$('#pride').addEventListener('click', e => {
  const t = e.target;
  if (t.id === 'pride' || t.id === 'rcls') return closeRide();
  const b = t.closest('[data-rto]'); if (b) return act(() => mv(+b.dataset.ru, b.dataset.rto));
  if (t.id === 'rcyc') { const k = PL.ride; act(() => { PL.S.rest[k] = ((PL.S.rest[k] || 0) + 1) % 3; }); }
});
$('#pride').addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerup', () => endDrag(false));
document.addEventListener('pointercancel', () => endDrag(true));
$('#play').addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('click', e => {
  if (!PL || PL.noClick) return;
  const t = e.target;
  if (t.closest('[data-shuf]')) { act(() => shuffle(PL.S.Z.deck)); return toast('山札をシャッフルしました'); }
  if (t.closest('[data-refresh]')) {
    if (!PL.S.Z.wait.length) return toast('控え室にカードがありません');
    act(() => { PL.S.Z.deck = shuffle(PL.S.Z.deck.concat(PL.S.Z.wait)); PL.S.Z.wait = []; });
    return toast('控え室を山札に戻してシャッフルしました');
  }
  const bd = t.closest('.rbd'); if (bd) return openRide(bd.dataset.k);   // 「搭乗n」バッジ → 搭乗中のカード一覧(外す操作)
  const zb = t.closest('#pboard .zb'); if (zb) return openView(zb.dataset.z);   // 山札・ストックなどをタップ → 中身を見る
});
$('#pclose').onclick = () => { endDrag(true); closeView(); $('#pask').classList.add('hidden'); brdClose(); closeRide(); PL = null; $('#play').classList.add('hidden'); document.body.classList.remove('playing'); };
$('#pvclose').onclick = closeView;
$('#pdraw').onclick = () => { if (!PL.S.Z.deck.length) return toast('山札がありません(リフレッシュしてください)'); act(() => mv(PL.S.Z.deck[0], 'hand')); };
$('#pnext').onclick = () => act(() => {
  PL.S.turn++;
  Object.keys(PL.S.rest).forEach(k => { if (PL.S.rest[k] === 1) PL.S.rest[k] = 0; });   // スタンドフェイズ: レストをスタンド(リバースはそのまま)
  if (PL.S.Z.deck.length) mv(PL.S.Z.deck[0], 'hand'); else toast('山札がありません(リフレッシュしてください)');
});
$('#pflip').onclick = () => {   // 山札をN枚捲る(1〜6) → 効果解決領域へ
  const n = +$('#pn').value, Z = PL.S.Z; if (!Z.deck.length) return toast('山札がありません(リフレッシュしてください)');
  act(() => { for (let i = 0; i < n && Z.deck.length; i++) mv(Z.deck[0], 'res'); });
};
$('#pres2wait').onclick = () => { const Z = PL.S.Z; if (!Z.res.length) return; act(() => { Z.wait.push(...Z.res); Z.res = []; }); };
$('#pres2deck').onclick = () => { const Z = PL.S.Z; if (!Z.res.length) return; act(() => { Z.deck.push(...Z.res); Z.res = []; }); };
$('#pmul').onclick = () => { PL.mull = PL.mull ? null : new Set(); renderPlay(); };   // マリガン: 戻す手札を選ぶ
$('#pmno').onclick = () => { PL.mull = null; renderPlay(); };
$('#pmok').onclick = () => {
  const sel = [...PL.mull]; if (!sel.length) return toast('控え室に置くカードを選んでください');
  const Z = PL.S.Z; PL.mull = null;
  act(() => {   // ヴァイスのマリガン: 選んだ手札を控え室に置き、同じ枚数を山札から引く
    Z.hand = Z.hand.filter(u => !sel.includes(u)); Z.wait.push(...sel);
    for (let i = 0; i < sel.length && Z.deck.length; i++) Z.hand.push(Z.deck.shift());
  });
  toast(`${sel.length}枚を控え室に置いて引き直しました`);
};
$('#pundo').onclick = () => { if (!PL.hist.length) return toast('これ以上戻せません'); PL.S = JSON.parse(PL.hist.pop()); PL.mull = null; renderPlay(); };
$('#pinit').onclick = () => { if (confirm('初期化して最初からやり直しますか？(山札をシャッフルして5枚引きます)')) newGame(); };

/* ---------- 起動 ---------- */
fetch('cards.json').then(r => r.json()).then(j => {
  CARDS = Array.isArray(j) ? j : (j.cards || []);
  CARDS.forEach(c => BY[c.id] = c);
  panes.forEach(p => p.build()); renderHome();
}).catch(() => {
  $('#decks').innerHTML = '<p class="empty">cards.json を読み込めません。Live Server などで開いてください。</p>';
});

// iPhoneのピンチ拡大を無効化(カード拡大はアプリ内の拡大表示を使う)
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));