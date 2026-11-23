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
  return {
    ...item,
    productIds: selected.map(product => product.id_producto),
    title: selected[0].nombre + (selected.length > 1 ? ` (+ ${selected.slice(1).map(product => product.nombre).join(', ')})` : ''),
    price: selected.reduce((sum, product) => sum + Number(product.precio_catalogo), 0),
  };
}

export function lineasCarrito(cart, products) {
  if (!Array.isArray(cart) || !cart.length) throw new Error('El carrito está vacío.');
  const quantities = new Map();
  for (const item of cart) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) throw new Error('La cantidad debe estar entre 1 y 100.');
    if (!Array.isArray(item.productIds) || !item.productIds.length) throw new Error('Actualiza el carrito para vincular sus productos con Supabase.');
    for (const id of item.productIds) {
      if (!products.some(product => product.id_producto === id)) throw new Error('Un producto del carrito ya no está disponible.');
      const next = (quantities.get(id) || 0) + item.quantity;
      if (next > 100) throw new Error('Máximo 100 unidades por producto.');
      quantities.set(id, next);
    }
  }
  return [...quantities].sort(([a], [b]) => a.localeCompare(b)).map(([producto_id, cantidad]) => ({ producto_id, cantidad }));
}
