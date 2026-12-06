import { db } from './firebase-init.js';
import { collection, doc, addDoc, deleteDoc, runTransaction, query, orderBy, limit, startAfter,
  getDocs, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { toast, busy } from './ui.js';

const PAGE = 20;
const fmt = n => Number(n || 0).toLocaleString('fr-FR') + ' F';
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
};
const INPUT = 'width:100%;min-height:46px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font:inherit;background:#fff';

export function mount(root, ctx) {
  const col = collection(db, 'shops', ctx.shopId, 'customers');
  let last = null;

  const addBtn = el('button', { className: 'btn green', textContent: '+ Ajouter un client' });
  addBtn.style.margin = '12px 0';
  const formBox = el('div');
  const list = el('div');
  const more = el('button', { className: 'btn ghost', textContent: 'Voir plus' });
  more.style.cssText = 'display:none;margin:10px auto';
  root.append(el('h1', { textContent: 'Clients et dettes' }), addBtn, formBox, list, more);

  const input = (type, name, ph, extra = {}) => {
    const i = el('input', { type, name, placeholder: ph, ...extra });
    i.style.cssText = INPUT; return i;
  };

  // Ajouter un client
  addBtn.onclick = () => {
    const f = el('form', { className: 'card', noValidate: true });
    f.style.cssText = 'max-width:none;margin-bottom:16px';
    const name = input('text', 'name', 'Nom du client');
    const phone = input('tel', 'phone', 'Ex : 22997000000 (facultatif)', { inputMode: 'tel' });
    const save = el('button', { className: 'btn', type: 'submit', textContent: 'Enregistrer' });
    const cancel = el('button', { className: 'link', type: 'button', textContent: 'Annuler' });
    cancel.onclick = () => formBox.replaceChildren();
    f.append(el('label', { className: 'field' }, el('span', { textContent: 'Nom' }), name),
      el('label', { className: 'field' }, el('span', { textContent: 'Téléphone avec indicatif' }), phone), save, cancel);
    f.onsubmit = async e => {
      e.preventDefault();
      const n = name.value.trim().slice(0, 80);
      if (!n) return toast('Indiquez le nom du client.');
      busy(save, true, 'Enregistrer');
      try {
        await addDoc(col, { name: n, phone: phone.value.replace(/\D/g, '').slice(0, 15), debt: 0, createdAt: serverTimestamp() });
        toast('Client ajouté.', 'ok'); formBox.replaceChildren(); await reload();
      } catch (err) { toast('Enregistrement impossible.'); busy(save, false, 'Enregistrer'); }
    };
    formBox.replaceChildren(f); name.focus();
  };

  // Dette ou paiement
  function opForm(card, id, type) {
    card.querySelector('form')?.remove();
    const f = el('form', { noValidate: true });
    f.style.marginTop = '10px';
    const amt = input('number', 'amt', 'Montant (F CFA)', { min: '1', step: 'any', inputMode: 'decimal' });
    const note = input('text', 'note', 'Note (facultatif)', { maxLength: 60 });
    note.style.marginTop = '8px';
    const ok = el('button', { className: 'btn' + (type === 'dette' ? '' : ' green'), type: 'submit', textContent: type === 'dette' ? 'Ajouter la dette' : 'Enregistrer le paiement' });
    ok.style.marginTop = '8px';
    f.append(amt, note, ok);
    f.onsubmit = async e => {
      e.preventDefault();
      const a = +amt.value;
      if (!isFinite(a) || a <= 0) return toast('Montant invalide.');
      busy(ok, true);
      try {
        await runTransaction(db, async tx => {
          const ref = doc(col, id), snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('Client introuvable.');
          const debt = snap.data().debt || 0;
          const nd = type === 'dette' ? debt + a : debt - a;
          if (nd < 0) throw new Error('Le paiement dépasse la dette (' + fmt(debt) + ').');
          tx.update(ref, { debt: nd });
          tx.set(doc(collection(ref, 'ops')), { type, amount: a, note: note.value.trim(), createdAt: serverTimestamp() });
        });
        toast(type === 'dette' ? 'Dette ajoutée.' : 'Paiement enregistré.', 'ok'); await reload();
      } catch (err) { toast(err.message || 'Opération impossible.'); busy(ok, false); ok.textContent = type === 'dette' ? 'Ajouter la dette' : 'Enregistrer le paiement'; }
    };
    card.append(f); amt.focus();
  }

  function row(d) {
    const c = d.data(), debt = c.debt || 0;
    const r = el('div');
    r.style.cssText = 'background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px';
    const top = el('div'); top.style.cssText = 'display:flex;justify-content:space-between;gap:8px';
    const bal = el('b', { textContent: debt > 0 ? 'Doit ' + fmt(debt) : 'À jour' });
    bal.style.color = debt > 0 ? 'var(--red)' : 'var(--green)';
    top.append(el('b', { textContent: c.name }), bal);
    r.append(top);
    if (c.phone) { const s = el('small', { textContent: '+' + c.phone }); s.style.color = 'var(--mute)'; r.append(s); }
    const acts = el('div'); acts.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px';
    const btn = (t, fn, color) => { const b = el('button', { className: 'btn ghost', textContent: t }); if (color) b.style.color = color; b.onclick = fn; return b; };
    acts.append(btn('+ Dette', () => opForm(r, d.id, 'dette')));
    if (debt > 0) acts.append(btn('Paiement', () => opForm(r, d.id, 'paiement'), 'var(--green)'));
    if (debt > 0 && c.phone) {
      const msg = 'Bonjour ' + c.name + ', je vous rappelle votre solde de ' + fmt(debt) + ' à ' + ctx.name + '. Merci.';
      acts.append(btn('Rappel WhatsApp', () => window.open('https://wa.me/' + c.phone + '?text=' + encodeURIComponent(msg), '_blank')));
    }
    if (debt === 0) {
      const del = btn('Supprimer', async () => {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Confirmer ?'; return; }
        try { await deleteDoc(doc(col, d.id)); r.remove(); toast('Client supprimé.', 'ok'); }
        catch (e) { toast('Suppression impossible.'); }
      }, 'var(--red)');
      acts.append(del);
    }
    r.append(acts); return r;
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
      if (first && snap.empty) list.append(el('p', { textContent: 'Aucun client pour le moment. Ajoutez le premier.' }));
    } catch (e) { list.append(el('p', { textContent: 'Erreur de chargement.' })); }
  }
  async function reload() { last = null; list.replaceChildren(); await load(true); }
  more.onclick = () => load(false);
  load(true);
  }
