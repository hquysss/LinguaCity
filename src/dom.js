// Small DOM helpers shared by the UI modules.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="${import.meta.env.BASE_URL}icons.svg#${name}"/></svg>`;
}
