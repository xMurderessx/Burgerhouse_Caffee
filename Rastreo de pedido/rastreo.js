const trackingRoot = new URL('../', document.currentScript.src);
document.addEventListener('DOMContentLoaded', async () => {
    const status = document.getElementById('current-status');
    const summary = document.querySelector('.order-items');
    const total = document.querySelector('.order-total strong');
    const timer = document.querySelector('.timer-display');
    const display = document.getElementById('display-order-id');
    const input = document.getElementById('order-id-input');
    const lookup = document.getElementById('track-order-btn');
    const feedback = document.createElement('p');
    feedback.setAttribute('role', 'status');
    document.querySelector('.track-heading').after(feedback);
    const orderDate = document.createElement('time');
    orderDate.id = 'order-date';
    document.querySelector('.track-subtitle').after(orderDate);
    const actions = document.createElement('div');
    actions.className = 'order-card';
    document.querySelector('.summary-card').append(actions);
    const history = document.createElement('div');
    history.className = 'order-card';
    document.querySelector('.details-column').append(history);
    const infoCards = document.querySelectorAll('.details-column .info-card');
    const customer = infoCards[0].querySelector('div:last-child');
    const address = infoCards[1].querySelector('div:last-child');
    function text(tag, value) { const el = document.createElement(tag); el.textContent = value; return el; }
    const money = value => 'Bs. ' + Number(value).toFixed(2);
    const date = value => new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/La_Paz' }).format(new Date(value));
    const labels = { pendiente: 'Pedido recibido', preparacion: 'En preparación', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' };
    let api, user, staff = false, busy = false, historyPage = 0, currentOrder;
    const estimateInfo=text('p',''); estimateInfo.id='estimate-info'; orderDate.after(estimateInfo);
    const copyCode=button('Copiar código',async()=>{try{await navigator.clipboard.writeText(currentOrder.codigo);feedback.textContent='Código copiado.';}catch{feedback.textContent='Selecciona y copia el código mostrado.';}});
    copyCode.hidden=true; estimateInfo.after(copyCode);
    function tick(){ if(currentOrder && api){timer.textContent=api.tiempoPedido(currentOrder);timer.parentElement.querySelector('span').textContent='Tiempo estimado restante';} }
    const clockInterval=setInterval(tick,10000);
    const refreshInterval=setInterval(()=>{if(!document.hidden && !busy && currentOrder && !['cancelado','entregado'].includes(currentOrder.estado)) run(async()=>{render(await api.pedido(currentOrder.id_pedido));});},30000);
    window.addEventListener('pagehide',()=>{clearInterval(clockInterval);clearInterval(refreshInterval);});
    function empty() {
        currentOrder=null; copyCode.hidden=true; estimateInfo.textContent='';
        summary.replaceChildren(text('p', 'Selecciona un pedido para consultar sus datos.'));
        actions.replaceChildren(); total.textContent = '—'; status.textContent = 'Sin pedido seleccionado'; display.textContent = '—';
        orderDate.textContent = ''; orderDate.removeAttribute('datetime');
        timer.textContent = '—';
        timer.parentElement.querySelector('span').textContent = 'Sin tiempo estimado';
        document.querySelector('.track-subtitle').textContent = 'Consulta tus pedidos guardados y su estado actual.';
        document.querySelector('.status-note').textContent = '';
        document.querySelector('.item-count').textContent = '';
        customer.replaceChildren(text('h2', 'Cliente'), text('p', '—'));
        address.replaceChildren(text('h2', 'Entrega'), text('p', '—'));
        document.querySelectorAll('.step').forEach(step => step.classList.remove('active', 'completed'));
        document.getElementById('stepper-progress').style.width = '0%';
    }
    function button(label, handler) {
        const el = text('button', label); el.type = 'button'; el.className = 'btn btn--secondary';
        el.disabled = busy; el.onclick = handler; return el;
    }
    async function run(action) {
        if (busy) return;
        busy = true; feedback.textContent = 'Consultando Supabase…';
        document.querySelectorAll('.track-shell button').forEach(el => el.disabled = true);
        try { await action(); feedback.textContent = 'Datos consultados y verificados.'; }
        catch (error) { feedback.textContent = error.message; }
        finally { busy = false; document.querySelectorAll('.track-shell button').forEach(el => el.disabled = false); }
    }
    function render(order) {
        currentOrder=order; copyCode.hidden=false;
        display.textContent = order.codigo; input.value = order.codigo;
        document.querySelector('.status-note').textContent = order.estado === 'cancelado'
            ? `Este pedido está cancelado. Número de pedido: ${order.codigo}`
            : `¡Tu pedido se registró correctamente! Tu número de pedido es: ${order.codigo}`;
        document.querySelector('.status-note').setAttribute('role', 'status');
        estimateInfo.textContent=order.estimada_para ? `Preparación estimada: ${order.preparacion_minutos} min · Transporte estimado: ${order.transporte_minutos} min · Objetivo: ${date(order.estimada_para)}. Estimación, no garantía.` : 'Personal aún no ha asignado una estimación.';
        tick();
        orderDate.dateTime = order.fecha_hora; orderDate.textContent = 'Fecha: ' + date(order.fecha_hora) + ' (Bolivia)';
        status.textContent = labels[order.estado] || order.estado;
        total.textContent = money(Number(order.total) + Number(order.costo_envio));
        document.querySelector('.item-count').textContent = order.detalle_pedido.reduce((sum, line) => sum + line.cantidad, 0) + ' unidades';
        summary.replaceChildren(); actions.replaceChildren();
        customer.replaceChildren(text('h2', 'Cliente'), text('p', order.nombre_cliente || 'Cliente'), text('p', order.telefono_cliente || ''));
        address.replaceChildren(text('h2', order.metodo_entrega === 'pickup' ? 'Retiro en local' : 'Dirección de entrega'), text('p', order.direccion), text('p', 'Pago: ' + (order.metodo_pago === 'cash' ? 'Efectivo' : 'Tarjeta (sin cobro en este sitio)')));
        const stepIndex = ['pendiente', 'preparacion', 'en_camino', 'entregado'].indexOf(order.estado);
        document.querySelectorAll('.step').forEach((step, i) => { step.classList.toggle('active', i === stepIndex); step.classList.toggle('completed', i < stepIndex); });
        document.getElementById('stepper-progress').style.width = Math.max(0, stepIndex / 3 * 100) + '%';
        for (const line of order.detalle_pedido) {
            const row = text('div', ''); row.className = 'order-item';
            row.append(text('h3', line.producto.nombre), text('p', line.cantidad + ' × ' + money(line.precio_aplicado)), text('strong', money(line.cantidad * Number(line.precio_aplicado))));
            if (line.personalizaciones?.includes('sin_cebolla')) row.append(text('p', 'Sin cebolla'));
            if (order.estado === 'pendiente' && order.cliente_id === user.id) {
                const quantity = document.createElement('input'); quantity.type = 'number'; quantity.min = '1'; quantity.max = '100'; quantity.step = '1'; quantity.value = line.cantidad;
                quantity.setAttribute('aria-label', 'Cantidad de ' + line.producto.nombre);
                row.append(quantity, button('Guardar cantidad', () => {
                    if (!quantity.reportValidity()) return;
                    run(async () => { render(await api.cambiarCantidad(order.id_pedido, line.id_detalle, Number(quantity.value))); await list(); });
                }));
            }
            summary.append(row);
        }
        summary.append(text('p', 'Productos: ' + money(order.total) + ' · Envío: ' + money(order.costo_envio)));
        if (order.estado === 'pendiente' && order.cliente_id === user.id) actions.append(button('Cancelar pedido', () => {
            if (window.confirm('¿Cancelar este pedido? El registro se conservará.')) run(async () => { render(await api.cancelarPedido(order.id_pedido)); await list(); });
        }));
        if (staff) {
            if(!['entregado','cancelado'].includes(order.estado)) {
                const prep=document.createElement('input'); prep.type='number';prep.min='1';prep.max='240';prep.placeholder='Preparación (min)';prep.value=order.preparacion_minutos||'';prep.setAttribute('aria-label','Preparación en minutos');
                const transport=document.createElement('input');transport.type='number';transport.min='0';transport.max='240';transport.placeholder='Transporte (min)';transport.value=order.transporte_minutos??(order.metodo_entrega==='pickup'?0:'');transport.setAttribute('aria-label','Transporte en minutos');
                actions.append(prep,transport,button('Guardar estimación',()=>{if(!prep.value || !transport.value || !prep.reportValidity() || !transport.reportValidity()) return;run(async()=>render(await api.estimarPedido(order.id_pedido,Number(prep.value),Number(transport.value))));}));
            }
            const transitions = { pendiente: ['preparacion', 'cancelado'], preparacion: ['en_camino', 'cancelado'], en_camino: ['entregado'] };
            for (const state of transitions[order.estado] || []) actions.append(button('Personal: ' + labels[state], () => {
                if (state === 'cancelado' && !window.confirm('¿Cancelar este pedido?')) return;
                run(async () => { render(await api.cambiarEstado(order.id_pedido, state)); await list(); });
            }));
        }
        const url = new URL(window.location.href); url.searchParams.set('orderId', order.id_pedido); window.history.replaceState(null, '', url);
    }
    async function load(id) {
        empty();
        if (!api || !user) throw new Error('Inicia sesión para consultar tu historial.');
        render(await api.pedido(id));
    }
    async function list() {
        const result = await api.paginaPedidos(historyPage);
        history.id = 'order-history';
        history.replaceChildren(text('h2', staff ? 'Administración de pedidos' : 'Mis pedidos'));
        history.append(text('p', staff ? 'Personal autorizado · pedidos de todos los clientes.' : 'Compras guardadas en tu cuenta.'));
        if (!result.items.length) history.append(text('p', 'No hay pedidos disponibles en esta página.'));
        for (const order of result.items) {
            const units = order.detalle_pedido.reduce((sum, line) => sum + line.cantidad, 0);
            const label = `${order.codigo}\n${date(order.fecha_hora)} · ${labels[order.estado]}\n${order.detalle_pedido.map(line=>line.cantidad+' × '+line.producto.nombre).join(', ')}\n${units} unidades · ${money(Number(order.total) + Number(order.costo_envio))}\n${api.tiempoPedido(order)} · Ver detalles`;
            const item = button(label, () => run(() => load(order.id_pedido)));
            item.dataset.orderId = order.id_pedido;
            history.append(item);
        }
        history.append(text('p', `Página ${historyPage + 1} · hasta 20 pedidos por página`));
        if (historyPage > 0) history.append(button('Página anterior', () => run(async () => {
            historyPage--; try { await list(); } catch (error) { historyPage++; throw error; }
        })));
        if (result.hasMore) history.append(button('Página siguiente', () => run(async () => {
            historyPage++; try { await list(); } catch (error) { historyPage--; throw error; }
        })));
        history.append(button('Actualizar historial', () => run(list)));
    }
    empty();
    lookup.onclick = () => run(() => load(input.value.trim()));
    await run(async () => {
        api = await import(window.burgerhausApiUrl || new URL('assets/generated/supabase-client.js', trackingRoot).href)
            .catch(() => { throw new Error('Supabase no está configurado. Completa .env.local y ejecuta build:supabase.'); });
        user = await api.getUser(); staff = await api.esPersonal(); await list();
        document.querySelector('.track-subtitle').textContent = staff
            ? 'Personal autorizado: consulta pedidos y gestiona sus estados.'
            : 'Consulta tus compras, sus importes y el estado de cada pedido.';
        const id = new URLSearchParams(window.location.search).get('orderId'); if (id) await load(id);
    });
});
