export function tiempoPedido(order, now=Date.now()) {
  if (order.estado==='cancelado') return 'Pedido cancelado';
  if (order.estado==='entregado') return 'Pedido entregado';
  if (!order.estimada_para) return 'Estimación pendiente del personal';
  const remaining=Math.max(0,Math.ceil((Date.parse(order.estimada_para)-now)/60000));
  return remaining ? `${remaining} min aprox.` : 'Estimación superada; el pedido continúa en curso';
}
