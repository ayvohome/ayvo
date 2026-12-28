/* =====================================================================
   Admin-Menü der Ayvo-Website (/admin)
   Anmelden, Texte bearbeiten, Warteliste, Support, Rechtstexte,
   Einstellungen, Zugänge, Protokoll und Sicherung.
   Der Browser zeigt nur an. Was erlaubt ist, entscheidet der Server.
   ===================================================================== */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var S = { user: null, csrf: '', can: {}, schema: null, content: null, view: '' };

  /* ---------- Helfer ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  var ICONS = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    text: '<path d="M4 6h16M4 12h10M4 18h13"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4" height="6" rx="1.5"/><rect x="17" y="13.5" width="4" height="6" rx="1.5"/><path d="M19 19.5a3 3 0 0 1-3 2.5h-3"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    out: '<path d="M15 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 19 20h-4"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6H10"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', power: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>'
  };
  function ic(nameOrPath, cls) {
    var t = document.createElement('template');
    var p = ICONS[nameOrPath] || (S.schema && S.schema.icons[nameOrPath]) || nameOrPath || '';
    t.innerHTML = '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    return t.content.firstChild;
  }
  var fmt = function (iso, withTime) {
    if (!iso) return '–';
    var d = new Date(iso);
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + (withTime === false ? '' : ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
  };

  function api(method, url, body) {
    var opt = { method: method, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' };
    if (method !== 'GET') opt.headers['X-CSRF'] = S.csrf;
    if (body !== undefined) opt.body = JSON.stringify(body);
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && url !== '/api/admin/login' && url !== '/api/admin/me') { login('Deine Sitzung ist abgelaufen. Bitte melde dich neu an.'); throw new Error('abgemeldet'); }
        if (d && d.mustChangePassword) { passwordScreen(true); throw new Error(d.error); }
        if (!r.ok) throw new Error((d && d.error) || 'Fehler ' + r.status);
        return d;
      });
    }, function () { throw new Error('Keine Verbindung zum Server.'); });
  }
  var toastTimer;
  function toast(msg, err) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var t = h('div', { class: 'toast' + (err ? ' err' : ''), role: 'status', text: msg });
    document.body.appendChild(t); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, err ? 6000 : 3200);
  }
  function modal(title, text, buttons, extra) {
    return new Promise(function (resolve) {
      var last = document.activeElement;
      var close = function (v) { m.remove(); document.removeEventListener('keydown', esc); if (last && last.focus) last.focus(); resolve(v); };
      var esc = function (e) { if (e.key === 'Escape') close(false); };
      var row = h('div', { class: 'row' }, buttons.map(function (b) { return h('button', { class: 'btn btn-sm ' + (b.cls || 'btn-ghost'), type: 'button', onclick: function () { close(b.value); } }, b.label); }));
      var m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mt', onclick: function (e) { if (e.target === m) close(false); } },
        h('div', { class: 'modal-card' }, h('h2', { id: 'mt', text: title }), text ? h('p', { text: text }) : null, extra || null, row));
      document.body.appendChild(m); document.addEventListener('keydown', esc);
      var btns = row.querySelectorAll('button'); btns[btns.length - 1].focus();
    });
  }
  var ask = function (title, text, ok, danger) { return modal(title, text, [{ label: 'Abbrechen', value: false }, { label: ok || 'OK', value: true, cls: danger ? 'btn-danger' : 'btn-primary' }]); };
  function showStartPassword(name, pw) {
    return modal('Start-Passwort für ' + name, 'Gib es der Person über einen sicheren Weg. Es wird nur jetzt angezeigt. Beim ersten Login muss sie ein eigenes wählen.',
      [{ label: 'Verstanden', value: true, cls: 'btn-primary' }], h('code', { class: 'code', text: pw }));
  }
  function busy(btn, on) { if (btn) btn.disabled = on; }

  /* ---------- Formular-Felder aus dem Schema ---------- */
  function fieldEl(f, val) {
    var lab = function (ctrl, inline) { return h('label', { class: 'field' }, h('span', { text: f.label }), f.help ? h('small', { text: f.help }) : null, ctrl); };
    if (f.type === 'bool') {
      var cb = h('input', { type: 'checkbox', class: 'switch', checked: !!val });
      return { el: h('div', { class: 'field' }, h('label', { class: 'bool' }, cb, f.label), f.help ? h('small', { text: f.help }) : null), read: function () { return cb.checked; } };
    }
    if (f.type === 'number') { var n = h('input', { type: 'number', min: f.min, max: f.max, value: val == null ? '' : val, inputmode: 'numeric' }); return { el: lab(n), read: function () { return Number(n.value); } }; }
    if (f.type === 'select') {
      var sel = h('select', null, f.options.map(function (o) { return h('option', { value: o[0], selected: o[0] === val ? 'selected' : null, text: o[1] }); }));
      sel.value = val || f.options[0][0];
      return { el: lab(sel), read: function () { return sel.value; } };
    }
    if (f.type === 'icon') {
      var cur = val || 'home';
      var pick = h('div', { class: 'icon-pick', role: 'group', 'aria-label': f.label });
      Object.keys(S.schema.icons).forEach(function (name) {
        var b = h('button', { type: 'button', 'aria-pressed': String(name === cur), title: name, 'aria-label': name, onclick: function () {
          cur = name; pick.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        } }, ic(name));
        pick.appendChild(b);
      });
      return { el: h('div', { class: 'field' }, h('span', { text: f.label }), pick), read: function () { return cur; } };
    }
    if (f.type === 'list') return listEl(f, val || []);
    var input = f.type === 'area' ? h('textarea', { rows: 3, maxlength: f.max }) : h('input', { maxlength: f.max, type: f.email ? 'email' : f.url ? 'url' : 'text' });
    input.value = val == null ? '' : val;
    return { el: lab(input), read: function () { return input.value; } };
  }
  function listEl(f, items) {
    var rows = [];
    var wrap = h('div', { class: 'list-ed' });
    var addBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: function () { if (rows.length >= f.max) return toast('Höchstens ' + f.max + ' Einträge.', true); push({}); draw(); } }, ic('plus', 'ic ic-sm'), 'Eintrag hinzufügen');
    function push(v) { var fs = {}; var box = h('div', { class: 'fields' }); Object.keys(f.fields).forEach(function (k) { fs[k] = fieldEl(f.fields[k], v[k]); box.appendChild(fs[k].el); }); rows.push({ fs: fs, box: box }); }
    function move(i, d) { var j = i + d; if (j < 0 || j >= rows.length) return; var t = rows[i]; rows[i] = rows[j]; rows[j] = t; draw(); }
    function draw() {
      wrap.textContent = '';
      rows.forEach(function (r, i) {
        wrap.appendChild(h('div', { class: 'list-item' },
          h('div', { class: 'list-head' }, h('b', { text: (i + 1) + '.' }),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Nach oben', onclick: function () { move(i, -1); } }, ic('up')),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Nach unten', onclick: function () { move(i, 1); } }, ic('down')),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Entfernen', onclick: function () { rows.splice(i, 1); draw(); } }, ic('x'))),
          r.box));
      });
      wrap.appendChild(addBtn);
    }
    items.forEach(push); draw();
    return { el: h('div', { class: 'field' }, h('span', { text: f.label + ' (höchstens ' + f.max + ')' }), wrap),
      read: function () { return rows.map(function (r) { var o = {}; Object.keys(r.fs).forEach(function (k) { o[k] = r.fs[k].read(); }); return o; }); } };
  }
  function groupForm(group, value, onSave, onReset) {
    var fs = {}; var box = h('div', { class: 'fields' });
    Object.keys(group.fields).forEach(function (k) { fs[k] = fieldEl(group.fields[k], value[k]); box.appendChild(fs[k].el); });
    var msg = h('p', { class: 'form-msg', role: 'status' });
    var save = h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Speichern');
    var form = h('form', { class: 'box', onsubmit: function (e) {
      e.preventDefault(); var v = {}; Object.keys(fs).forEach(function (k) { v[k] = fs[k].read(); });
      busy(save, true); msg.textContent = ''; msg.className = 'form-msg';
      onSave(v).then(function () { msg.textContent = 'Gespeichert.'; msg.className = 'form-msg ok'; toast('Gespeichert.'); })
        .catch(function (err) { msg.textContent = err.message; msg.className = 'form-msg err'; }).then(function () { busy(save, false); });
    } }, h('h2', { text: group.label }), group.help ? h('p', { class: 'hint', text: group.help }) : null, box,
      h('div', { class: 'save-bar' }, save, onReset ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: onReset }, 'Auf Standard zurücksetzen') : null, msg));
    return form;
  }

  /* ---------- Anmelden ---------- */
  function login(note) {
    S.user = null;
    var user = h('input', { name: 'username', autocomplete: 'username', autocapitalize: 'none' });
    var pw = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true });
    var msg = h('p', { class: 'form-msg err', role: 'alert', text: note || '' });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Anmelden');
    app.textContent = '';
    app.appendChild(h('main', { class: 'login' }, h('div', { class: 'login-card' },
      h('span', { class: 'sticker' }, h('img', { src: '/assets/geist.svg', alt: '', width: 60, height: 54 })),
      h('div', { class: 'login-brand' }, h('img', { class: 'logo logo-on-dark', src: '/assets/logo-hell.svg', alt: 'Ayvo' }), h('img', { class: 'logo logo-on-light', src: '/assets/logo.svg', alt: 'Ayvo' }), h('span', { class: 'tag', text: 'ADMIN' })),
      h('h1', { text: 'Website-Admin' }), h('p', { class: 'lead', text: 'Melde dich an, um die Website zu verwalten.' }),
      h('form', { class: 'form', onsubmit: function (e) {
        e.preventDefault(); busy(btn, true); msg.textContent = '';
        api('POST', '/api/admin/login', { username: user.value, password: pw.value }).then(function (d) { S.csrf = d.csrf; boot(); })
          .catch(function (err) { msg.textContent = err.message; pw.select(); }).then(function () { busy(btn, false); });
      } },
        h('label', { class: 'field' }, h('span', null, 'Benutzername ', h('small', { text: 'Inhaber lassen das Feld leer' })), user),
        h('label', { class: 'field' }, h('span', { text: 'Passwort' }), pw), btn, msg),
      h('a', { class: 'back', href: '/' }, '← Zur Website'))));
    pw.focus();
  }

  function passwordScreen(forced) {
    var cur = h('input', { type: 'password', autocomplete: 'current-password', required: true });
    var nx = h('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: 10 });
    var nx2 = h('input', { type: 'password', autocomplete: 'new-password', required: true });
    var msg = h('p', { class: 'form-msg', role: 'status' });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Passwort speichern');
    var form = h('form', { class: 'form', onsubmit: function (e) {
      e.preventDefault();
      if (nx.value !== nx2.value) { msg.textContent = 'Die beiden neuen Passwörter sind nicht gleich.'; msg.className = 'form-msg err'; return; }
      busy(btn, true);
      api('POST', '/api/admin/password', { current: cur.value, next: nx.value }).then(function () { toast('Passwort geändert.'); if (forced) boot(); else { cur.value = nx.value = nx2.value = ''; msg.textContent = 'Gespeichert.'; msg.className = 'form-msg ok'; } })
        .catch(function (err) { msg.textContent = err.message; msg.className = 'form-msg err'; }).then(function () { busy(btn, false); });
    } }, h('label', { class: 'field' }, h('span', { text: forced ? 'Start-Passwort' : 'Aktuelles Passwort' }), cur),
      h('label', { class: 'field' }, h('span', null, 'Neues Passwort ', h('small', { text: 'mind. 10 Zeichen, 3 von: klein, groß, Zahl, Sonderzeichen' })), nx),
      h('label', { class: 'field' }, h('span', { text: 'Neues Passwort wiederholen' }), nx2), h('div', { class: 'form-foot' }, btn, msg));
    if (!forced) return form;
    app.textContent = '';
    app.appendChild(h('main', { class: 'login' }, h('div', { class: 'login-card' },
      h('span', { class: 'sticker t2' }, ic('shield')), h('h1', { text: 'Eigenes Passwort' }),
      h('p', { class: 'lead', text: 'Bevor es losgeht: Bitte lege ein eigenes Passwort fest. Das Start-Passwort gilt dann nicht mehr.' }), form)));
    cur.focus();
  }

  /* ---------- Rahmen ---------- */
  var NAV = [
    ['uebersicht', 'Übersicht', 'grid', null], ['texte', 'Texte & Seiten', 'text', 'content'], ['warteliste', 'Warteliste', 'mail', 'waitlist'],
    ['support', 'Support', 'headset', 'support'], ['recht', 'Rechtstexte', 'shield', 'legal'], ['einstellungen', 'Einstellungen', 'gear', 'settings'],
    ['zugaenge', 'Zugänge', 'users', 'users'], ['protokoll', 'Protokoll & Sicherung', 'list', 'audit'], ['konto', 'Mein Konto', 'user', null]
  ];
  var mainEl, sideEl, scrim;
  function shell() {
    app.textContent = '';
    var navs = NAV.filter(function (n) { return !n[3] || S.can[n[3]]; }).map(function (n) {
      return h('a', { class: 'nav', href: '#' + n[0], 'data-v': n[0] }, ic(n[2]), n[1], n[0] === 'support' ? h('span', { class: 'badge', 'data-open': '', hidden: true }) : null);
    });
    sideEl = h('aside', { class: 'side', 'aria-label': 'Admin-Menü' },
      h('a', { class: 'side-brand', href: '#uebersicht' }, h('img', { class: 'logo logo-on-dark', src: '/assets/logo-hell.svg', alt: 'Ayvo' }), h('img', { class: 'logo logo-on-light', src: '/assets/logo.svg', alt: 'Ayvo' }), h('span', { class: 'tag', text: 'ADMIN' })),
      navs,
      h('div', { class: 'side-foot' },
        h('a', { class: 'nav', href: '/', target: '_blank', rel: 'noopener' }, ic('ext'), 'Website ansehen'),
        h('a', { class: 'nav', href: '#', onclick: function (e) { e.preventDefault(); var t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('ayvo.theme', t); } catch (x) { } } }, ic('sun'), 'Hell / Dunkel'),
        h('a', { class: 'nav', href: '#', onclick: function (e) { e.preventDefault(); api('POST', '/api/admin/logout', {}).catch(function () { }).then(function () { login(); }); } }, ic('out'), 'Abmelden'),
        h('div', { class: 'who' }, h('span', { class: 'avatar', text: S.user.username.slice(0, 1).toUpperCase() }), h('div', null, h('b', { text: S.user.username }), h('span', { text: S.user.roleLabel })))));
    mainEl = h('main', { class: 'main', id: 'main', tabindex: '-1' });
    var burger = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Menü öffnen', onclick: function () { openSide(true); } }, ic('menu'));
    app.appendChild(h('div', { class: 'shell' }, sideEl, h('div', null,
      h('div', { class: 'mob-bar' }, h('img', { class: 'logo logo-on-dark', src: '/assets/logo-hell.svg', alt: 'Ayvo' }), h('img', { class: 'logo logo-on-light', src: '/assets/logo.svg', alt: 'Ayvo' }), burger), mainEl)));
    sideEl.addEventListener('click', function (e) { if (e.target.closest('a.nav')) openSide(false); });
  }
  function openSide(on) {
    sideEl.classList.toggle('open', on);
    if (on) { scrim = h('div', { class: 'scrim', onclick: function () { openSide(false); } }); document.body.appendChild(scrim); }
    else if (scrim) { scrim.remove(); scrim = null; }
  }
  function top(title, sub, tools) { return h('div', { class: 'top' }, h('div', null, h('h1', { text: title }), sub ? h('p', { text: sub }) : null), tools ? h('div', { class: 'top-tools' }, tools) : null); }
  function route() {
    var parts = (location.hash.slice(1) || 'uebersicht').split('/');
    var v = parts[0]; var nav = NAV.find(function (n) { return n[0] === v; });
    if (!nav || (nav[3] && !S.can[nav[3]])) { v = 'uebersicht'; }
    S.view = v;
    sideEl.querySelectorAll('a.nav[data-v]').forEach(function (a) { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    mainEl.textContent = '';
    ({ uebersicht: vOverview, texte: vTexts, warteliste: vWaitlist, support: vSupport, recht: vLegal, einstellungen: vSettings, zugaenge: vUsers, protokoll: vAudit, konto: vAccount })[v](parts[1]);
    document.title = nav ? nav[1] + ' · Ayvo Admin' : 'Ayvo Admin';
  }
  function fail(err) { if (err.message !== 'abgemeldet') { mainEl.appendChild(h('div', { class: 'box' }, h('p', { class: 'form-msg err', text: err.message }))); } }
  function updateBadge(n) { var b = document.querySelector('[data-open]'); if (b) { b.textContent = n; b.hidden = !n; } }

  /* ---------- Übersicht ---------- */
  function vOverview() {
    mainEl.appendChild(top('Hallo ' + S.user.username + '.', 'Das passiert gerade auf ayvo-home.eu.'));
    api('GET', '/api/admin/overview').then(function (d) {
      updateBadge(d.support.open);
      var tiles = [];
      if (d.waitlist) {
        tiles.push(h('div', { class: 'box stat' }, ic('mail'), h('strong', { text: d.waitlist.confirmed }), h('span', { text: 'auf der Warteliste (bestätigt)' })));
        tiles.push(h('div', { class: 'box stat' }, ic('clock'), h('strong', { text: d.waitlist.pending }), h('span', { text: 'warten auf Bestätigung' })));
      }
      tiles.push(h('a', { class: 'box stat', href: '#support' }, ic('headset'), h('strong', { text: d.support.open }), h('span', { text: 'offene Support-Anfragen' })));
      tiles.push(h('div', { class: 'box stat' }, ic(d.mail.active ? 'check' : 'power'), h('strong', { text: d.mail.active ? 'An' : 'Aus' }), h('span', { text: d.mail.active ? 'Mail-Versand über ' + (d.mail.via === 'resend' ? 'Resend' : 'EmailJS') : 'Mail-Versand ist nicht eingerichtet' })));
      mainEl.appendChild(h('div', { class: 'grid g4' }, tiles));
      var warn = [];
      if (!d.mail.active) warn.push(h('p', null, 'Ohne Mail-Versand bekommen neue Einträge keine Bestätigungsmail und bleiben unbestätigt. ', S.can.settings ? h('a', { href: '#einstellungen' }, 'Jetzt einrichten') : null));
      if (d.maintenance) warn.push(h('p', null, 'Der Wartungsmodus ist AN. Besucher sehen nur die Wartungsseite.'));
      if (warn.length) mainEl.appendChild(h('div', { class: 'box', id: 'warn' }, h('h2', { text: 'Bitte beachten' }), warn));
      var row = h('div', { class: 'grid g2' });
      if (d.waitlist) {
        var max = Math.max.apply(null, d.waitlist.days.map(function (x) { return x.count; }).concat([1]));
        var bars = h('div', { class: 'bars', role: 'img', 'aria-label': 'Bestätigte Einträge der letzten 14 Tage' });
        d.waitlist.days.forEach(function (x) { var i = h('i', { title: x.day + ': ' + x.count }); i.style.setProperty('--h', Math.max(3, Math.round(x.count / max * 120)) + 'px'); bars.appendChild(i); });
        row.appendChild(h('div', { class: 'box' }, h('h2', { text: 'Neue Einträge' }), h('p', { class: 'hint', text: 'Bestätigte Einträge der letzten 14 Tage' }), bars,
          h('div', { class: 'bars-x' }, h('span', { text: fmt(d.waitlist.days[0].day, false) }), h('span', { text: 'heute' }))));
      }
      var latest = h('div', { class: 'box' }, h('h2', { text: 'Neueste Support-Anfragen' }));
      if (!d.latest.length) latest.appendChild(h('p', { class: 'hint', text: 'Noch keine Anfragen.' }));
      d.latest.forEach(function (t) { latest.appendChild(h('a', { class: 'ticket', href: '#support/' + t.id }, h('span', { class: 't1' }, t.number + ' · ' + t.topic, stEl(t.status)), h('b', { text: t.subject }))); });
      row.appendChild(latest);
      mainEl.appendChild(h('div', { class: 'grid' }, row));
      if (S.can.settings) {
        var forms = d.forms; var m = d.maintenance;
        var quick = function (label, on, fn) { var cb = h('input', { type: 'checkbox', class: 'switch', checked: on, onchange: function () { fn(cb.checked).then(function () { toast('Gespeichert.'); }).catch(function (e) { cb.checked = !cb.checked; toast(e.message, true); }); } }); return h('label', { class: 'bool' }, cb, label); };
        mainEl.appendChild(h('div', { class: 'box' }, h('h2', { text: 'Schnell-Schalter' }), h('div', { class: 'row' },
          quick('Warteliste offen', forms.waitlistOpen, function (v) { forms.waitlistOpen = v; return api('PUT', '/api/admin/settings', { group: 'forms', value: forms }); }),
          quick('Support-Formular offen', forms.supportOpen, function (v) { forms.supportOpen = v; return api('PUT', '/api/admin/settings', { group: 'forms', value: forms }); }),
          quick('Wartungsmodus', m, function (v) { return api('GET', '/api/admin/settings').then(function (s) { var x = s.settings.maintenance; x.on = v; return api('PUT', '/api/admin/settings', { group: 'maintenance', value: x }); }); }))));
      }
      mainEl.querySelectorAll('.grid').forEach(function (g) { g.classList.add('gap-b'); });
    }).catch(fail);
  }
  function stEl(s) { return h('span', { class: 'st ' + (s === 'erledigt' ? 'st-ok' : s === 'in Arbeit' ? 'st-info' : 'st-warn'), text: s }); }

  /* ---------- Texte ---------- */
  function vTexts(groupKey) {
    var groups = S.schema.content; var keys = Object.keys(groups);
    var key = keys.indexOf(groupKey) >= 0 ? groupKey : keys[2];
    mainEl.appendChild(top('Texte & Seiten', 'Alles, was Besucher lesen. Nach dem Speichern sofort live.',
      h('a', { class: 'btn btn-ghost btn-sm', href: '/', target: '_blank', rel: 'noopener' }, ic('ext', 'ic ic-sm'), 'Website ansehen')));
    var list = h('nav', { class: 'ed-list', 'aria-label': 'Bereiche' }, keys.map(function (k) {
      return h('button', { type: 'button', 'aria-current': String(k === key), onclick: function () { location.hash = 'texte/' + k; } }, groups[k].label);
    }));
    var right = h('div');
    mainEl.appendChild(h('div', { class: 'ed' }, list, right));
    api('GET', '/api/admin/content').then(function (d) {
      S.content = d.content;
      right.appendChild(groupForm(groups[key], d.content[key] || {},
        function (v) { return api('PUT', '/api/admin/content', { group: key, value: v }).then(function (r) { S.content[key] = r.value; }); },
        function () { ask('Auf Standard zurücksetzen?', 'Die Texte in „' + groups[key].label + '“ werden durch die ursprünglichen ersetzt.', 'Zurücksetzen', true).then(function (ok) { if (ok) api('POST', '/api/admin/content/reset', { group: key }).then(function () { toast('Zurückgesetzt.'); route(); }).catch(function (e) { toast(e.message, true); }); }); }));
    }).catch(fail);
  }

  /* ---------- Warteliste ---------- */
  function vWaitlist() {
    var filter = 'alle', q = '';
    mainEl.appendChild(top('Warteliste', 'Wer sich für den Start eingetragen hat. Nur bestätigte Adressen dürfen Mails bekommen.',
      [h('a', { class: 'btn btn-primary btn-sm', href: '/api/admin/waitlist.csv', download: '' }, 'Bestätigte als CSV'), h('a', { class: 'btn btn-ghost btn-sm', href: '/api/admin/waitlist.csv?alle=1', download: '' }, 'Alle als CSV')]));
    var search = h('input', { type: 'search', placeholder: 'E-Mail oder Name suchen', 'aria-label': 'Suchen', oninput: function () { q = search.value.toLowerCase(); draw(); } });
    var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, [['alle', 'Alle'], ['confirmed', 'Bestätigt'], ['pending', 'Offen']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': String(o[0] === filter), onclick: function (e) { filter = o[0]; seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); draw(); } }, o[1]);
    }));
    var info = h('p', { class: 'hint' });
    var resendBox = h('div');
    var wrap = h('div', { class: 'tbl-wrap' });
    mainEl.appendChild(resendBox);
    mainEl.appendChild(h('div', { class: 'box' }, h('div', { class: 'tools' }, h('label', { class: 'field' }, search), seg), info, wrap));
    var all = [];
    function draw() {
      var rows = all.filter(function (e) { return (filter === 'alle' || e.status === filter) && (!q || (e.email + ' ' + e.firstName).toLowerCase().indexOf(q) >= 0); });
      info.textContent = rows.length + ' von ' + all.length + ' Einträgen. Offene Einträge ohne Bestätigung werden 14 Tage nach der Bestätigungsmail automatisch gelöscht.';
      var waiting = all.filter(function (e) { return e.mailPending; }).length;
      resendBox.textContent = '';
      if (waiting) {
        var rb = h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function () {
          busy(rb, true);
          api('POST', '/api/admin/waitlist/resend', {}).then(function (r) { toast(r.sent + ' Bestätigungsmails gesendet' + (r.failed ? ', ' + r.failed + ' fehlgeschlagen' : '') + '.', !!r.failed); return api('GET', '/api/admin/waitlist'); })
            .then(function (d) { all = d.entries; draw(); }).catch(function (e) { toast(e.message, true); }).then(function () { busy(rb, false); });
        } }, 'Bestätigungsmails jetzt senden');
        resendBox.appendChild(h('div', { class: 'box', id: 'warn' }, h('h2', { text: waiting + ' ' + (waiting === 1 ? 'Eintrag wartet' : 'Einträge warten') + ' auf die Bestätigungsmail' }),
          h('p', { class: 'hint', text: 'Diese Leute haben sich eingetragen, als der Mail-Versand noch aus war. Sobald der Versand läuft, kannst du ihnen die Mail nachschicken.' }), rb));
      }
      wrap.textContent = '';
      if (!rows.length) { wrap.appendChild(h('p', { class: 'empty', text: all.length ? 'Nichts gefunden.' : 'Noch niemand eingetragen.' })); return; }
      wrap.appendChild(h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['E-Mail', 'Vorname', 'Status', 'Eingetragen', 'Bestätigt', ''].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', null, rows.map(function (e) {
          return h('tr', null, h('td', { class: 'mono', text: e.email }), h('td', { text: e.firstName || '–' }),
            h('td', null, h('span', { class: 'st ' + (e.status === 'confirmed' ? 'st-ok' : 'st-warn'), text: e.status === 'confirmed' ? 'bestätigt' : e.mailPending ? 'Mail fehlt noch' : 'offen' })),
            h('td', { text: fmt(e.createdAt) }), h('td', { text: fmt(e.confirmedAt) }),
            h('td', null, h('button', { class: 'linkbtn', type: 'button', onclick: function () {
              ask('Eintrag löschen?', e.email + ' wird endgültig von der Warteliste gelöscht.', 'Löschen', true).then(function (ok) {
                if (ok) api('DELETE', '/api/admin/waitlist/' + e.id).then(function () { all = all.filter(function (x) { return x.id !== e.id; }); draw(); toast('Gelöscht.'); }).catch(function (er) { toast(er.message, true); });
              });
            } }, 'Löschen')));
        }))));
    }
    api('GET', '/api/admin/waitlist').then(function (d) { all = d.entries; draw(); }).catch(fail);
  }

  /* ---------- Support ---------- */
  function vSupport(openId) {
    mainEl.appendChild(top('Support', 'Anfragen aus dem Formular auf /support. Antworten gehen per Mail an die Person.'));
    var listEl = h('div', { class: 'tickets' }), detail = h('div', { class: 'box' }, h('p', { class: 'hint', text: 'Wähle links eine Anfrage aus.' }));
    var filter = 'aktiv';
    var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, [['aktiv', 'Offen + in Arbeit'], ['erledigt', 'Erledigt'], ['alle', 'Alle']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': String(o[0] === filter), onclick: function (e) { filter = o[0]; seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); drawList(); } }, o[1]);
    }));
    mainEl.appendChild(h('div', { class: 'tools' }, seg));
    mainEl.appendChild(h('div', { class: 'inbox' }, listEl, detail));
    var all = [], mailActive = false, cur = openId;
    function drawList() {
      listEl.textContent = '';
      var rows = all.filter(function (t) { return filter === 'alle' || (filter === 'erledigt' ? t.status === 'erledigt' : t.status !== 'erledigt'); });
      if (!rows.length) listEl.appendChild(h('div', { class: 'box empty', text: all.length ? 'Hier ist nichts.' : 'Noch keine Anfragen.' }));
      rows.forEach(function (t) {
        listEl.appendChild(h('button', { type: 'button', class: 'ticket', 'aria-current': String(t.id === cur), onclick: function () { cur = t.id; history.replaceState(null, '', '#support/' + t.id); drawList(); drawDetail(); } },
          h('span', { class: 't1' }, t.number + ' · ' + fmt(t.createdAt), stEl(t.status)), h('b', { text: t.subject }), h('span', { class: 'hint', text: t.name + ' · ' + t.topic })));
      });
      updateBadge(all.filter(function (t) { return t.status === 'offen'; }).length);
    }
    function replace(t) { all = all.map(function (x) { return x.id === t.id ? t : x; }); drawList(); drawDetail(); }
    function drawDetail() {
      var t = all.find(function (x) { return x.id === cur; });
      detail.textContent = '';
      if (!t) { detail.appendChild(h('p', { class: 'hint', text: 'Wähle links eine Anfrage aus.' })); return; }
      var status = h('select', { 'aria-label': 'Status', onchange: function () { api('PATCH', '/api/admin/support/' + t.id, { status: status.value }).then(function (r) { replace(r.ticket); toast('Status geändert.'); }).catch(function (e) { toast(e.message, true); }); } },
        S.schema.statuses.map(function (s) { return h('option', { value: s, text: s }); }));
      status.value = t.status;
      var thread = h('div', { class: 'thread' });
      t.replies.concat(t.notes.map(function (n) { n.note = true; return n; })).sort(function (a, b) { return a.at.localeCompare(b.at); }).forEach(function (r) {
        thread.appendChild(h('div', { class: 'bubble' + (r.note ? ' note' : '') }, h('small', { text: (r.note ? 'Interne Notiz von ' : 'Antwort von ') + r.by + ' · ' + fmt(r.at) }), r.text));
      });
      var reply = h('textarea', { rows: 5, placeholder: 'Deine Antwort an ' + t.name + ' …' });
      var sendBtn = h('button', { class: 'btn btn-primary btn-sm', type: 'button', disabled: !mailActive, onclick: function () {
        if (reply.value.trim().length < 2) return toast('Bitte erst eine Antwort schreiben.', true);
        busy(sendBtn, true);
        api('POST', '/api/admin/support/' + t.id + '/reply', { text: reply.value }).then(function (r) { replace(r.ticket); toast('Antwort gesendet.'); }).catch(function (e) { toast(e.message, true); }).then(function () { busy(sendBtn, false); });
      } }, 'Per Mail senden');
      var mailto = 'mailto:' + encodeURIComponent(t.email) + '?subject=' + encodeURIComponent('Re: ' + t.subject + ' [' + t.number + ']') + '&body=' + encodeURIComponent('Hallo ' + t.name + ',\n\n\n\nDein Ayvo-Team\n\n--- Deine Nachricht ---\n' + t.message);
      var noteBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: function () {
        if (!reply.value.trim()) return toast('Bitte erst einen Text schreiben.', true);
        api('POST', '/api/admin/support/' + t.id + '/note', { text: reply.value }).then(function (r) { replace(r.ticket); toast('Notiz gespeichert.'); }).catch(function (e) { toast(e.message, true); });
      } }, 'Als interne Notiz');
      detail.appendChild(h('div', { class: 'row' }, h('h2', { text: t.subject }), h('span', { class: 'spacer' }), h('label', { class: 'field' }, status)));
      detail.appendChild(h('dl', { class: 'meta' }, h('dt', { text: 'Nummer' }), h('dd', { text: t.number }), h('dt', { text: 'Von' }), h('dd', { text: t.name }),
        h('dt', { text: 'E-Mail' }), h('dd', null, h('a', { href: 'mailto:' + t.email, text: t.email })), h('dt', { text: 'Thema' }), h('dd', { text: t.topic }), h('dt', { text: 'Eingang' }), h('dd', { text: fmt(t.createdAt) })));
      detail.appendChild(h('div', { class: 'msgbox', text: t.message }));
      detail.appendChild(thread);
      detail.appendChild(h('label', { class: 'field' }, h('span', { text: 'Antworten' }), reply));
      if (!mailActive) detail.appendChild(h('p', { class: 'hint', text: 'Der Mail-Versand ist aus. Antworte über „In Mail-Programm öffnen“ oder richte den Versand unter Einstellungen ein.' }));
      detail.appendChild(h('div', { class: 'row' }, sendBtn, h('a', { class: 'btn btn-ghost btn-sm', href: mailto }, 'In Mail-Programm öffnen'), noteBtn, h('span', { class: 'spacer' }),
        S.can.waitlist ? h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: function () {
          ask('Anfrage löschen?', t.number + ' und der ganze Verlauf werden endgültig gelöscht.', 'Löschen', true).then(function (ok) {
            if (ok) api('DELETE', '/api/admin/support/' + t.id).then(function () { all = all.filter(function (x) { return x.id !== t.id; }); cur = null; drawList(); drawDetail(); toast('Gelöscht.'); }).catch(function (e) { toast(e.message, true); });
          });
        } }, 'Löschen') : null));
    }
    api('GET', '/api/admin/support').then(function (d) { all = d.tickets; mailActive = d.mailActive; if (cur && !all.some(function (t) { return t.id === cur; })) cur = null; if (cur && all.find(function (t) { return t.id === cur; }).status === 'erledigt') { filter = 'alle'; seg.querySelectorAll('button')[2].click(); } drawList(); drawDetail(); }).catch(fail);
  }

  /* ---------- Rechtstexte ---------- */
  function vLegal(key) {
    var titles = S.schema.legalTitles; key = titles[key] ? key : 'impressum';
    mainEl.appendChild(top('Rechtstexte', 'Impressum, Datenschutz und AGB. Neue Daten oder Funktionen gehören in die Datenschutzerklärung. Texte mit rechtlicher Wirkung bitte prüfen lassen.',
      h('a', { class: 'btn btn-ghost btn-sm', href: '/' + key, target: '_blank', rel: 'noopener' }, ic('ext', 'ic ic-sm'), 'Seite ansehen')));
    var seg = h('div', { class: 'seg', role: 'group' }, Object.keys(titles).map(function (k) { return h('button', { type: 'button', 'aria-pressed': String(k === key), onclick: function () { location.hash = 'recht/' + k; } }, titles[k]); }));
    var ta = h('textarea', { class: 'big', 'aria-label': titles[key], spellcheck: 'true' });
    var msg = h('p', { class: 'form-msg', role: 'status' });
    var save = h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Speichern');
    mainEl.appendChild(h('div', { class: 'tools' }, seg));
    mainEl.appendChild(h('form', { class: 'box', onsubmit: function (e) {
      e.preventDefault(); busy(save, true);
      api('PUT', '/api/admin/legal', { key: key, text: ta.value }).then(function () { msg.textContent = 'Gespeichert.'; msg.className = 'form-msg ok'; toast('Gespeichert.'); })
        .catch(function (er) { msg.textContent = er.message; msg.className = 'form-msg err'; }).then(function () { busy(save, false); });
    } }, h('p', { class: 'hint', text: 'So wird formatiert: Erste Zeile = Seitentitel. Zeilen wie „1. Verantwortlicher“ oder „§ 1 …“ werden Überschriften. Zeilen mit „* “ am Anfang werden Listenpunkte. Leere Zeile = neuer Absatz.' }),
      h('label', { class: 'field' }, ta), h('div', { class: 'save-bar' }, save, msg)));
    api('GET', '/api/admin/legal').then(function (d) { ta.value = d.legal[key] || ''; }).catch(fail);
  }

  /* ---------- Einstellungen ---------- */
  function vSettings() {
    mainEl.appendChild(top('Einstellungen', 'Adressen, Formulare, Wartungsmodus und E-Mail-Versand.'));
    var col = h('div', { class: 'grid' }); mainEl.appendChild(col);
    api('GET', '/api/admin/settings').then(function (d) {
      var sch = S.schema.settings;
      Object.keys(sch).forEach(function (k) {
        col.appendChild(groupForm(sch[k], d.settings[k] || {}, function (v) { return api('PUT', '/api/admin/settings', { group: k, value: v }).then(function (r) { d.settings[k] = r.value; if (r.mail) drawMail(r.mail); }); }));
      });
      var mailBox = h('div', { class: 'box' }); col.appendChild(mailBox);
      function secretRow(key, label, set, fromEnv) {
        var inp = h('input', { type: 'password', autocomplete: 'off', placeholder: set ? 'gespeichert (zum Ändern neu eingeben)' : 'noch nicht gesetzt' });
        var b = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: function () {
          api('POST', '/api/admin/secrets', { key: key, value: inp.value }).then(function (r) { inp.value = ''; toast(r.mail ? 'Gespeichert.' : 'Gespeichert.'); drawMail(r.mail); }).catch(function (e) { toast(e.message, true); });
        } }, 'Speichern');
        return h('div', { class: 'field' }, h('span', { text: label }), fromEnv ? h('small', { text: 'Kommt aus der .env auf dem Server (hat Vorrang).' }) : null, h('div', { class: 'row' }, h('div', { class: 'spacer' }, inp), b));
      }
      function drawMail(st) {
        mailBox.textContent = '';
        var to = h('input', { type: 'email', placeholder: 'deine@mail.de', 'aria-label': 'Test an' });
        var tb = h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function () { busy(tb, true); api('POST', '/api/admin/mail/test', { to: to.value }).then(function () { toast('Test-Mail ist raus. Schau in dein Postfach.'); }).catch(function (e) { toast(e.message, true); }).then(function () { busy(tb, false); }); } }, 'Test-Mail senden');
        mailBox.appendChild(h('h2', { text: 'Geheime Schlüssel und Test' }));
        mailBox.appendChild(h('p', { class: 'hint', text: 'Schlüssel werden verschlüsselt gespeichert und nie wieder angezeigt.' }));
        mailBox.appendChild(h('p', null, h('span', { class: 'st ' + (st.active ? 'st-ok' : 'st-warn'), text: st.active ? 'Versand läuft über ' + (st.via === 'resend' ? 'Resend' : 'EmailJS') : st.via === 'off' ? 'Versand ist aus' : 'Es fehlt noch: ' + st.missing.join(', ') })));
        mailBox.appendChild(h('div', { class: 'fields' },
          secretRow('resendKey', 'Resend API-Key', st.resendKeySet, st.resendKeyEnv),
          secretRow('emailjsPrivateKey', 'EmailJS Private Key', st.emailjsKeySet, st.emailjsKeyEnv),
          h('p', { class: 'hint', text: 'EmailJS: In der Vorlage als Empfänger {{to_email}}, als Betreff {{subject}} und als Inhalt {{{html}}} eintragen (Vorlage liegt im Ordner als emailjs-vorlage.html). Unter Account → Security „Allow EmailJS API for non-browser applications“ einschalten.' }),
          h('div', { class: 'field' }, h('span', { text: 'Test-Mail an' }), h('div', { class: 'row' }, h('div', { class: 'spacer' }, to), tb))));
      }
      drawMail(d.mail);
    }).catch(fail);
  }

  /* ---------- Zugänge ---------- */
  function vUsers() {
    mainEl.appendChild(top('Zugänge', 'Wer sich im Admin-Menü anmelden darf. Leitung: alles außer Zugänge und Sicherung. Redaktion: nur Texte und Support.'));
    var box = h('div', { class: 'box' }); mainEl.appendChild(box);
    var name = h('input', { placeholder: 'z. B. lisa', autocapitalize: 'none', maxlength: 30 });
    var role = h('select', null, h('option', { value: 'redaktion', text: 'Redaktion' }), h('option', { value: 'admin', text: 'Leitung' }));
    var addB = h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Zugang anlegen');
    mainEl.appendChild(h('form', { class: 'box', onsubmit: function (e) {
      e.preventDefault(); busy(addB, true);
      api('POST', '/api/admin/users', { username: name.value, role: role.value }).then(function (r) { showStartPassword(name.value.toLowerCase(), r.startPassword); name.value = ''; load(); }).catch(function (er) { toast(er.message, true); }).then(function () { busy(addB, false); });
    } }, h('h2', { text: 'Neuer Zugang' }), h('div', { class: 'row' }, h('label', { class: 'field spacer' }, h('span', { text: 'Benutzername' }), name), h('label', { class: 'field' }, h('span', { text: 'Rolle' }), role)), h('div', { class: 'save-bar' }, addB)));
    function load() {
      api('GET', '/api/admin/users').then(function (d) {
        box.textContent = '';
        box.appendChild(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Benutzer', 'Rolle', 'Status', 'Angelegt', ''].map(function (t) { return h('th', { text: t }); }))),
          h('tbody', null, d.users.map(function (u) {
            return h('tr', null, h('td', null, h('b', { text: u.username })), h('td', { text: u.roleLabel }),
              h('td', null, h('span', { class: 'st ' + (u.mustChangePassword ? 'st-warn' : 'st-ok'), text: u.mustChangePassword ? 'Start-Passwort' : 'aktiv' })), h('td', { text: fmt(u.createdAt, false) }),
              h('td', null, u.role === 'owner' ? '' : h('div', { class: 'row' },
                h('button', { class: 'linkbtn', type: 'button', onclick: function () { ask('Neues Start-Passwort?', u.username + ' wird abgemeldet und bekommt ein neues Start-Passwort.', 'Erzeugen').then(function (ok) { if (ok) api('POST', '/api/admin/users/' + u.id + '/reset', {}).then(function (r) { showStartPassword(u.username, r.startPassword); load(); }).catch(function (e) { toast(e.message, true); }); }); } }, 'Passwort neu'),
                h('button', { class: 'linkbtn', type: 'button', onclick: function () { ask('Zugang löschen?', u.username + ' kann sich danach nicht mehr anmelden.', 'Löschen', true).then(function (ok) { if (ok) api('DELETE', '/api/admin/users/' + u.id).then(function () { toast('Gelöscht.'); load(); }).catch(function (e) { toast(e.message, true); }); }); } }, 'Löschen'))));
          })))));
      }).catch(fail);
    }
    load();
  }

  /* ---------- Protokoll + Sicherung ---------- */
  function vAudit() {
    mainEl.appendChild(top('Protokoll & Sicherung', 'Wer hat wann was geändert. Personenbezogene Daten stehen hier nicht drin.'));
    if (S.can.backup) {
      var file = h('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Sicherung auswählen' });
      mainEl.appendChild(h('div', { class: 'box' }, h('h2', { text: 'Sicherung' }),
        h('p', { class: 'hint', text: 'Die Sicherung enthält Texte, Einstellungen, Warteliste und Support (verschlüsselt). Zum Lesen braucht man zusätzlich den Schlüssel DATA_KEY bzw. die Datei data/secret.key vom Server.' }),
        h('div', { class: 'row' }, h('a', { class: 'btn btn-primary btn-sm', href: '/api/admin/backup', download: '' }, 'Sicherung herunterladen'), file,
          h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: function () {
            var f = file.files && file.files[0]; if (!f) return toast('Bitte erst eine Sicherungsdatei auswählen.', true);
            ask('Sicherung einspielen?', 'Alle aktuellen Daten werden durch die Sicherung ersetzt. Das kann man nicht rückgängig machen.', 'Einspielen', true).then(function (ok) {
              if (!ok) return; var rd = new FileReader();
              rd.onload = function () { var data; try { data = JSON.parse(rd.result); } catch (e) { return toast('Die Datei ist kein gültiges JSON.', true); } api('POST', '/api/admin/restore', data).then(function () { toast('Sicherung eingespielt.'); boot(); }).catch(function (e) { toast(e.message, true); }); };
              rd.readAsText(f);
            });
          } }, 'Einspielen'))));
    }
    var box = h('div', { class: 'box' }); mainEl.appendChild(box);
    api('GET', '/api/admin/audit').then(function (d) {
      box.appendChild(h('h2', { text: 'Letzte Aktionen' }));
      if (!d.audit.length) return box.appendChild(h('p', { class: 'empty', text: 'Noch nichts passiert.' }));
      box.appendChild(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Zeit', 'Wer', 'Was', 'Details'].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', null, d.audit.map(function (a) { return h('tr', null, h('td', { text: fmt(a.at) }), h('td', { text: a.user }), h('td', { class: 'mono', text: a.action }), h('td', { text: a.detail || '' })); })))));
    }).catch(fail);
  }

  /* ---------- Konto ---------- */
  function vAccount() {
    mainEl.appendChild(top('Mein Konto', 'Angemeldet als ' + S.user.username + ' (' + S.user.roleLabel + '). Nach 8 Stunden musst du dich neu anmelden.'));
    mainEl.appendChild(h('div', { class: 'box' }, h('h2', { text: 'Passwort ändern' }), h('p', { class: 'hint', text: 'Danach werden alle anderen Sitzungen abgemeldet.' }), passwordScreen(false)));
  }

  /* ---------- Start ---------- */
  function boot() {
    api('GET', '/api/admin/me').then(function (d) {
      S.user = d.user; S.csrf = d.csrf; S.can = d.can;
      if (d.user.mustChangePassword) return passwordScreen(true);
      return api('GET', '/api/admin/schema').then(function (sch) { S.schema = sch; shell(); route(); });
    }).catch(function (e) { if (e.message !== 'abgemeldet' && !S.user) login(); });
  }
  window.addEventListener('hashchange', function () { if (S.schema && mainEl) { route(); mainEl.focus({ preventScroll: true }); window.scrollTo(0, 0); } });
  boot();
})();
