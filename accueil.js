import { db } from './firebase-init.js';
import { collection, query, orderBy, limit, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const fmt = n => Number(n || 0).toLocaleString('fr-FR');
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
};

const CSS = `
.ac-hero{background:linear-gradient(135deg,var(--blue-d),var(--blue) 60%,var(--green));color:#fff;border-radius:18px;padding:22px 20px;margin-bottom:16px}
.ac-hero small{opacity:.85;text-transform:capitalize}
.ac-hero h1{margin:4px 0 14px}
.ac-hero button{width:auto;background:#fff;color:var(--blue-d);min-height:42px;padding:0 16px;border:0;border-radius:10px;font-weight:600;font-size:.95rem;font-family:inherit;cursor:pointer}
.ac-kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px}
@media(min-width:700px){.ac-kpis{grid-template-columns:repeat(4,1fr)}}
.ac-kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;border-top:4px solid var(--blue)}
.ac-kpi.g{border-top-color:var(--green)}
.ac-kpi.r{border-top-color:var(--red)}
.ac-kpi small{display:block;color:var(--mute);font-size:.82rem}
.ac-kpi b{font-size:1.35rem;letter-spacing:-.02em}
.ac-soon{border:2px dashed var(--line);border-radius:14px;padding:14px;color:var(--mute);margin-bottom:16px;text-align:center}
.ac-alerts{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}
.ac-alerts h2{font-size:1.05rem;margin-bottom:8px}
.ac-alerts div{display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--line)}
`;

export async function mount(root, ctx) {
  const h = new Date().getHours();
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const go = el('button', { textContent: '+ Ajouter un produit' });
  go.onclick = () => (location.hash = 'produits');
  root.append(
    el('style', { textContent: CSS }),
    el('div', { className: 'ac-hero' },
      el('small', { textContent: date }),
      el('h1', { textContent: (h < 18 ? 'Bonjour ' : 'Bonsoir ') + ctx.name }),
      go)
  );

  const kpi = (label, cls = '') => {
    const v = el('b', { textContent: '…' });
    return [el('div', { className: 'ac-kpi ' + cls }, el('small', { textContent: label }), v), v];
  };
  const [k1, v1] = kpi('Produits');
  const [k2, v2] = kpi('Valeur du stock (achat)');
  const [k3, v3] = kpi('Bénéfice potentiel', 'g');
  const [k4, v4] = kpi('Stock bas', 'r');
  const soon = el('div', { className: 'ac-soon', textContent: 'Ventes du jour : disponibles avec le module Ventes' });
  const alerts = el('div', { className: 'ac-alerts' });
  root.append(el('div', { className: 'ac-kpis' }, k1, k2, k3, k4), soon, alerts);

  try {
    const snap = await getDocs(query(collection(db, 'shops', ctx.shopId, 'products'), orderBy('createdAt', 'desc'), limit(100)));
    let stock = 0, profit = 0; const low = [];
    snap.forEach(d => {
      const p = d.data();
      stock += p.buy * p.qty; profit += (p.sell - p.buy) * p.qty;
      if (p.qty <= p.min) low.push(p);
    });
    v1.textContent = snap.size >= 100 ? '100+' : snap.size;
    v2.textContent = fmt(stock) + ' F';
    v3.textContent = fmt(profit) + ' F';
    v4.textContent = low.length;
    alerts.append(el('h2', { textContent: 'Alertes de stock' }));
    if (!low.length) alerts.append(el('p', { textContent: 'Aucun produit en rupture. Tout va bien.' }));
    low.slice(0, 5).forEach(p => alerts.append(el('div', {}, el('span', { textContent: p.name }), el('b', { textContent: p.qty + ' restant(s)' }))));
  } catch (e) { alerts.textContent = 'Impossible de charger les chiffres.'; }
            }
