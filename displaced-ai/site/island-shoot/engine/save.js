// Browser storage that never throws. Falls back to memory when storage is blocked.
const K = 'island-shoot:'; const mem = new Map();
export const Save = {
  get(k, d = null) { try { const v = localStorage.getItem(K + k); if (v !== null) return JSON.parse(v); } catch { /* blocked or broken */ } return mem.has(k) ? mem.get(k) : d; },
  set(k, v) { mem.set(k, v); try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } },
  remove(k) { mem.delete(k); try { localStorage.removeItem(K + k); } catch { /* blocked */ } },
  clear() { mem.clear(); try { for (const k of Object.keys(localStorage)) if (k.startsWith(K)) localStorage.removeItem(k); } catch { /* blocked */ } },
};
