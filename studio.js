/* html-draft-studio: 저절로 새로고침 + 화면 요청(✍) + 보기 단추 */
(function () {
  if (window.__studio) return; window.__studio = true;
  var P = location.pathname, KEY = 'studio:' + P, busy = false;
  var Q = function (s) { return encodeURIComponent(P); };

  // ── 보기 스타일 ──
  var css = document.createElement('style');
  css.textContent = [
    'body:not(.st-rev) del.rev,body:not(.st-rev) .rev-drop{display:none!important}',
    'body:not(.st-rev) ins.rev{text-decoration:none;background:none}',
    'body.st-rev del.rev{color:#c62828;text-decoration:line-through}',
    'body.st-rev ins.rev{color:#0d47a1;text-decoration:none;background:#e3f2fd}',
    'body.st-rev .rev-drop{opacity:.45;outline:2px dashed #c62828}',
    'body:not(.st-memo) .rev-note,body:not(.st-memo) .memo{display:none!important}',
    'body.st-memo .rev-note{display:block;font:12px/1.5 sans-serif;color:#6d4c00;background:#fff8e1;border-left:3px solid #f0b400;padding:2px 8px;margin:3px 0}',
    'body.st-memo .memo{font:12px/1.5 sans-serif;color:#37474f;background:#eceff1;border-left:3px solid #78909c;padding:3px 8px}',
    'body:not(.st-ans) .ans{display:none!important}',
    'body.st-ans .ans{color:#c62828}',
    '#st-bar{position:fixed;right:14px;bottom:14px;z-index:99999;display:flex;gap:6px;align-items:center;background:#263238;color:#fff;border-radius:22px;padding:6px 10px;font:13px sans-serif;box-shadow:0 3px 14px #0006}',
    '#st-bar label{cursor:pointer;user-select:none} #st-bar button,#st-pop button,#st-pw button{font:inherit;border:0;border-radius:14px;padding:3px 11px;cursor:pointer}',
    '#st-bar .rq{background:#ffb300;color:#3e2723;font-weight:700}',
    '#st-sel{position:absolute;z-index:99999;background:#ffb300;color:#3e2723;border:0;border-radius:12px;padding:3px 10px;font:700 13px sans-serif;cursor:pointer;box-shadow:0 2px 8px #0005}',
    '#st-pop{position:fixed;z-index:100000;left:50%;top:18%;transform:translateX(-50%);width:min(560px,92vw);background:#fff;border-radius:12px;box-shadow:0 8px 40px #0007;padding:14px;font:14px sans-serif;color:#222}',
    '#st-pop .qt{background:#fff8e1;border-left:3px solid #ffb300;padding:6px 8px;margin:6px 0;max-height:120px;overflow:auto;font-size:13px}',
    '#st-pop textarea{width:100%;box-sizing:border-box;height:110px;font:14px/1.5 sans-serif;padding:8px;border:1px solid #bbb;border-radius:8px}',
    '#st-pop .row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px} #st-pop .ok{background:#00897b;color:#fff} #st-pop .no{background:#e0e0e0}',
    '#st-pw{position:fixed;z-index:99998;right:14px;bottom:62px;width:min(420px,92vw);max-height:70vh;overflow:auto;background:#fff;border-radius:12px;box-shadow:0 6px 30px #0006;font:13px/1.5 sans-serif;color:#222;display:none}',
    '#st-pw .hd{position:sticky;top:0;background:#263238;color:#fff;padding:8px 10px;display:flex;gap:6px;align-items:center}',
    '#st-pw .it{border-bottom:1px solid #eee;padding:8px 10px;cursor:pointer} #st-pw .it:hover{background:#fafafa}',
    '#st-pw .id{font-weight:700;margin-right:6px} #st-pw .s{font-size:11px;border-radius:8px;padding:0 6px;color:#fff}',
    '#st-pw .q{color:#6d4c00;background:#fff8e1;padding:1px 4px;font-size:12px} #st-pw .rp{color:#00695c;margin-top:3px}',
    '#st-band{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:100001;background:#e07a2f;color:#fff;border-radius:18px;padding:6px 14px;font:700 13px sans-serif;display:none;cursor:pointer}',
    '.st-flash{outline:3px solid #ffb300;transition:outline .3s}'
  ].join('\n');
  document.head.appendChild(css);

  function E(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var view = JSON.parse(localStorage.getItem(KEY + ':view') || '{"rev":false,"memo":false,"ans":false}');
  function applyView() { ['rev', 'memo', 'ans'].forEach(function (k) { document.body.classList.toggle('st-' + k, !!view[k]); }); localStorage.setItem(KEY + ':view', JSON.stringify(view)); }

  // ── 아래 막대 ──
  var bar = E('div'); bar.id = 'st-bar';
  var rq = E('button', 'rq', '✍ 요청'); bar.appendChild(rq);
  [['rev', '수정 표시'], ['memo', '메모'], ['ans', '예시 답']].forEach(function (x) {
    var l = E('label'), c = E('input'); c.type = 'checkbox'; c.checked = !!view[x[0]];
    c.addEventListener('change', function () { view[x[0]] = c.checked; applyView(); });
    l.appendChild(c); l.appendChild(document.createTextNode(' ' + x[1])); bar.appendChild(l);
  });
  document.body.appendChild(bar); applyView();
  var band = E('div', '', '원고가 고쳐졌습니다 — 눌러서 새로고침'); band.id = 'st-band'; document.body.appendChild(band);
  band.onclick = reload;

  // ── 요청 자료: 혼자(로컬 서버) / 여럿이(Firestore, window.STUDIO_REMOTE) ──
  var R = window.STUDIO_REMOTE || null, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var items = [], rev = -1, filt = 'open', fb = null, me = null, unsub = null;
  function shown() { count(); if (pw.style.display === 'block') list(); }
  function pull() {
    if (R) return Promise.resolve();
    return fetch('/__req?p=' + Q(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (d.rev === rev) return; rev = d.rev; items = d.items || []; shown();
    }).catch(function () {});
  }
  function post(q) {
    if (R) return remotePost(q);
    return fetch('/__req?p=' + Q(), { method: 'POST', body: JSON.stringify(q) }).then(function (r) { return r.json(); }).then(function (j) { rev = -1; return pull().then(function () { return j; }); });
  }
  function count() { var n = items.filter(function (i) { return i.status === 'todo' || i.status === 'ask'; }).length; rq.textContent = '✍ 요청' + (n ? ' ' + n : '') + (R && !me ? ' (로그인)' : ''); }

  // Firestore (여럿이). 로그인은 이름 + 숫자 4자리(읽걷쓰 검토 의견과 같은 계정).
  function loadJs(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function fbReady() {
    if (fb) return fb;
    var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
    fb = loadJs(V + 'firebase-app-compat.js').then(function () { return loadJs(V + 'firebase-auth-compat.js'); })
      .then(function () { return loadJs(V + 'firebase-firestore-compat.js'); })
      .then(function () {
        var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(R.fb);
        var db = app.firestore(), auth = app.auth();
        auth.onAuthStateChanged(function (u) {
          me = u; if (unsub) { unsub(); unsub = null; }
          if (u) unsub = db.collection('studioReq').where('doc', '==', R.doc).onSnapshot(function (s) {
            items = s.docs.map(function (d) { var x = d.data(); return { _id: d.id, id: 'r' + x.no, no: x.no, status: x.status, time: x.created && x.created.toDate ? x.created.toDate().toLocaleString() : '', where: x.where, quote: x.quote, text: x.text, replies: x.replies || [], author: x.author, uid: x.uid }; })
              .sort(function (a, b) { return a.no - b.no; });
            shown();
          }, function () {});
          shown();
        });
        return { db: db, auth: auth };
      });
    return fb;
  }
  function hexName(n) { return Array.prototype.map.call(new TextEncoder().encode(n), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function login() {
    return fbReady().then(function (f) {
      if (me) return f;
      return new Promise(function (ok, no) {
        close(); busy = true; pop = E('div'); pop.id = 'st-pop';
        pop.appendChild(E('b', '', '처음 한 번만: 이름과 숫자 4자리'));
        pop.appendChild(E('div', '', '요청을 남기려면 들어와 주세요. 처음 쓰는 이름이면 그 숫자로 새로 등록됩니다.')).style.cssText = 'font-size:12px;color:#666;margin:4px 0 8px';
        var nm = E('input'), pin = E('input'); nm.placeholder = '이름'; pin.placeholder = '숫자 4자리'; pin.inputMode = 'numeric'; pin.maxLength = 4;
        [nm, pin].forEach(function (i) { i.style.cssText = 'width:100%;box-sizing:border-box;margin:4px 0;padding:8px;border:1px solid #bbb;border-radius:8px;font:15px sans-serif'; pop.appendChild(i); });
        var row = E('div', 'row'), x = E('button', 'no', '취소'), o = E('button', 'ok', '들어가기'); row.appendChild(x); row.appendChild(o); pop.appendChild(row); document.body.appendChild(pop); nm.focus();
        x.onclick = function () { close(); no(new Error('취소')); };
        o.onclick = function () {
          var n = nm.value.trim(), p = pin.value.trim();
          if (!n || !/^\d{4}$/.test(p)) { toast('이름과 숫자 4자리를 넣어 주세요'); return; }
          var email = 'r' + hexName(n) + '@rww-iv02.review', pw = 'rww#' + p + '#iv02';
          f.auth.signInWithEmailAndPassword(email, pw).catch(function () {
            return f.auth.createUserWithEmailAndPassword(email, pw).then(function (c) {
              return f.db.collection('reviewers').doc(c.user.uid).set({ name: n, created: firebase.firestore.FieldValue.serverTimestamp() });
            });
          }).then(function () { close(); ok(f); }).catch(function () { toast('들어가지 못했습니다 — 숫자를 확인해 주세요'); });
        };
      });
    });
  }
  function remotePost(q) {
    return login().then(function (f) {
      var col = f.db.collection('studioReq'), ts = firebase.firestore.FieldValue.serverTimestamp();
      if (q.op === 'add') {
        var no = Math.max.apply(null, [0].concat(items.map(function (i) { return i.no || 0; }))) + 1;
        return f.db.collection('reviewers').doc(me.uid).get().then(function (r) {
          return col.add({ doc: R.doc, no: no, quote: q.quote || '', where: q.where || '', text: q.text, status: 'todo', replies: [], author: (r.data() || {}).name || '', uid: me.uid, created: ts });
        });
      }
      var it = items.filter(function (i) { return i.id === q.id; })[0]; if (!it) return;
      if (q.op === 'edit') return col.doc(it._id).update({ text: q.text, updated: ts });
      if (q.op === 'del') return col.doc(it._id).delete();
      if (q.op === 'status') return col.doc(it._id).update({ status: q.status, updated: ts });
    });
  }
  if (R) fbReady();

  // ── 위치 이름 ──
  function where(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement), hs = [];
    var all = [].slice.call(document.querySelectorAll('h1,h2,h3,h4'));
    var last = {}; all.forEach(function (h) { if (el && (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING || h.contains(el))) last[h.tagName] = h; });
    ['H1', 'H2', 'H3', 'H4'].forEach(function (t) { if (last[t]) hs.push(last[t].textContent.trim().replace(/\s+/g, ' ').slice(0, 40)); });
    var blk = el && el.closest('p,li,td,th,figure,div,section');
    var b = blk ? blk.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : '';
    return hs.join(' › ') + (b ? ' › “' + b + '…”' : '');
  }

  // ── 고른 글에 ✍ 단추 ──
  var sel = E('button', '', '✍ 요청'); sel.id = 'st-sel'; sel.style.display = 'none'; document.body.appendChild(sel);
  var pick = null;
  document.addEventListener('mouseup', function (e) {
    if (e.target.closest && e.target.closest('#st-bar,#st-pop,#st-pw,#st-sel')) return;
    setTimeout(function () {
      var s = getSelection(), t = s && s.toString().trim();
      if (!t) { sel.style.display = 'none'; return; }
      var r = s.getRangeAt(0).getBoundingClientRect();
      pick = { quote: t.slice(0, 400), where: where(s.anchorNode) };
      sel.style.left = (scrollX + r.right + 4) + 'px'; sel.style.top = (scrollY + r.bottom + 4) + 'px'; sel.style.display = 'block';
    }, 10);
  });
  sel.addEventListener('mousedown', function (e) { e.preventDefault(); });
  sel.addEventListener('click', function () { sel.style.display = 'none'; form(pick); });

  // ── 요청 쓰기 창 ──
  var pop = null;
  function form(o, it) {
    if (R && !me) { login().then(function () { form(o, it); }).catch(function () {}); return; }
    close(); busy = true;
    pop = E('div'); pop.id = 'st-pop';
    pop.appendChild(E('b', '', it ? it.id + ' 고치기' : '✍ 요청 남기기'));
    if (o && o.where) pop.appendChild(E('div', '', '곳: ' + o.where)).style.cssText = 'font-size:12px;color:#666;margin-top:4px';
    if (o && o.quote) pop.appendChild(E('div', 'qt', o.quote));
    var ta = E('textarea'); ta.placeholder = '무엇을 어떻게 고칠지 적어 주세요 (Ctrl+Enter 저장)'; ta.value = it ? it.text : ''; pop.appendChild(ta);
    var row = E('div', 'row'), no = E('button', 'no', '취소'), ok = E('button', 'ok', '저장');
    row.appendChild(no); row.appendChild(ok); pop.appendChild(row); document.body.appendChild(pop); ta.focus();
    function save() {
      var t = ta.value.trim(); if (!t) return;
      (it ? post({ op: 'edit', id: it.id, text: t }) : post({ op: 'add', quote: o && o.quote || '', where: o && o.where || '원고 전체', text: t }))
        .then(function () { close(); toast('저장했습니다 — Claude에게 번호로 알려 주세요'); });
    }
    ok.onclick = save; no.onclick = close;
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); if (e.key === 'Escape') close(); });
  }
  function close() { if (pop) pop.remove(); pop = null; busy = false; }

  // ── 목록 창 ──
  var pw = E('div'); pw.id = 'st-pw'; document.body.appendChild(pw);
  rq.onclick = function () { pw.style.display = pw.style.display === 'block' ? 'none' : 'block'; if (pw.style.display === 'block') { rev = -1; pull().then(list); } };
  var COL = { todo: '#ef6c00', ask: '#6a1b9a', done: '#00897b', hold: '#757575', ok: '#2e7d32' };
  var NAME = { todo: '남음', ask: '되물음', done: '반영함', hold: '보류', ok: '확인 끝' };
  function list() {
    pw.innerHTML = '';
    var hd = E('div', 'hd'); hd.appendChild(E('b', '', '✍ 요청'));
    [['open', '남은 것'], ['done', '반영함'], ['all', '전체']].forEach(function (x) { var b = E('button', '', x[1]); b.style.background = filt === x[0] ? '#ffb300' : '#eceff1'; b.onclick = function () { filt = x[0]; list(); }; hd.appendChild(b); });
    var add = E('button', '', '+ 전체 요청'); add.onclick = function () { form({ where: '원고 전체' }); }; hd.appendChild(add);
    pw.appendChild(hd);
    items.slice().reverse().filter(function (i) { return filt === 'all' || (filt === 'open' ? (i.status === 'todo' || i.status === 'ask') : i.status === 'done'); }).forEach(function (it) {
      var d = E('div', 'it'), h = E('div');
      h.appendChild(E('span', 'id', it.id)); var s = E('span', 's', NAME[it.status] || it.status); s.style.background = COL[it.status] || '#999'; h.appendChild(s);
      if (it.author) { var au = E('span', '', ' ' + it.author); au.style.color = '#777'; h.appendChild(au); }
      d.appendChild(h);
      if (it.quote) d.appendChild(E('div', 'q', '“' + it.quote.slice(0, 80) + (it.quote.length > 80 ? '…' : '') + '”'));
      d.appendChild(E('div', '', it.text));
      (it.replies || []).forEach(function (r) { d.appendChild(E('div', 'rp', '↳ ' + r.by + ': ' + r.text)); });
      var row = E('div'); row.style.marginTop = '4px';
      if (it.status === 'todo') { var ed = E('button', '', '고치기'); ed.onclick = function (e) { e.stopPropagation(); form(it, it); }; row.appendChild(ed); var dl = E('button', '', '지우기'); dl.onclick = function (e) { e.stopPropagation(); post({ op: 'del', id: it.id }); }; row.appendChild(dl); }
      if (it.status === 'done') { var okb = E('button', '', '확인 끝'); okb.onclick = function (e) { e.stopPropagation(); post({ op: 'status', id: it.id, status: 'ok' }); }; row.appendChild(okb); var re = E('button', '', '다시 요청'); re.onclick = function (e) { e.stopPropagation(); post({ op: 'status', id: it.id, status: 'todo' }); }; row.appendChild(re); }
      d.appendChild(row);
      d.onclick = function () { go(it.quote); };
      pw.appendChild(d);
    });
  }
  function go(q) {
    if (!q) return; var key = q.replace(/\s+/g, ' ').slice(0, 24);
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (n.parentElement.closest('#st-pw,#st-pop,#st-bar,script,style,del')) continue;
      if (n.textContent.replace(/\s+/g, ' ').indexOf(key) >= 0) { var el = n.parentElement; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('st-flash'); setTimeout(function () { el.classList.remove('st-flash'); }, 1600); return; }
    }
    toast('원고에서 그 글을 찾지 못했습니다(이미 고쳐졌을 수 있음)');
  }
  var tt = E('div'); tt.style.cssText = 'position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:100002;background:#00695c;color:#fff;padding:6px 14px;border-radius:16px;font:13px sans-serif;display:none'; document.body.appendChild(tt);
  function toast(t) { tt.textContent = t; tt.style.display = 'block'; clearTimeout(tt.t); tt.t = setTimeout(function () { tt.style.display = 'none'; }, 2200); }

  // ── 저절로 새로고침(보던 자리 유지) ──
  var y = sessionStorage.getItem(KEY + ':y');
  if (y !== null) { sessionStorage.removeItem(KEY + ':y'); var gy = function () { scrollTo(0, +y); }; addEventListener('load', function () { gy(); setTimeout(gy, 300); }); gy(); }
  var nextUrl = null;
  function reload() { sessionStorage.setItem(KEY + ':y', scrollY); if (nextUrl) location.replace(nextUrl); else location.reload(); }
  function changed() { if (busy) band.style.display = 'block'; else reload(); }
  if (LOCAL) {   // 내 컴퓨터: 파일 시각을 물어봄
    var t0 = null;
    var chk = function () {
      fetch('/__lr?p=' + Q(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        if (t0 === null) t0 = d.t; else if (d.t !== t0) changed();
      }).catch(function () {});
    };
    setInterval(function () { if (!document.hidden) chk(); }, 1200);
    addEventListener('focus', chk); chk();
  } else if (R) {   // 공유 주소: 새 판이 올라오면(studioVer) 배포가 끝날 때까지 기다렸다 새로고침
    var mv = document.querySelector('meta[name="studio-ver"]'), cur = mv ? mv.content : '', waiting = null;
    fbReady().then(function (f) {
      f.db.collection('studioVer').doc(R.doc).onSnapshot(function (s) {
        var v = s.exists && s.data().v; if (!v || v === cur || waiting === v) return; waiting = v;
        band.textContent = '새 판을 올리는 중… 곧 저절로 새로 고칩니다'; band.style.display = 'block';
        var n = 0, poll = function () {
          fetch(location.pathname + '?v=' + encodeURIComponent(v) + '&n=' + (n++), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
            if (t.indexOf('content="' + v + '"') >= 0) { cur = v; nextUrl = location.pathname + '?v=' + encodeURIComponent(v); band.textContent = '원고가 고쳐졌습니다 — 눌러서 새로고침'; changed(); }
            else if (n < 30) setTimeout(poll, 10000);
          }).catch(function () { if (n < 30) setTimeout(poll, 10000); });
        };
        poll();
      }, function () {});
    });
  }
  if (!R) { setInterval(function () { if (!document.hidden) pull(); }, 4000); addEventListener('focus', pull); pull(); }
})();
