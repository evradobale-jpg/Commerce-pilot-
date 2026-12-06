export function toast(msg, type = 'err') {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 4000);
}
export function busy(btn, on, label) {
  btn.disabled = on; if (label) btn.textContent = on ? 'Patientez…' : label;
}
