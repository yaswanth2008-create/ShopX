'use strict';
/* ShopX prototype. Data is stored in this browser (localStorage). See README for limits. */
const KEY = 'shopx_db_v1', SKEY = 'shopx_session', RKEY = 'shopx_recent';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const low = s => String(s || '').toLowerCase();
const uid = () => Math.random().toString(36).slice(2, 9);
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const P = {
  home: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35',
  mic: 'M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z M19 10v2a7 7 0 0 1-14 0v-2 M12 19v4', box: 'M21 16V8l-9-5-9 5v8l9 5 9-5z M3.3 7L12 12l8.7-5 M12 22V12',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01', chart: 'M18 20V10 M12 20V4 M6 20v-6',
  store: 'M3 9l1-5h16l1 5 M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 M5 12v9h14v-9', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  map: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', plus: 'M12 5v14 M5 12h14'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- Search and voice-command parsing (pure functions, unit tested) ---------- */
const STOP = new Set(['the', 'you', 'have', 'any', 'are', 'does', 'how', 'much', 'many', 'what', 'where', 'for', 'and', 'stock', 'price', 'available', 'find', 'show', 'add', 'set', 'remove', 'reduce', 'increase']);
const has = (q, t) => /^[a-z0-9 ]+$/.test(t) ? new RegExp('(^|[^a-z0-9])' + t + '($|[^a-z0-9])').test(q) : q.includes(t);
const terms = p => [p.name, ...(p.alias || [])].map(low).filter(Boolean);
function findProducts(q, products) {
  q = low(q);
  const toks = q.split(/[\s,.?]+/).filter(t => t.length >= 3 && !STOP.has(t));
  return products.filter(p => { const t = terms(p); return t.some(x => has(q, x)) || toks.some(k => t.some(x => x.includes(k))); });
}
function parseCommand(text, products) {
  const q = low(text), num = q.match(/\d+(\.\d+)?/), qty = num ? parseFloat(num[0]) : null;
  const cand = findProducts(q, products);
  let product = null, best = 0;
  cand.forEach(p => terms(p).forEach(t => { if (has(q, t) && t.length > best) { best = t.length; product = p; } }));
  if (!product && cand.length === 1) product = cand[0];
  let intent = 'search';
  if (/price|rate|ధర|రేటు|dhara|reytu/.test(q) && qty !== null) intent = 'price';
  else if (/\b(add|increase|restock|received|plus)\b/.test(q) || /జోడ|పెంచ|penchu|kalupu|jodinchu/.test(q)) intent = 'add';
  else if (/\b(remove|reduce|decrease|minus|sold)\b/.test(q) || /తగ్గ|తీసివ|taggin|teeseyi/.test(q)) intent = 'remove';
  return { intent, product, qty, candidates: cand };
}

/* ---------- Data layer ---------- */
async function hash(pw) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('shopx:' + pw));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (const c of 'shopx:' + pw) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'f' + h;
}
const mk = (storeId, name, cat, price, qty, min, aisle, rack, shelf, alias) => ({ id: uid(), storeId, name, cat, price, qty, min, aisle, rack, shelf, alias });
async function seed() {
  const d = { users: [], stores: [], products: [], sales: [], activity: [] };
  d.users.push({ id: 'u1', name: 'Lakshmi Devi', email: 'owner@shopx.demo', pw: await hash('shop123'), role: 'shopkeeper', storeId: 's1' });
  d.users.push({ id: 'u2', name: 'Ravi Kumar', email: 'owner2@shopx.demo', pw: await hash('shop123'), role: 'shopkeeper', storeId: 's2' });
  d.users.push({ id: 'u3', name: 'Demo Customer', email: 'customer@shopx.demo', pw: await hash('cust123'), role: 'customer' });
  const cats = ['Grocery', 'Dairy', 'Beverages', 'Household', 'Snacks'];
  d.stores.push({ id: 's1', name: 'Lakshmi Kirana Store', ownerId: 'u1', aisles: 5, racks: 5, cats: [...cats] });
  d.stores.push({ id: 's2', name: 'Sri Balaji Supermarket', ownerId: 'u2', aisles: 5, racks: 5, cats: [...cats] });
  d.products.push(
    mk('s1', 'Basmati Rice 1kg', 'Grocery', 85, 40, 10, 1, 2, 1, ['rice', 'biyyam', 'బియ్యం']),
    mk('s1', 'Toor Dal 1kg', 'Grocery', 140, 4, 8, 1, 3, 2, ['dal', 'pappu', 'పప్పు']),
    mk('s1', 'Sunflower Oil 1L', 'Grocery', 135, 22, 6, 2, 1, 1, ['oil', 'noone', 'నూనె']),
    mk('s1', 'Sugar 1kg', 'Grocery', 46, 30, 10, 2, 2, 3, ['sugar', 'panchadara', 'చక్కెర', 'పంచదార']),
    mk('s1', 'Salt 1kg', 'Grocery', 24, 50, 10, 2, 3, 1, ['salt', 'uppu', 'ఉప్పు']),
    mk('s1', 'Milk 500ml', 'Dairy', 28, 3, 10, 4, 1, 1, ['milk', 'palu', 'పాలు']),
    mk('s1', 'Wheat Flour (Atta) 5kg', 'Grocery', 245, 14, 5, 1, 4, 3, ['atta', 'flour', 'గోధుమ పిండి']),
    mk('s1', 'Tea Powder 250g', 'Beverages', 120, 18, 5, 3, 2, 2, ['tea', 'chai', 'టీ పొడి']),
    mk('s2', 'Basmati Rice 1kg', 'Grocery', 92, 120, 20, 3, 1, 2, ['rice', 'biyyam', 'బియ్యం']),
    mk('s2', 'Toor Dal 1kg', 'Grocery', 132, 60, 15, 3, 2, 2, ['dal', 'pappu', 'పప్పు']),
    mk('s2', 'Sunflower Oil 1L', 'Grocery', 129, 75, 15, 4, 4, 1, ['oil', 'noone', 'నూనె']),
    mk('s2', 'Biscuits Pack', 'Snacks', 10, 200, 40, 5, 2, 3, ['biscuit', 'biscuits']),
    mk('s2', 'Bath Soap', 'Household', 38, 90, 20, 2, 5, 1, ['soap', 'sabbu', 'సబ్బు']));
  return d;
}
let db = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Storage is full or blocked. Changes will not persist.', true); } };
async function loadDb() {
  try { const r = localStorage.getItem(KEY); if (r) { db = JSON.parse(r); return; } } catch (e) { /* fall through */ }
  db = await seed(); save();
}
const me = () => { try { const id = localStorage.getItem(SKEY); return db.users.find(u => u.id === id) || null; } catch (e) { return null; } };
const myStore = u => db.stores.find(s => s.id === u.storeId);
const log = (storeId, msg) => { db.activity.unshift({ id: uid(), storeId, msg, ts: Date.now() }); db.activity = db.activity.slice(0, 100); };
const status = p => p.qty <= 0 ? ['Out of stock', 'b-out'] : p.qty <= p.min ? ['Low stock', 'b-low'] : ['In stock', 'b-ok'];
const loc = p => `Aisle ${p.aisle} · Rack ${p.rack} · Shelf ${p.shelf}`;

/* ---------- UI helpers ---------- */
let S = { tab: 'dash', q: '', store: 'all', results: null, lang: 'en-IN', chat: [], busy: false };
const $ = (s, r = document) => r.querySelector(s);
function toast(m, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
function modal(title, body, onOk, ok = 'Confirm') {
  const m = document.createElement('div'); m.className = 'overlay';
  m.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${title}</h3><form>${body}<div class="row end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">${ok}</button></div></form></div>`;
  document.body.appendChild(m);
  const f = $('form', m);
  f.onsubmit = e => { e.preventDefault(); if (onOk(Object.fromEntries(new FormData(f))) !== false) m.remove(); };
  $('[data-close]', m).onclick = () => m.remove();
  const i = $('input,select', f); if (i) i.focus();
}
function speak(t, lang = S.lang || 'en-IN') { try { if ('speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = lang; speechSynthesis.speak(u); } } catch (e) { /* optional feature */ } }
async function askShopXAI(message) {
  const u = me(), st = u && u.role === 'shopkeeper' ? myStore(u) : null;
  const products = st ? db.products.filter(p => p.storeId === st.id).map(p => ({ name:p.name, category:p.cat, price:p.price, stock:p.qty, minimum:p.min })) : [];
  const response = await fetch('/api/assistant', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ message, language:S.lang === 'te-IN' ? 'Telugu' : 'English', role:u?.role || 'customer', storeName:st?.name || '', products }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'AI assistant is not configured.');
  return data.reply;
}
function listen(lang, onText, onErr) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return onErr('Voice input is not supported in this browser. Use Chrome or Edge, or type your command.');
  const r = new SR(); r.lang = lang; r.interimResults = false; r.maxAlternatives = 1;
  S.busy = true; render();
  r.onresult = e => { S.busy = false; onText(e.results[0][0].transcript); };
  r.onerror = e => { S.busy = false; render(); onErr(e.error === 'not-allowed' ? 'Microphone access was blocked. Allow it in the browser settings, or type your command.' : e.error === 'no-speech' ? 'I did not hear anything. Tap the mic and try again.' : 'Voice input failed (' + e.error + '). Try again or type.'); };
  r.onend = () => { if (S.busy) { S.busy = false; render(); } };
  try { r.start(); } catch (e) { S.busy = false; onErr('Could not start the microphone.'); }
}

/* ---------- Views ---------- */
const langSel = () => `<select data-change="lang" aria-label="Voice language" style="width:auto"><option value="en-IN"${S.lang === 'en-IN' ? ' selected' : ''}>English</option><option value="te-IN"${S.lang === 'te-IN' ? ' selected' : ''}>తెలుగు (Telugu)</option></select>`;
const micBtn = () => `<button type="button" class="btn mic${S.busy ? ' live' : ''}" data-act="mic" aria-label="Speak">${ic('mic')}</button>`;
function authView() {
  const reg = S.reg;
  return `<div class="auth"><section class="hero"><div class="logo">${ic('store')} Shop<b>X</b></div>
  <h1>Find it. Stock it. Just say it.</h1><p>The voice-first retail platform for kirana shops and supermarkets. Customers find the exact aisle, rack and shelf. Owners update stock by speaking in English or Telugu.</p>
  <div class="chips"><span class="chip">Multi-store search</span><span class="chip">Telugu + English voice</span><span class="chip">Shelf locator</span><span class="chip">Low-stock alerts</span></div></section>
  <section class="authbox"><div class="card"><div class="tabs"><button class="${reg ? '' : 'on'}" data-act="authtab" data-v="0">Log in</button><button class="${reg ? 'on' : ''}" data-act="authtab" data-v="1">Create account</button></div>
  <form data-form="${reg ? 'register' : 'login'}" novalidate>
  ${reg ? `<div class="field"><label for="n">Full name</label><input id="n" name="name" autocomplete="name"></div>
  <div class="field"><label for="r">I am a</label><select id="r" name="role" data-change="role"><option value="customer">Customer</option><option value="shopkeeper"${S.role === 'shopkeeper' ? ' selected' : ''}>Shopkeeper</option></select></div>
  ${S.role === 'shopkeeper' ? '<div class="field"><label for="sn">Store name</label><input id="sn" name="storeName"></div>' : ''}` : ''}
  <div class="field"><label for="e">Email</label><input id="e" name="email" type="email" autocomplete="email"></div>
  <div class="field"><label for="p">Password</label><input id="p" name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}"></div>
  <button class="btn dark" style="width:100%;justify-content:center">${reg ? 'Create account' : 'Log in'}</button></form>
  ${reg ? '' : '<p class="muted">Demo: owner@shopx.demo / shop123 (shopkeeper)<br>customer@shopx.demo / cust123 (customer)</p>'}</div></section></div>`;
}
function resultCard(p) {
  const st = db.stores.find(s => s.id === p.storeId), [lbl, cls] = status(p);
  return `<div class="card"><div class="row" style="justify-content:space-between"><strong>${esc(p.name)}</strong><span class="badge ${cls}">${lbl}</span></div>
  <div class="muted">${ic('store')} ${esc(st.name)} · ${esc(p.cat)}</div><div class="price">${inr(p.price)}</div>
  <div class="muted">${p.qty} available</div><div class="loc">${ic('map')} ${loc(p)}</div>
  <button class="btn ghost sm" data-act="map" data-id="${p.id}">Show on store map</button></div>`;
}
function mapHtml(store, hl) {
  let h = `<div class="map" style="grid-template-columns:repeat(${store.racks},1fr)">`;
  for (let a = 1; a <= store.aisles; a++) for (let r = 1; r <= store.racks; r++) {
    const n = db.products.filter(p => p.storeId === store.id && p.aisle === a && p.rack === r).length, on = hl && hl.aisle === a && hl.rack === r;
    h += `<div class="cell${on ? ' hl' : ''}">A${a}·R${r}<br>${on ? 'Shelf ' + hl.shelf : n + ' items'}</div>`;
  }
  return h + '</div>';
}
function customerView(u) {
  const tab = S.tab, visible = db.products.filter(p => p.qty > 0);
  if (tab === 'stores') return `<div class="top"><div><h2>Stores</h2><p>Pick a store to search inside it.</p></div></div><div class="res">${db.stores.map(s => `<div class="card"><strong>${esc(s.name)}</strong><p class="muted">${db.products.filter(p => p.storeId === s.id).length} products listed</p><button class="btn sm" data-act="browse" data-id="${s.id}">Search this store</button></div>`).join('')}</div>`;
  if (tab === 'search') {
    const rs = S.results;
    return `<div class="top"><div><h2>Find a product</h2><p>Type or speak. Try “rice”, “బియ్యం ఉందా” or “dal undha”.</p></div>${langSel()}</div>
    <div class="card"><form data-form="search" class="row"><input class="grow" name="q" value="${esc(S.q)}" placeholder="Search products across stores" aria-label="Search products"><select name="store" style="width:auto" aria-label="Store"><option value="all">All stores</option>${db.stores.map(s => `<option value="${s.id}"${S.store === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <button class="btn">${ic('search')} Search</button>${micBtn()}</form></div>
    ${rs === null ? '<p class="empty">Search for a product to see price, quantity and shelf location.</p>' : rs.length ? `<div class="res">${rs.map(resultCard).join('')}</div>` : '<p class="empty">No matching products. Check the spelling or try another store.</p>'}`;
  }
  const recent = JSON.parse(localStorage.getItem(RKEY) || '[]');
  return `<div class="top"><div><h2>Hello, ${esc(u.name.split(' ')[0])}</h2><p>Your shopping overview</p></div><button class="btn" data-act="tab" data-v="search">${ic('search')} Search products</button></div>
  <div class="stats"><div class="stat"><small>Stores</small><div>${db.stores.length}</div></div><div class="stat"><small>Products listed</small><div>${db.products.length}</div></div><div class="stat"><small>In stock now</small><div>${visible.length}</div></div><div class="stat"><small>Your recent searches</small><div>${recent.length}</div></div></div>
  <div class="card"><h3>Recent searches</h3>${recent.length ? `<ul class="list">${recent.map(r => `<li><span>${esc(r)}</span><button class="btn ghost sm" data-act="redo" data-q="${esc(r)}">Search again</button></li>`).join('')}</ul>` : '<p class="empty">No searches yet.</p>'}</div>`;
}
function shopView(u) {
  const st = myStore(u), ps = db.products.filter(p => p.storeId === st.id), lowP = ps.filter(p => p.qty <= p.min), tab = S.tab;
  const sales = db.sales.filter(s => s.storeId === st.id), act = db.activity.filter(a => a.storeId === st.id);
  if (tab === 'inventory') return `<div class="top"><div><h2>Inventory</h2><p>${ps.length} products in ${esc(st.name)}</p></div><button class="btn" data-act="add">${ic('plus')} Add product</button></div>
  <div class="card"><h3>Categories</h3><div class="row" style="margin-top:8px">${st.cats.map(c => `<span class="badge b-ok">${esc(c)} <a href="#" data-act="delcat" data-c="${esc(c)}" aria-label="Remove ${esc(c)}" style="color:inherit">✕</a></span>`).join('')}<form data-form="cat" class="row"><input name="c" placeholder="New category" aria-label="New category" style="width:150px"><button class="btn sm ghost">Add</button></form></div></div>
  <div class="card tbl">${ps.length ? `<table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Location</th><th></th></tr></thead><tbody>${ps.map(p => { const [l, c] = status(p); return `<tr><td>${esc(p.name)}</td><td>${esc(p.cat)}</td><td>${inr(p.price)}</td><td>${p.qty} <span class="badge ${c}">${l}</span></td><td>${loc(p)}</td><td><button class="btn ghost sm" data-act="edit" data-id="${p.id}">Edit</button> <button class="btn ghost sm" data-act="sell" data-id="${p.id}">Sell</button> <button class="btn danger sm" data-act="del" data-id="${p.id}">Delete</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">No products yet. Add your first product.</p>'}</div>`;
  if (tab === 'sales') return `<div class="top"><div><h2>Sales records</h2><p>${sales.length} sales · ${inr(sales.reduce((a, s) => a + s.total, 0))} total</p></div></div><div class="card tbl">${sales.length ? `<table><thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>Total</th></tr></thead><tbody>${sales.map(s => `<tr><td>${new Date(s.ts).toLocaleString('en-IN')}</td><td>${esc(s.name)}</td><td>${s.qty}</td><td>${inr(s.total)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No sales yet. Use “Sell” in Inventory to record one.</p>'}</div>`;
  if (tab === 'voice') return `<div class="top"><div><h2>Voice assistant</h2><p>Say or type: “add 10 rice”, “rice 10 add cheyyi”, “బియ్యం 10 జోడించు”, “set price of oil to 140”, “dal stock enta”.</p></div>${langSel()}</div>
  <div class="card"><form data-form="vcmd" class="row">${micBtn()}<input class="grow" name="t" placeholder="Type a stock command: add 10 rice" aria-label="Command"><button class="btn">Run</button></form><p class="muted">Inventory-changing commands are handled locally and always require confirmation.</p></div>
  <div class="card"><h3>Ask the ShopX AI assistant</h3><p class="muted">Ask for business tips, stock insights or help in English/Telugu. AI answers do not change inventory.</p><form data-form="ai" class="row"><input class="grow" name="question" maxlength="1000" placeholder="e.g. Which items should I restock first?" required><button class="btn dark">Ask AI</button></form></div>
  <div class="card"><h3>Conversation</h3><div class="log" aria-live="polite">${S.chat.length ? S.chat.map(m => `<div class="msg ${m.k}">${esc(m.t)}</div>`).join('') : '<p class="empty">Commands and replies appear here. Stock and price changes ask for confirmation first.</p>'}</div></div>`;
  return `<div class="top"><div><h2>${esc(st.name)}</h2><p>Store dashboard</p></div><button class="btn" data-act="tab" data-v="voice">${ic('mic')} Voice assistant</button></div>
  <div class="stats"><div class="stat"><small>Total products</small><div>${ps.length}</div></div><div class="stat"><small>Units in stock</small><div>${ps.reduce((a, p) => a + p.qty, 0)}</div></div><div class="stat warn"><small>Low-stock products</small><div>${lowP.length}</div></div><div class="stat"><small>Sales total</small><div>${inr(sales.reduce((a, s) => a + s.total, 0))}</div></div></div>
  <div class="grid2"><div class="card"><h3>${ic('alert')} Low-stock alerts</h3>${lowP.length ? `<ul class="list">${lowP.map(p => `<li><span>${esc(p.name)}</span><span class="badge ${status(p)[1]}">${p.qty} left (min ${p.min})</span></li>`).join('')}</ul>` : '<p class="empty">All products are above their minimum.</p>'}</div>
  <div class="card"><h3>Recent activity</h3>${act.length ? `<ul class="list">${act.slice(0, 8).map(a => `<li><span>${esc(a.msg)}</span><span class="muted">${new Date(a.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></li>`).join('')}</ul>` : '<p class="empty">No activity yet.</p>'}</div></div>`;
}
function render() {
  const u = me(), app = $('#app');
  if (!u) { app.innerHTML = authView(); return; }
  const shop = u.role === 'shopkeeper';
  const tabs = shop ? [['dash', 'chart', 'Dashboard'], ['inventory', 'box', 'Inventory'], ['sales', 'chart', 'Sales'], ['voice', 'mic', 'Voice']] : [['dash', 'home', 'Dashboard'], ['search', 'search', 'Find products'], ['stores', 'store', 'Stores']];
  if (!tabs.some(t => t[0] === S.tab)) S.tab = 'dash';
  app.innerHTML = `<div class="shell"><nav class="side" aria-label="Main"><div class="logo">${ic('store')} Shop<b>X</b></div>${tabs.map(t => `<button class="nav${S.tab === t[0] ? ' on' : ''}" data-act="tab" data-v="${t[0]}">${ic(t[1])} ${t[2]}</button>`).join('')}<button class="nav" data-act="logout">${ic('out')} Log out</button><div class="who">${esc(u.name)}<br>${shop ? 'Shopkeeper' : 'Customer'}</div></nav><main class="main">${shop ? shopView(u) : customerView(u)}</main></div>`;
}

/* ---------- Actions ---------- */
function productForm(st, p = {}) {
  const n = (k, l, v, min, max) => `<div class="field"><label>${l}</label><input name="${k}" type="number" min="${min}" max="${max}" step="any" value="${v ?? ''}"></div>`;
  return `<div class="field"><label>Name</label><input name="name" value="${esc(p.name || '')}"></div>
  <div class="field"><label>Category</label><select name="cat">${st.cats.map(c => `<option${p.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
  <div class="field"><label>Telugu / other names (comma separated)</label><input name="alias" value="${esc((p.alias || []).join(', '))}"></div>
  <div class="f2">${n('price', 'Price (₹)', p.price, 0, 1000000)}${n('qty', 'Quantity', p.qty, 0, 1000000)}${n('min', 'Low-stock level', p.min ?? 5, 0, 100000)}${n('aisle', `Aisle (1-${st.aisles})`, p.aisle, 1, st.aisles)}${n('rack', `Rack (1-${st.racks})`, p.rack, 1, st.racks)}${n('shelf', 'Shelf (1-5)', p.shelf, 1, 5)}</div>`;
}
function readProduct(d, st) {
  const v = { name: (d.name || '').trim(), cat: d.cat, alias: (d.alias || '').split(',').map(s => s.trim()).filter(Boolean), price: +d.price, qty: +d.qty, min: +d.min, aisle: +d.aisle, rack: +d.rack, shelf: +d.shelf };
  if (!v.name) return toast('Enter a product name.', true), null;
  if ([v.price, v.qty, v.min].some(x => !isFinite(x) || x < 0) || d.price === '' || d.qty === '') return toast('Price and quantity must be zero or more.', true), null;
  if (!Number.isInteger(v.aisle) || v.aisle < 1 || v.aisle > st.aisles || !Number.isInteger(v.rack) || v.rack < 1 || v.rack > st.racks || !Number.isInteger(v.shelf) || v.shelf < 1 || v.shelf > 5) return toast(`Aisle must be 1-${st.aisles}, rack 1-${st.racks}, shelf 1-5.`, true), null;
  return v;
}
function runSearch(q, storeId) {
  q = q.trim(); if (!q) return toast('Type or say a product name.', true);
  S.q = q; S.store = storeId || 'all';
  S.results = findProducts(q, db.products.filter(p => S.store === 'all' || p.storeId === S.store));
  const r = JSON.parse(localStorage.getItem(RKEY) || '[]').filter(x => x !== q); r.unshift(q); localStorage.setItem(RKEY, JSON.stringify(r.slice(0, 5)));
  S.tab = 'search'; render();
  return S.results;
}
function chat(k, t) { S.chat.push({ k, t }); S.chat = S.chat.slice(-30); render(); }
function handleVoice(text) {
  const u = me(), st = myStore(u), ps = db.products.filter(p => p.storeId === st.id);
  chat('u', text);
  const c = parseCommand(text, ps);
  const fail = m => { chat('e', m); speak(m); };
  if (!c.product) return fail('I could not tell which product you mean. Say the product name, for example “rice”.');
  const p = c.product;
  if (c.intent === 'search') { const m = `${p.name}: ${p.qty} in stock at ${inr(p.price)}. ${loc(p)}.`; chat('a', m); return speak(m); }
  if (c.qty === null || c.qty < 0) return fail(`I understood ${c.intent} for ${p.name} but I missed the number. Please say the amount too.`);
  if (c.intent === 'remove' && c.qty > p.qty) return fail(`Only ${p.qty} of ${p.name} in stock. I cannot remove ${c.qty}.`);
  const desc = c.intent === 'price' ? `Change price of ${p.name} from ${inr(p.price)} to ${inr(c.qty)}?` : c.intent === 'add' ? `Add ${c.qty} to ${p.name}? Stock ${p.qty} → ${p.qty + c.qty}.` : `Remove ${c.qty} from ${p.name}? Stock ${p.qty} → ${p.qty - c.qty}.`;
  chat('a', desc); speak(desc);
  modal('Confirm change', `<p>${esc(desc)}</p>`, () => {
    if (c.intent === 'price') p.price = c.qty; else p.qty += c.intent === 'add' ? c.qty : -c.qty;
    log(st.id, `Voice: ${desc.replace('?', '').replace(/^Change|^Add|^Remove/, m => ({ Change: 'Changed', Add: 'Added', Remove: 'Removed' }[m]))}`);
    save(); chat('a', 'Done. Inventory updated.'); toast('Inventory updated'); speak('Done');
  }, 'Confirm');
}
const ON = (...a) => typeof document !== 'undefined' && document.addEventListener(...a);
const A = {
  tab: d => { S.tab = d.v; render(); },
  authtab: d => { S.reg = d.v === '1'; render(); },
  logout: () => { localStorage.removeItem(SKEY); S = { tab: 'dash', q: '', store: 'all', results: null, lang: S.lang, chat: [], busy: false }; render(); },
  browse: d => { S.store = d.id; S.tab = 'search'; render(); },
  redo: d => runSearch(d.q, S.store),
  map: d => { const p = db.products.find(x => x.id === d.id), st = db.stores.find(s => s.id === p.storeId); modal(esc(st.name), `<p><strong>${esc(p.name)}</strong><br>${loc(p)}</p>${mapHtml(st, p)}<p class="muted">Highlighted cell shows the aisle and rack. Locations are entered by the shopkeeper.</p>`, () => true, 'Close'); },
  add: () => { const st = myStore(me()); modal('Add product', productForm(st), d => { const v = readProduct(d, st); if (!v) return false; db.products.push({ id: uid(), storeId: st.id, ...v }); log(st.id, `Added product ${v.name}`); save(); render(); toast('Product added'); }, 'Save product'); },
  edit: d => { const st = myStore(me()), p = db.products.find(x => x.id === d.id); modal('Edit product', productForm(st, p), f => { const v = readProduct(f, st); if (!v) return false; Object.assign(p, v); log(st.id, `Updated ${p.name}`); save(); render(); toast('Product updated'); }, 'Save changes'); },
  del: d => { const st = myStore(me()), p = db.products.find(x => x.id === d.id); modal('Delete product', `<p>Delete <strong>${esc(p.name)}</strong>? This cannot be undone.</p>`, () => { db.products = db.products.filter(x => x.id !== p.id); log(st.id, `Deleted ${p.name}`); save(); render(); toast('Product deleted'); }, 'Delete'); },
  sell: d => { const st = myStore(me()), p = db.products.find(x => x.id === d.id); modal(`Sell ${esc(p.name)}`, `<div class="field"><label>Quantity (max ${p.qty})</label><input name="q" type="number" min="1" max="${p.qty}" value="1"></div>`, f => { const q = +f.q; if (!Number.isInteger(q) || q < 1 || q > p.qty) return toast(`Enter a whole number from 1 to ${p.qty}.`, true), false; p.qty -= q; db.sales.unshift({ id: uid(), storeId: st.id, productId: p.id, name: p.name, qty: q, total: q * p.price, ts: Date.now() }); log(st.id, `Sold ${q} × ${p.name}`); save(); render(); toast('Sale recorded'); }, 'Record sale'); },
  delcat: (d, ev) => { ev.preventDefault(); const st = myStore(me()); if (db.products.some(p => p.storeId === st.id && p.cat === d.c)) return toast('Move or delete products in this category first.', true); if (st.cats.length < 2) return toast('Keep at least one category.', true); st.cats = st.cats.filter(c => c !== d.c); save(); render(); },
  mic: () => { const u = me(); listen(S.lang, t => u.role === 'customer' ? (S.q = t, runSearch(t, S.store)) : handleVoice(t), m => { toast(m, true); if (u.role === 'shopkeeper') chat('e', m); }); }
};
ON('click', e => { const t = e.target.closest('[data-act]'); if (t && A[t.dataset.act]) A[t.dataset.act](t.dataset, e); });
ON('change', e => { const t = e.target.closest('[data-change]'); if (!t) return; if (t.dataset.change === 'lang') S.lang = t.value; if (t.dataset.change === 'role') { S.role = t.value; render(); } });
ON('submit', async e => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(f)), kind = f.dataset.form, btn = $('button:not([type=button])', f);
  if (kind === 'search') return runSearch(d.q || '', d.store);
  if (kind === 'vcmd') { if (!(d.t || '').trim()) return toast('Type a command first.', true); return handleVoice(d.t); }
  if (kind === 'ai') {
    const question = (d.question || '').trim(); if (!question) return;
    chat('u', question); chat('a', 'Thinking…');
    try { const reply = await askShopXAI(question); S.chat.pop(); chat('a', reply); speak(reply, S.lang); }
    catch (err) { S.chat.pop(); chat('e', err.message + ' Configure GEMINI_API_KEY on your Vercel project to enable AI.'); }
    return;
  }
  if (kind === 'cat') { const st = myStore(me()), c = (d.c || '').trim(); if (!c) return toast('Enter a category name.', true); if (st.cats.some(x => low(x) === low(c))) return toast('That category exists.', true); st.cats.push(c); save(); return render(); }
  const email = low((d.email || '').trim());
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Enter a valid email address.', true);
  if ((d.password || '').length < 6) return toast('Password must be at least 6 characters.', true);
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try {
    const h = await hash(d.password);
    if (kind === 'login') {
      const u = db.users.find(x => x.email === email && x.pw === h);
      if (!u) { btn.disabled = false; btn.textContent = 'Log in'; return toast('Email or password is incorrect.', true); }
      localStorage.setItem(SKEY, u.id); S.tab = 'dash'; return render();
    }
    if (!(d.name || '').trim()) { btn.disabled = false; btn.textContent = 'Create account'; return toast('Enter your name.', true); }
    if (db.users.some(x => x.email === email)) { btn.disabled = false; btn.textContent = 'Create account'; return toast('An account with this email already exists.', true); }
    const role = d.role === 'shopkeeper' ? 'shopkeeper' : 'customer', u = { id: uid(), name: d.name.trim(), email, pw: h, role };
    if (role === 'shopkeeper') {
      if (!(d.storeName || '').trim()) { btn.disabled = false; btn.textContent = 'Create account'; return toast('Enter your store name.', true); }
      const s = { id: uid(), name: d.storeName.trim(), ownerId: u.id, aisles: 5, racks: 5, cats: ['Grocery', 'Dairy', 'Beverages', 'Household', 'Snacks'] }; db.stores.push(s); u.storeId = s.id;
    }
    db.users.push(u); save(); localStorage.setItem(SKEY, u.id); S.tab = 'dash'; S.reg = false; render(); toast('Welcome to ShopX');
  } catch (err) { btn.disabled = false; toast('Something went wrong. Please try again.', true); }
});
async function init() { try { await loadDb(); render(); } catch (e) { $('#app').innerHTML = '<p class="empty">ShopX could not start. Clear site data for this page and reload.</p>'; } }
if (typeof document !== 'undefined' && document.getElementById('app')) init();
if (typeof module !== 'undefined') module.exports = { findProducts, parseCommand };
