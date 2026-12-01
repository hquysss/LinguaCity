// Small DOM helpers shared by the UI modules.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
