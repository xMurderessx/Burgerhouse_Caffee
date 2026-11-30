// Los nombres sirven para presentar productos y migrar borradores antiguos.
// Una vez vinculado, el carrito conserva siempre los UUID del catálogo.
export function vincularItem(item, products) {
  let selected;
  if (Array.isArray(item.productIds) && item.productIds.length) {
    selected = item.productIds.map(id => products.find(product => product.id_producto === id));
  } else {
    const [base, extras] = item.title.split(' (+ ');
    const names = [base, ...(extras ? extras.replace(/\)$/, '').split(', ') : [])];
    selected = names.map(name => products.find(product => product.nombre === name));
  }
  if (!selected?.length || selected.some(product => !product)) throw new Error('Un producto del carrito ya no está disponible. Retíralo para continuar.');
  const personalizaciones = item.personalizaciones || [];
  if (!Array.isArray(personalizaciones) || personalizaciones.some(value => value !== 'sin_cebolla') || personalizaciones.length > 1
      || (personalizaciones.length && selected[0].nombre !== 'The Haus Double')) throw new Error('Personalización no disponible.');
  return {
    ...item,
    personalizaciones,
    productIds: selected.map(product => product.id_producto),
    title: selected[0].nombre + (selected.length > 1 ? ` (+ ${selected.slice(1).map(product => product.nombre).join(', ')})` : '') + (personalizaciones.length ? ' · Sin cebolla' : ''),
    price: selected.reduce((sum, product) => sum + Number(product.precio_catalogo), 0),
  };
}

export function lineasCarrito(cart, products) {
  if (!Array.isArray(cart) || !cart.length) throw new Error('El carrito está vacío.');
  const quantities = new Map();
  const variants = new Map();
  for (const item of cart) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) throw new Error('La cantidad debe estar entre 1 y 100.');
    if (!Array.isArray(item.productIds) || !item.productIds.length) throw new Error('Actualiza el carrito para vincular sus productos con Supabase.');
    const linked = vincularItem(item, products);
    for (const [index, id] of linked.productIds.entries()) {
      if (!products.some(product => product.id_producto === id)) throw new Error('Un producto del carrito ya no está disponible.');
      const next = (quantities.get(id) || 0) + item.quantity;
      if (next > 100) throw new Error('Máximo 100 unidades por producto.');
      quantities.set(id, next);
      const custom = index === 0 ? linked.personalizaciones : [];
      const key = JSON.stringify([id, custom]);
      const line = variants.get(key) || { producto_id: id, cantidad: 0, ...(custom.length ? { personalizaciones: custom } : {}) };
      line.cantidad += item.quantity;
      variants.set(key, line);
    }
  }
  if (variants.size > 100) throw new Error('Máximo 100 líneas por pedido.');
  return [...variants].sort(([a], [b]) => a.localeCompare(b)).map(([, line]) => line);
}

// Repara borradores antiguos que ya excedían el límite, sin subirlo en servidor.
export function normalizarCarrito(cart, products) {
  const accepted = [], quantities = new Map();
  for (const item of cart) {
    try {
      const linked = vincularItem(item, products);
      const ids = [...new Set(linked.productIds)];
      linked.quantity = Math.min(Math.max(0, Math.floor(Number(item.quantity) || 0)), ...ids.map(id => 100 - (quantities.get(id) || 0)));
      if (!linked.quantity) continue;
      lineasCarrito([...accepted, linked], products);
      accepted.push(linked);
      ids.forEach(id => quantities.set(id, (quantities.get(id) || 0) + linked.quantity));
    } catch { /* Producto o personalización que ya no se vende. */ }
  }
  return accepted;
}
