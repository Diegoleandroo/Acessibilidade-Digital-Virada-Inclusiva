// Conversa com o back-end (server.js).
const cache = new Map();

export async function get(caminho, { semCache = false } = {}) {
  if (!semCache && cache.has(caminho)) return cache.get(caminho);
  const r = await fetch(`/api/${caminho}`);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || `Erro ${r.status}`);
  const dados = await r.json();
  if (!semCache) cache.set(caminho, dados);
  return dados;
}

export async function post(caminho, corpo) {
  const r = await fetch(`/api/${caminho}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || `Erro ${r.status}`);
  return r.json();
}
