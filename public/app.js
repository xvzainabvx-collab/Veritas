window.$ = id => document.getElementById(id);
window.esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let token = sessionStorage.getItem('vt') || '';
window.api = async (p, body, method) => { const r = await fetch(p, { method: method || (body ? 'POST' : 'GET'), headers: { authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status); return d; };
window.loginBox = (el, onOk) => { el.innerHTML = `<input id=le placeholder=email><input id=lp type=password placeholder=password style="margin-top:6px"><button id=lb>Log in</button> <span id=lm class=note></span>`;
  $('lb').onclick = async () => { try { const d = await api('/api/auth/login', { email: $('le').value, password: $('lp').value }); token = d.token; sessionStorage.setItem('vt', token); onOk(d); } catch (e) { $('lm').textContent = e.message; } };
  if (token) api('/api/me').then(onOk).catch(() => {}); };
