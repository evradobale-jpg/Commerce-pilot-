import { db } from './firebase-init.js';
import { collection, doc, runTransaction, query, orderBy, limit, startAfter, where,
  getDocs, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { toast, busy } from './ui.js';

const PAGE = 20;
const fmt = n => Number(n || 0).toLocaleString('fr-FR') + ' F';
const today = () => new Date().toLocaleDateString('en-CA');
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
};

export function mount(root, ctx) {
  const prodCol = collection(db, 'shops', ctx.shopId, 'products');
  const saleCol = collection(db, 'shops', ctx.shopId, 'sales');
  const products = {};
  let last = null;

  const box = (css) => { const d = el('div'); d.style.cssText = css; return d; };
  const totalBox = box('background:linear-gradient(135deg,var(--blue-d),var(--green));color:#fff;border-radius:14px;padding:16px;margin:10px 0 16px');
  const form = el('form', { className: 'card', noValidate: true });
  form.style.cssText = 'max-width:none;margin-bottom:16px';
  const list = el('div');
  const more = el('button', { className: 'btn ghost', textContent: 'Voir plus' });
  more.style.cssText = 'display:none;margin:10px auto';
  root.append(el('h1', { textContent: 'Ventes' }), totalBox, form, el('h2', { textContent: 'Dernières ventes' }), list, more);
  list.style.marginTop = '10px';

  // Formulaire
  const sel = el('select');
  sel.style.cssText = 'width:100%;min-height:46px;padding:0 10px;border:1px solid var(--line);border-radius:10px;font:inherit;background:#fff';
  const mk = (type, value, min) => el('input', { type, value, min, inputMode: 'decimal', step: 'any' });
  const qty = mk('number', '1', '1');
  const price = mk('number', '', '0');
  const total = el('b', { textContent: '0 F' });
  total.style.fontSize = '1.3rem';
  const save = el('button', { className: 'btn green', type: 'submit', textContent: 'Enregistrer la vente' });
  const lab = (t, input) => el('label', { className: 'field' }, el('span', { textContent: t }), input);
  form.append(lab('Produit', sel), lab('Quantité', qty), lab('Prix unitaire (F CFA)', price),
    el('p', {}, 'Total : ', total), save);
  form.querySelectorAll('input').forEach(i => i.style.cssText = 'width:100%;min-height:46px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font:inherit');
  form.lastChild.style.margin = '0 0 12px';

  const calc = () => (total.textContent = fmt((+qty.value || 0) * (+price.value || 0)));
  sel.onchange = () => { const p = products[sel.value]; if (p) price.value = p.sell; calc(); };
  qty.oninput = price.oninput = calc;

  form.onsubmit = async e => {
    e.preventDefault();
    const id = sel.value, q = +qty.value, pu = +price.value;
    if (!id) return toast('Choisissez un produit.');
    if (!Number.isInteger(q) || q < 1) return toast('Quantité invalide.');
    if (!isFinite(pu) || pu < 0) return toast('Prix invalide.');
    busy(save, true, 'Enregistrer la vente');
    try {
      await runTransaction(db, async tx => {
        const ref = doc(prodCol, id), snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Produit introuvable.');
        const p = snap.data();
        if (p.qty < q) throw new Error('Stock insuffisant : ' + p.qty + ' restant(s).');
        tx.update(ref, { qty: p.qty - q });
        tx.set(doc(saleCol), {
          productId: id, name: p.name, qty: q, unit: pu, total: q * pu,
          profit: q * (pu - p.buy), day: today(), createdAt: serverTimestamp()
        });
      });
      toast('Vente enregistrée.', 'ok');
      qty.value = '1'; await refresh();
    } catch (err) { toast(err.message || 'Enregistrement impossible.'); }
    busy(save, false, 'Enregistrer la vente');
  };

  async function loadProducts() {
    const snap = await getDocs(query(prodCol, orderBy('createdAt', 'desc'), limit(100)));
    sel.replaceChildren(el('option', { value: '', textContent: '— Choisir —' }));
    Object.keys(products).forEach(k => delete products[k]);
    snap.forEach(d => {
      products[d.id] = d.data();
      sel.append(el('option', { value: d.id, textContent: d.data().name + ' (' + d.data().qty + ')' }));
    });
    price.value = ''; calc();
  }

  async function loadToday() {
    const snap = await getDocs(query(saleCol, where('day', '==', today()), limit(300)));
    let sum = 0; snap.forEach(d => (sum += d.data().total));
    totalBox.replaceChildren(
      el('small', { textContent: 'Ventes du jour' }),
      el('div', { textContent: fmt(sum) }),
      el('small', { textContent: snap.size + ' vente(s)' }));
    totalBox.children[1].style.cssText = 'font-size:1.8rem;font-weight:800';
  }

  function row(d) {
    const s = d.data();
    const hr = s.createdAt ? s.createdAt.toDate().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const r = box('background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;gap:8px');
    const left = el('div', {}, el('b', { textContent: s.name }), el('br'), el('small', { textContent: s.qty + ' × ' + fmt(s.unit) + ' · ' + hr }));
    left.querySelector('small').style.color = 'var(--mute)';
    const t = el('b', { textContent: fmt(s.total) }); t.style.color = 'var(--green)';
    r.append(left, t); return r;
  }

  async function load(first) {
    const q = first || !last
      ? query(saleCol, orderBy('createdAt', 'desc'), limit(PAGE))
      : query(saleCol, orderBy('createdAt', 'desc'), startAfter(last), limit(PAGE));
    const snap = await getDocs(q);
    snap.forEach(d => list.append(row(d)));
    if (snap.docs.length) last = snap.docs[snap.docs.length - 1];
    more.style.display = snap.size === PAGE ? 'block' : 'none';
    if (first && snap.empty) list.append(el('p', { textContent: 'Aucune vente pour le moment.' }));
  }

  async function refresh() {
    last = null; list.replaceChildren();
    try { await Promise.all([loadProducts(), loadToday(), load(true)]); }
    catch (e) { list.append(el('p', { textContent: 'Erreur de chargement.' })); }
  }
  more.onclick = () => load(false).catch(() => toast('Erreur de chargement.'));
  refresh();
                        }
