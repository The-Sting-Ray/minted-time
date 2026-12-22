// Small static replacement for the original platform scripts: product popup, cart, active nav tab, contact form.
(() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2 });
  const note = text => el('p', { className: 'mt-note', textContent: text });
  const popup = (...kids) => {
    const d = el('dialog', { className: 'mt' });
    const x = el('button', { className: 'x', textContent: '×', ariaLabel: 'Close', onclick: () => d.close() });
    d.append(x, ...kids);
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    d.close = () => { HTMLDialogElement.prototype.close.call(d); d.remove(); };
    document.body.append(d); d.showModal(); return d;
  };

  // Contact form: sent through Formspree (the address is the form's action).
  document.querySelectorAll('form').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const b = f.querySelector('button'); if (b.disabled) return;
    f.querySelector('.mt-note')?.remove();
    const say = text => { const n = note(text); n.setAttribute('role', 'status'); f.append(n); };
    b.disabled = true;
    try {
      const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
      if (r.ok) { f.reset(); say('Thank you. Your message has been sent.'); }
      else {
        const errors = (await r.json().catch(() => ({}))).errors || [];
        say('Your message was not sent. ' + (errors.map(x => x.message).filter(Boolean).join(', ') || 'Please try again later.'));
      }
    } catch { say('Your message could not be sent. Please check your connection and try again.'); }
    b.disabled = false;
  }));

  // Menu arrows, shown only when the menu is wider than the screen.
  document.querySelectorAll('[data-component="navigation-carousel"]').forEach(c => {
    const w = c.querySelector('.carousel-wrapper'), arrows = [...c.querySelectorAll('.scroll-chevron')].map(x => x.parentElement);
    const sync = () => arrows.forEach((a, i) => a.classList.toggle('tw-invisible', i ? w.scrollLeft + w.clientWidth >= w.scrollWidth - 2 : w.scrollLeft < 2));
    arrows.forEach((a, i) => { a.style.cursor = 'pointer'; a.addEventListener('click', () => w.scrollBy({ left: (i ? 1 : -1) * w.clientWidth * 0.7, behavior: 'smooth' })); });
    w.addEventListener('scroll', sync); addEventListener('resize', sync); sync();
  });

  // Watches come from products.js, which updater/ rewrites. status: none = for sale, 'sold' or 'hidden'.
  if (!window.PRODUCTS) return;
  const products = window.PRODUCTS.filter(p => !p.status);
  const soldRow = location.pathname.match(/\/sold(\.html)?$/) && document.querySelector('.c_text-media--items');
  if (soldRow) for (const p of window.PRODUCTS.filter(p => p.status === 'sold')) {
    const item = soldRow.firstElementChild.cloneNode(true), img = item.querySelector('img');
    img.src = p.image; img.alt = p.name; img.setAttribute('aria-label', p.name);
    soldRow.classList.add('mt-sold'); soldRow.append(item);
  }
  const card = document.getElementById('mt-card');
  if (card) products.forEach((p, i) => {
    const li = card.content.firstElementChild.cloneNode(true), img = li.querySelector('img'), text = li.querySelectorAll('p');
    if (i > 1) img.loading = 'lazy';
    img.src = p.image; img.alt = p.name;
    text[0].textContent = p.name; text[1].textContent = '$ ' + (Number.isInteger(p.price) ? p.price : p.price.toFixed(2));
    card.parentElement.append(li);
  });
  if (card && !products.length) card.parentElement.append(note('No watches are listed right now.'));
  let cart = {}; try { cart = JSON.parse(localStorage.getItem('mt-cart')) || {}; } catch {}
  const save = () => { try { localStorage.setItem('mt-cart', JSON.stringify(cart)); } catch {} };
  const qty = (get, set, max = Infinity) => {
    const s = el('span', { textContent: get() });
    const step = d => () => { set(Math.min(max, Math.max(1, get() + d))); s.textContent = get(); };
    return el('div', { className: 'q' }, el('button', { type: 'button', textContent: '−', ariaLabel: 'Fewer', onclick: step(-1) }), s, el('button', { type: 'button', textContent: '+', ariaLabel: 'More', onclick: step(1) }));
  };

  const openCart = () => {
    const lines = products.filter(p => cart[p.id]);
    for (const p of lines) cart[p.id].n = Math.min(cart[p.id].n, p.stock || Infinity);
    const body = el('div', {}, el('h2', { textContent: 'Your Cart' }));
    let d; const redraw = () => { save(); d.close(); openCart(); };
    if (!lines.length) body.append(el('p', { textContent: 'Your Cart is Empty' }));
    for (const p of lines) body.append(el('div', { className: 'row' }, el('img', { src: p.image, alt: '' }),
      el('div', {}, el('strong', { textContent: p.name }), el('p', { textContent: money(p.price) }), cart[p.id].notes ? el('p', { textContent: 'Notes: ' + cart[p.id].notes }) : '',
        el('button', { className: 'lnk', textContent: 'Remove', onclick: () => { delete cart[p.id]; redraw(); } })),
      qty(() => cart[p.id].n, n => { cart[p.id].n = n; redraw(); }, p.stock)));
    if (lines.length) {
      body.append(el('h2', { textContent: 'Grand Total ' + money(lines.reduce((t, p) => t + p.price * cart[p.id].n, 0)), style: 'margin-top:1rem' }),
        el('button', { className: 'b', textContent: 'Proceed', onclick: e => { e.target.replaceWith(note('Static copy: checkout is not connected. The live site creates the payment on a server.')); } }));
    }
    body.append(el('button', { className: 'b alt', textContent: 'Continue Shopping', onclick: () => d.close() }));
    d = popup(body);
  };

  const openProduct = p => {
    let n = 1; const notes = el('textarea', { placeholder: 'Provide order or request details' });
    const main = el('img', { src: p.image, alt: p.name }), pics = el('div', {}, main);
    if (p.photos?.length) pics.append(el('div', { className: 'thumbs' }, ...[p.image, ...p.photos].map((src, i) =>
      el('button', { type: 'button', ariaLabel: 'Photo ' + (i + 1), onclick: () => { main.src = src; } }, el('img', { src, alt: '' })))));
    const d = popup(el('div', { className: 'two' }, pics,
      el('div', {}, el('h2', { textContent: p.name }), el('p', { textContent: money(p.price) }), el('p', { className: 'desc', textContent: p.description }), qty(() => n, v => { n = v; }, p.stock),
        el('button', { className: 'b', textContent: 'Add to Cart', onclick: () => { cart[p.id] = { n: (cart[p.id]?.n || 0) + n, notes: notes.value }; save(); d.close(); openCart(); } }), p.notes ? notes : '')));
  };

  document.querySelectorAll('.payment-options > li').forEach((li, i) => {
    li.tabIndex = 0; li.setAttribute('role', 'button');
    li.addEventListener('click', () => openProduct(products[i]));
    li.addEventListener('keydown', e => { if (e.key === 'Enter') openProduct(products[i]); });
  });
  [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'View Cart').forEach(b => b.addEventListener('click', openCart));
})();
