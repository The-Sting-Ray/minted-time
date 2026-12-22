// Local watch editor. Reads ../assets/products.js, keeps edits in memory, and saves a zip. It makes no network requests.
(() => {
  const $ = id => document.getElementById(id), msg = $('msg');
  const say = t => { msg.textContent = t; msg.hidden = !t; if (t) scrollTo(0, 0); };
  const stop = t => { document.querySelector('main').remove(); document.querySelector('header').remove(); say(t); };
  if (location.protocol !== 'file:' && !['localhost', '127.0.0.1'].includes(location.hostname))
    return stop('The watch updater only runs on your own computer.\nDownload the repo from GitHub (Code > Download ZIP), extract it, and open updater/index.html.');
  if (!window.PRODUCTS) return stop('Could not find assets/products.js.\nExtract the whole download first, then open updater/index.html from inside it.');

  const SPECS = { Reference: '522.30.42.30.03.001', Year: '2024', Condition: 'Pre-Owned', Case: '42mm Stainless Steel', Dial: 'Black', Bezel: 'Blue Ceramic GMT', Movement: 'Automatic', Bracelet: 'Stainless Steel', 'Limited Edition': 'Yes, or 2,020 Pieces', Set: 'Box and Papers' };
  const lists = { Condition: 'o-Condition', Set: 'o-Set', 'Limited Edition': 'o-Limited' };
  const before = JSON.parse(JSON.stringify(window.PRODUCTS)), base = window.PRODUCTS_UPDATED || 'unknown';
  const items = JSON.parse(JSON.stringify(window.PRODUCTS)), files = new Map(), urls = new Map();
  const form = $('form'), F = form.elements;
  let cur = items[0], dirty = false;

  // The description is one text block on the site: "• Label: value" lines, then anything else.
  const parse = text => {
    const spec = {}, more = [];
    for (const line of text.split('\n')) {
      const m = line.match(/^• ([^:]+): (.*)$/);
      if (m && m[1] in SPECS && !(m[1] in spec)) spec[m[1]] = m[2]; else more.push(line);
    }
    return { spec, more: more.join('\n').trim() };
  };
  const compose = (spec, more) => [...Object.keys(SPECS).filter(k => spec[k]).map(k => `• ${k}: ${spec[k]}`), ...(more ? [more] : [])].join('\n');

  const src = path => urls.get(path) || '../' + path;
  const pics = p => [p.image, ...(p.photos || [])].filter(Boolean);
  const setPics = (p, a) => { p.image = a[0] || ''; if (a.length > 1) p.photos = a.slice(1); else delete p.photos; };
  const problems = p => {
    const e = [];
    if (!p.name) e.push('name');
    if (!(p.price > 0)) e.push('price');
    if (p.badStock) e.push('quantity (a whole number, 1 or more)');
    if (!p.image) e.push('photo');
    return e;
  };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  for (const [k, eg] of Object.entries(SPECS)) {
    const input = el('input', { name: 'spec-' + k, placeholder: 'e.g. ' + eg });
    if (lists[k]) input.setAttribute('list', lists[k]);
    $('specs').append(el('label', {}, el('span', { textContent: k }), input));
  }

  const drawList = () => {
    $('list').replaceChildren(...items.map(p => {
      const bad = problems(p), money = p.price > 0 ? '$' + p.price.toLocaleString('en-US') : 'No price';
      const b = el('button', { type: 'button', onclick: () => { cur = p; draw(); } }, p.image ? el('img', { src: src(p.image), alt: '' }) : el('i'),
        el('span', {}, p.name || 'New watch', el('small', { className: bad.length ? 'err' : '', textContent: bad.length ? 'Needs: ' + bad.join(', ') : money + (p.status ? ' · ' + (p.status === 'sold' ? 'Sold' : 'Hidden') : '') })));
      b.setAttribute('aria-current', p === cur);
      return el('li', {}, b);
    }));
    const i = items.indexOf(cur); $('up').disabled = i < 1; $('down').disabled = i === items.length - 1;
  };
  const drawPhotos = () => $('photos').replaceChildren(...pics(cur).map((path, i, all) => el('figure', {}, el('img', { src: src(path), alt: 'Photo ' + (i + 1) }),
    i ? el('button', { type: 'button', textContent: 'Make first', onclick: () => { setPics(cur, [path, ...all.filter(x => x !== path)]); changed(); drawPhotos(); } }) : 'Shop picture ',
    el('button', { type: 'button', textContent: 'Remove', onclick: () => { setPics(cur, all.filter(x => x !== path)); changed(); drawPhotos(); } }))));
  const draw = () => {
    form.hidden = !cur; drawList(); if (!cur) return;
    F.name.value = cur.name; F.price.value = cur.price || ''; F.status.value = cur.status || ''; F.stock.value = cur.badStock || cur.stock || ''; F.notes.checked = cur.notes;
    const { spec, more } = parse(cur.description);
    for (const k in SPECS) F['spec-' + k].value = spec[k] || '';
    F.more.value = more; drawPhotos();
  };
  const changed = () => { dirty = true; drawList(); };

  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    const n = e.target.name; if (!n) return;
    const v = e.target.value.trim();
    if (n === 'name') cur.name = v;
    else if (n === 'price') { const t = v.replace(/[$,\s]/g, ''); cur.price = /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : 0; }
    else if (n === 'notes') cur.notes = e.target.checked;
    else if (n === 'status') { if (v) cur.status = v; else delete cur.status; }
    else if (n === 'stock') { delete cur.stock; delete cur.badStock; if (/^[1-9]\d*$/.test(v)) cur.stock = Number(v); else if (v) cur.badStock = v; }
    else cur.description = compose(Object.fromEntries(Object.keys(SPECS).map(k => [k, F['spec-' + k].value.trim()])), F.more.value.trim());
    changed();
  });

  const rnd = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  $('files').addEventListener('change', async e => {
    const p = cur, failed = []; say('');
    for (const f of [...e.target.files]) {
      try {
        const bmp = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); if (!blob) throw Error('no image');
        const path = `assets/img/${(p.name || 'watch').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'watch'}-${rnd().slice(0, 8)}.jpg`;
        files.set(path, new Uint8Array(await blob.arrayBuffer())); urls.set(path, URL.createObjectURL(blob)); setPics(p, [...pics(p), path]);
      } catch { failed.push(f.name); }
    }
    e.target.value = ''; changed(); if (cur === p) drawPhotos();
    if (failed.length) say('Could not read: ' + failed.join(', ') + '.\nUse JPG, PNG or WebP photos. iPhone HEIC photos must be saved as JPG first.');
  });

  $('add').onclick = () => { cur = { id: rnd().replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), name: '', price: 0, description: '', notes: false, image: '', stock: 1 }; items.unshift(cur); changed(); draw(); F.name.focus(); };
  $('del').onclick = () => { if (!confirm(`Delete "${cur.name || 'New watch'}" from the listings?`)) return; const i = items.indexOf(cur); items.splice(i, 1); cur = items[Math.min(i, items.length - 1)]; changed(); draw(); };
  const move = d => () => { const i = items.indexOf(cur); items.splice(i, 1); items.splice(i + d, 0, cur); changed(); };
  $('up').onclick = move(-1); $('down').onclick = move(1);

  // Zip without compression (photos are already compressed).
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const zip = (entries, d) => {
    const parts = [], dir = []; let at = 0;
    const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    const pack = f => { const v = new DataView(new ArrayBuffer(f.reduce((s, x) => s + x[0], 0))); let o = 0; for (const [n, x] of f) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
    for (const [name, data] of entries) {
      const n = new TextEncoder().encode(name), common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, crc(data)], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
      parts.push(pack([[4, 0x04034b50], ...common]), n, data);
      dir.push(pack([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
      at += 30 + n.length + data.length;
    }
    const size = dir.reduce((s, x) => s + x.length, 0);
    return new Blob([...parts, ...dir, pack([[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
  };

  const summary = () => {
    const out = [], old = new Map(before.map(p => [p.id, p])), label = { image: 'photos', photos: 'photos', notes: 'buyer note', stock: 'quantity', description: 'details' };
    for (const p of items) {
      const o = old.get(p.id); if (!o) { out.push(`Added: ${p.name} ($${p.price})${p.status ? ', ' + p.status : ''}`); continue; }
      const keys = [...new Set([...Object.keys(o), ...Object.keys(p)])].filter(k => JSON.stringify(o[k]) !== JSON.stringify(p[k]));
      const what = [...new Set(keys.map(k => k === 'price' ? `price $${o.price} to $${p.price}` : k === 'status' ? `status ${o.status || 'for sale'} to ${p.status || 'for sale'}` : k === 'name' ? `name was "${o.name}"` : label[k] || k))];
      if (what.length) out.push(`Changed: ${p.name} (${what.join('; ')})`);
    }
    for (const o of before) if (!items.some(p => p.id === o.id)) out.push(`Deleted: ${o.name}`);
    const same = (a, b) => a.filter(x => b.some(y => y.id === x.id)).map(x => x.id).join();
    if (same(before, items) !== same(items, before)) out.push('Order of the watches changed');
    return out;
  };

  $('make').onclick = () => {
    const bad = items.filter(p => problems(p).length);
    if (bad.length) { cur = bad[0]; draw(); return say('Finish these first:\n' + bad.map(p => `${p.name || 'New watch'}: ${problems(p).join(', ')}`).join('\n')); }
    const changes = summary(); if (!changes.length) return say('Nothing has changed yet, so there is no package to create.');
    const now = new Date(), enc = new TextEncoder(), stamp = now.toISOString();
    const photos = [...new Set(items.flatMap(pics))].filter(x => files.has(x));
    const readme = ['MINTED_TIME WATCH UPDATE', '', 'Created: ' + stamp, 'Made from listing version: ' + base, '', 'CHANGES', ...changes.map(c => '- ' + c), '', ...($('note').value.trim() ? ['MESSAGE', $('note').value.trim(), ''] : []),
      'HOW TO UPLOAD', '1. Extract this zip file.',
      '2. Open https://github.com/The-Sting-Ray/minted-time/blob/main/assets/products.js and check that PRODUCTS_UPDATED on the first line is ' + base + '.',
      '   If it is different, someone published another update after this one was started. Uploading would undo theirs, so redo this update from a fresh download.',
      '3. Open https://github.com/The-Sting-Ray/minted-time/upload/main', '4. Drag the "assets" folder onto the page. Do not include README.txt.', '5. Site owner: click "Commit changes". The site updates in a minute or two.', '   Everyone else: click "Propose changes", then "Create pull request". The site updates after the owner merges it.', ''].join('\r\n');
    const data = `window.PRODUCTS_UPDATED = ${JSON.stringify(stamp)};\nwindow.PRODUCTS = ${JSON.stringify(items, null, 2)};\n`;
    const name = `minted-time-update-${stamp.slice(0, 16).replace(/[T:]/g, '-')}.zip`;
    const a = el('a', { href: URL.createObjectURL(zip([['README.txt', enc.encode(readme)], ['assets/products.js', enc.encode(data)], ...photos.map(x => [x, files.get(x)])], now)), download: name });
    document.body.append(a); a.click(); a.remove(); dirty = false;
    say(`Saved ${name} to your downloads folder. Send that file to the site owner, or propose it yourself:\n1. Extract the zip.\n2. Click Open GitHub and sign in.\n3. Drag in the assets folder, click Propose changes, then Create pull request.\n\n${changes.join('\n')}`);
  };
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
  draw();
})();
