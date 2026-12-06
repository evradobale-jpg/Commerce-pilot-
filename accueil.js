import { db } from './firebase-init.js';
import { collection, query, orderBy, limit, where, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const fmt = n => Number(n || 0).toLocaleString('fr-FR');
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
};

const CSS = `
.ac-hero{background:linear-gradient(135deg,var(--blue-d),var(--blue) 60%,var(--green));color:#fff;border-radius:18px;padding:22px 20px;margin-bottom:16px}
.ac-hero small{opacity:.85;text-transform:capitalize}
.ac-hero h1{margin:4px 0 14px}
.ac-hero .row{display:flex;gap:10px;flex-wrap:wrap}
.ac-hero button{width:auto;background:#fff;color:var(--blue-d);min-height:42px;padding:0 16px;border:0;border-radius:10px;font-weight:600;font-size:.95rem;font-family:inherit;cursor:pointer}
.ac-hero button.alt{background:rgba(255,255,255,.18);color:#fff}
.ac-day{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px}
.ac-day div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;border-left:5px solid var(--green)}
.ac-day div+div{border-left-color:var(--blue)}
.ac-day small{display:block;color:var(--mute);font-size:.82rem}
.ac-day b{font-size:1.4rem;letter-spacing:-.02em}
.ac-kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px}
@media(min-width:700px){.ac-kpis{grid-template-columns:repeat(4,1fr)}}
.ac-kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;border-top:4px solid var(--blue)}
.ac-kpi.g{border-top-color:var(--green)}
.ac-kpi.r{border-top-color:var(--red)}
.ac-kpi small{display:block;color:var(--mute);font-size:.82rem}
.ac-kpi b{font-size:1.35rem;letter-spacing:-.02em}
.ac-alerts{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}
.ac-alerts h2{font-size:1.05rem;margin-bottom:8px}
.ac-alerts div{display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--line)}
`;

export async function mount(root, ctx) {
  const h = new Date().getHours();
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const sell = el('button', { textContent: '+ Nouvelle vente' });
  sell.onclick = () => (location.hash = 'ventes');
  const add = el('button', { className: 'alt', textContent: '+ Produit' });
  add.onclick = () => (location.hash = 'produits');
  root.append(
    el('style', { textContent: CSS }),
    el('div', { className: 'ac-hero' },
      el('small', { textContent: date }),
      el('h1', { textContent: (h < 18 ? 'Bonjour ' : 'Bonsoir ') + ctx.name }),
      el('div', { className: 'row' }, sell, add))
  );

  const stat = (label) => {
    const v = el('b', { textContent: '…' });
    return [el('div', {}, el('small', { textContent: label }), v), v];
  };
  const [d1, vCa] = stat('Chiffre d’affaires du jour');
  const [d2, vBen] = stat('Bénéfice du jour');
  root.append(el('div', { className: 'ac-day' }, d1, d2));

  const kpi = (label, cls = '') => {
    const v = el('b', { textContent: '…' });
    return [el('div', { className: 'ac-kpi ' + cls }, el('small', { textContent: label }), v), v];
  };
  const [k1, v1] = kpi('Produits');
  const [k2, v2] = kpi('Valeur du stock (achat)');
  const [k3, v3] = kpi('Bénéfice potentiel', 'g');
  const [k4, v4] = kpi('Stock bas', 'r');
  const alerts = el('div', { className: 'ac-alerts' });
  root.append(el('div', { className: 'ac-kpis' }, k1, k2, k3, k4), alerts);

  const day = new Date().toLocaleDateString('en-CA');
  try {
    const [sales, prods] = await Promise.all([
      getDocs(query(collection(db, 'shops', ctx.shopId, 'sales'), where('day', '==', day), limit(300))),
      getDocs(query(collection(db, 'shops', ctx.shopId, 'products'), orderBy('createdAt', 'desc'), limit(100)))
    ]);
    let ca = 0, ben = 0;
    sales.forEach(d => { ca += d.data().total; ben += d.data().profit; });
    vCa.textContent = fmt(ca) + ' F';
    vBen.textContent = fmt(ben) + ' F';

    let stock = 0, profit = 0; const low = [];
    prods.forEach(d => {
      const p = d.data();
      stock += p.buy * p.qty; profit += (p.sell - p.buy) * p.qty;
      if (p.qty <= p.min) low.push(p);
    });
    v1.textContent = prods.size >= 100 ? '100+' : prods.size;
    v2.textContent = fmt(stock) + ' F';
    v3.textContent = fmt(profit) + ' F';
    v4.textContent = low.length;
    alerts.append(el('h2', { textContent: 'Alertes de stock' }));
    if (!low.length) alerts.append(el('p', { textContent: 'Aucun produit en rupture. Tout va bien.' }));
    low.slice(0, 5).forEach(p => alerts.append(el('div', {}, el('span', { textContent: p.name }), el('b', { textContent: p.qty + ' restant(s)' }))));
  } catch (e) { alerts.textContent = 'Impossible de charger les chiffres.'; }
                       }
