/**
 * Small DOM helpers + toast notifications.
 */

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2), value);
    } else if (value != null) {
      node.setAttribute(key, value);
    }
  }
  for (const child of children.flat()) {
    if (child == null) continue;
    node.append(child.nodeType ? child : document.createTextNode(child));
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

const TOAST_TTL_MS = 4200;

let toastHost = null;

function getToastHost() {
  if (!toastHost) toastHost = document.getElementById('toasts');
  return toastHost;
}

/**
 * Show a transient toast.
 * @param {string} message
 * @param {{type?:'success'|'danger'|'info', actionLabel?:string, onAction?:()=>void}} [opts]
 */
export function toast(message, opts = {}) {
  const host = getToastHost();
  if (!host) return;

  const node = el('div', { class: `toast ${opts.type || 'info'}`, role: 'status' }, message);
  if (opts.actionLabel && typeof opts.onAction === 'function') {
    node.append(
      el('button', { type: 'button', onclick: () => { opts.onAction(); dismiss(); } }, opts.actionLabel)
    );
  }

  let timer = setTimeout(dismiss, TOAST_TTL_MS);
  function dismiss() {
    clearTimeout(timer);
    node.style.transition = 'opacity 0.2s';
    node.style.opacity = '0';
    setTimeout(() => node.remove(), 200);
  }
  host.append(node);
}
