import { supabase } from './supabase-client.js';
export { imagenProducto } from './image-assets.js';
import { lineasCarrito } from './cart-products.js';
import { authErrorMessage } from './auth-diagnostics.js';
export { vincularItem, lineasCarrito, normalizarCarrito } from './cart-products.js';
export { supabase };
export { authCallback } from './supabase-client.js';
export { authDiagnostics, authErrorMessage } from './auth-diagnostics.js';
export { tiempoPedido } from './order-time.js';
const selection = '*, detalle_pedido(*, producto(nombre))';
let guestSessionRequest;
function unwrap({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}
export async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError') throw new Error(authErrorMessage(error, 'verificar la sesión'));
  if (!data.user) throw new Error('Este navegador todavía no tiene una compra asociada. Añade productos y confirma tu pedido.');
  return data.user;
}
export async function asegurarClienteCompra() {
  if (!guestSessionRequest) {
    guestSessionRequest = (async () => {
      const current = await supabase.auth.getUser();
      if (current.error && current.error.name !== 'AuthSessionMissingError') throw new Error(authErrorMessage(current.error, 'comprobar el comprador'));
      if (current.data.user) return current.data.user;
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw new Error(authErrorMessage(error, 'preparar la compra como invitado'));
      if (!data.session || !data.user?.id) throw new Error('No se pudo preparar una sesión de compra válida.');
      return data.user;
    })().finally(() => { guestSessionRequest = null; });
  }
  return guestSessionRequest;
}
export async function catalogo() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await supabase.from('producto').select('*').eq('disponible', true).order('nombre').retry(false)
      .abortSignal(AbortSignal.timeout(5000));
    if (!result.error) return result.data;
    const temporary = result.status === 0 || result.status === 429 || result.status >= 500;
    console.warn('Consulta de catálogo fallida', { attempt: attempt + 1, status: result.status, code: result.error.code });
    if (!temporary || attempt === 2) return unwrap(result);
    await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
  }
}
export async function verificarCliente() {
  const user = await getUser();
  const profile = unwrap(await supabase.from('cliente').select('id_cliente').eq('id_cliente', user.id).maybeSingle());
  if (!profile) throw new Error('La cuenta Auth existe, pero falta su registro cliente. Revisa el trigger de vinculación; no vuelvas a registrar la cuenta.');
  return profile;
}
export async function pedidos() {
  await getUser();
  return unwrap(await supabase.from('pedido').select(selection).order('fecha_hora', { ascending: false }).limit(50));
}
export async function paginaPedidos(page = 0, pageSize = 20) {
  if (!Number.isInteger(page) || page < 0 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new Error('Paginación inválida.');
  await getUser();
  const rows = unwrap(await supabase.from('pedido').select(selection)
    .order('fecha_hora', { ascending: false }).order('id_pedido', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize));
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize, page };
}
export async function pedido(id) {
  if (/^BH-[0-9A-F]{32}$/i.test(id)) { const h=id.slice(3).toLowerCase(); id=`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`; }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('El identificador del pedido debe ser un UUID completo.');
  await getUser();
  const data = unwrap(await supabase.from('pedido').select(selection).eq('id_pedido', id).maybeSingle());
  if (!data) throw new Error('Pedido no disponible para esta cuenta.');
  return data;
}
export async function crearPedido(cart, direccion, entrega, pago, nombre, telefono) {
  nombre = nombre?.trim(); telefono = telefono?.trim();
  if (!nombre || nombre.length < 2 || nombre.length > 120 || !/^[+0-9 ()-]{7,25}$/.test(telefono || '') || telefono.replace(/\D/g, '').length < 7) {
    throw new Error('Introduce tu nombre y un teléfono válido de al menos 7 dígitos.');
  }
  const products = await catalogo();
  const lines = lineasCarrito(cart, products);
  const user = await asegurarClienteCompra();
  // Un reintento tras perder la respuesta reutiliza el ID; nunca se duplica el pedido.
  const signature = JSON.stringify([user.id, lines, direccion, entrega, pago, nombre, telefono]);
  let pending;
  try { pending = JSON.parse(sessionStorage.getItem('burgerhausPendingRequest')); } catch { /* se renueva */ }
  if (pending?.signature !== signature) pending = { signature, id: crypto.randomUUID() };
  sessionStorage.setItem('burgerhausPendingRequest', JSON.stringify(pending));
  const id = unwrap(await supabase.rpc('crear_pedido_contacto', { p_lineas: lines, p_direccion: direccion, p_entrega: entrega, p_pago: pago, p_request_id: pending.id, p_nombre: nombre, p_telefono: telefono }));
  const saved = await pedido(id);
  sessionStorage.removeItem('burgerhausPendingRequest');
  return saved;
}
export async function cambiarCantidad(id, detalle, cantidad) {
  const result = unwrap(await supabase.rpc('cambiar_cantidad', { p_pedido: id, p_detalle: detalle, p_cantidad: cantidad }));
  if (result !== id) throw new Error('La modificación no se confirmó.');
  const saved = await pedido(id);
  if (!saved.detalle_pedido.some(line => line.id_detalle === detalle && line.cantidad === cantidad)) throw new Error('No se pudo verificar la cantidad guardada.');
  return saved;
}
export async function cancelarPedido(id) {
  const result = unwrap(await supabase.rpc('cancelar_pedido', { p_pedido: id }));
  if (result !== id) throw new Error('La cancelación no se confirmó.');
  const saved = await pedido(id);
  if (saved.estado !== 'cancelado') throw new Error('No se pudo verificar la cancelación.');
  return saved;
}
export async function esPersonal() {
  return unwrap(await supabase.rpc('es_personal')) === true;
}
export async function estimarPedido(id, preparacion, transporte) {
  unwrap(await supabase.rpc('estimar_pedido',{p_pedido:id,p_preparacion:preparacion,p_transporte:transporte}));
  return pedido(id);
}
export async function cambiarEstado(id, estado) {
  const result = unwrap(await supabase.rpc('cambiar_estado_personal', { p_pedido: id, p_estado: estado }));
  if (result !== id) throw new Error('El cambio no se confirmó.');
  const saved = await pedido(id);
  if (saved.estado !== estado) throw new Error('No se pudo verificar el nuevo estado.');
  return saved;
}
