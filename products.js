import { db } from './firebase-init.js';
import { collection, addDoc, updateDoc, deleteDoc, doc, query, orderBy, limit, startAfter,
  getDocs, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { toast, busy } from './ui.js';

const PAGE = 20;
const fmt = n => Number(n || 0).toLocaleString('fr-FR') + ' F';
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
};

export function mount(root, ctx) {
  const col = collection(db, 'shops', ctx.shopId, 'products');
  let last = null, editing = null;

  const title = el('h1', { textContent: 'Produits' });
  const addBtn = el('button', { className: 'btn green', textContent: '+ Ajouter un produit' });
  addBtn.style.margin = '12px 0';
  const formBox = el('div');
  const list = el('div');
  const more = el('button', { className: 'btn ghost', textContent: 'Voir plus' });
  more.style.cssText = 'display:none;margin:10px auto';
  root.append(title, addBtn, formBox, list, more);

  function field(label, name, type = 'text', value = '') {
    const input = el('input', { name, type, value, required: true });
    if (type === 'number') { input.min = '0'; input.step = 'any'; input.inputMode = 'decimal'; }
    return el('label', { className: 'field' }, el('span', { textContent: label }), input);
  }

  function openForm(id, p = {}) {
    editing = id;
    const f = el('form', { className: 'card' });
    f.style.cssText = 'max-width:none;margin-bottom:16px';
    f.noValidate = true;
    const save = el('button', { className: 'btn', type: 'submit', textContent: 'Enregistrer' });
    const cancel = el('button', { className: 'link', type: 'button', textContent: 'Annuler' });
    cancel.onclick = () => formBox.replaceChildren();
    f.append(
      field('Nom du produit', 'name', 'text', p.name || ''),
      field('Catégorie', 'category', 'text', p.category || ''),
      field('Prix d’achat (F CFA)', 'buy', 'number', p.buy ?? ''),
      field('Prix de vente (F CFA)', 'sell', 'number', p.sell ?? ''),
      field('Quantité en stock', 'qty', 'number', p.qty ?? ''),
      field('Alerte de rupture (stock minimum)', 'min', 'number', p.min ?? 3),
      save, cancel
    );
    f.onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const data = {
        name: d.name.trim().slice(0, 80), category: d.category.trim().slice(0, 40),
        buy: +d.buy, sell: +d.sell, qty: +d.qty, min: +d.min
      };
      if (!data.name) return toast('Indiquez le nom du produit.');
      if ([data.buy, data.sell, data.qty, data.min].some(n => !isFinite(n) || n < 0))
        return toast('Prix et quantités doivent être des nombres positifs.');
      busy(save, true, 'Enregistrer');
      try {
        if (editing) await updateDoc(doc(col, editing), data);
        else await addDoc(col, { ...data, createdAt: serverTimestamp() });
        toast('Produit enregistré.', 'ok');
        formBox.replaceChildren(); await reload();
      } catch (err) { toast('Enregistrement impossible.'); busy(save, false, 'Enregistrer'); }
    };
    formBox.replaceChildren(f);
    f.scrollIntoView({ behavior: 'smooth' });
  }

  function row(d) {
    const p = d.data(), low = p.qty <= p.min;
    const r = el('div');
    r.style.cssText = 'background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px';
    const top = el('div');
    top.style.cssText = 'display:flex;justify-content:space-between;gap:8px';
    const stock = el('span', { textContent: p.qty + ' en stock' });
    stock.style.cssText = 'font-weight:600;color:' + (low ? 'var(--red)' : 'var(--green)');
    top.append(el('b', { textContent: p.name }), stock);
    const info = el('small', { textContent: (p.category ? p.category + ' · ' : '') + 'Achat ' + fmt(p.buy) + ' · Vente ' + fmt(p.sell) + (low ? ' · Stock bas' : '') });
    info.style.color = 'var(--mute)';
    const actions = el('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:8px';
    const ed = el('button', { className: 'btn ghost', textContent: 'Modifier' });
    const del = el('button', { className: 'btn ghost', textContent: 'Supprimer' });
    del.style.color = 'var(--red)';
    ed.onclick = () => openForm(d.id, p);
    del.onclick = async () => {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Confirmer ?'; return; }
      try { await deleteDoc(doc(col, d.id)); r.remove(); toast('Produit supprimé.', 'ok'); }
      catch (e) { toast('Suppression impossible.'); }
    };
    actions.append(ed, del);
    r.append(top, info, actions);
    return r;
  }

  async function load(first) {
    try {
      const q = first || !last
        ? query(col, orderBy('createdAt', 'desc'), limit(PAGE))
        : query(col, orderBy('createdAt', 'desc'), startAfter(last), limit(PAGE));
      const snap = await getDocs(q);
      snap.forEach(d => list.append(row(d)));
      if (snap.docs.length) last = snap.docs[snap.docs.length - 1];
      more.style.display = snap.size === PAGE ? 'block' : 'none';
      if (first && snap.empty) list.append(el('p', { textContent: 'Aucun produit pour le moment. Ajoutez le premier.' }));
    } catch (e) { list.append(el('p', { textContent: 'Erreur de chargement.' })); }
  }
  async function reload() { last = null; list.replaceChildren(); await load(true); }

  addBtn.onclick = () => openForm(null);
  more.onclick = () => load(false);
  load(true);
}
