(function () {
    'use strict';
    const appRoot = new URL('.', document.currentScript.src);
    const loadApi = () => import(window.burgerhausApiUrl || new URL('assets/generated/supabase-client.js', appRoot).href)
        .catch(() => { throw new Error('No se pudo cargar la conexión de pedidos. Recarga la página o inténtalo más tarde.'); });

    function initializeApp() {
        document.querySelector('.nav')?.setAttribute('id','main-nav');
        const alias=(oldId,newId)=>{const el=document.getElementById(oldId);if(el&&!document.getElementById(newId))el.id=newId;};
        alias('cart-icon','cart-toggle-btn');
        const navList=document.querySelector('.nav__list');
        for(const [part,label] of [['Rastreo de pedido/rastreo.html','Historial de pedidos']])if(navList && ![...navList.querySelectorAll('a')].some(link=>decodeURIComponent(link.href).includes(part))){const li=document.createElement('li');const link=document.createElement('a');link.href=new URL(part,appRoot).href;link.className='nav__link';link.textContent=label;li.append(link);navList.append(li);}
        const cartControl=document.getElementById('cart-toggle-btn');
        if(cartControl && cartControl.tagName!=='BUTTON'){cartControl.setAttribute('role','button');cartControl.tabIndex=0;cartControl.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();cartControl.click();}});}
        document.querySelector('#cart-toggle-btn')?.setAttribute('aria-label','Abrir carrito');
        document.querySelector('.cart__badge')?.classList.add('cart-badge');
        if(!document.getElementById('notification-container')){const alerts=document.createElement('div');alerts.id='notification-container';alerts.setAttribute('role','status');document.body.append(alerts);}
        document.querySelectorAll('dialog .modal__close').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
        document.querySelectorAll('a[href="#"]').forEach(link=>{link.setAttribute('aria-disabled','true');link.addEventListener('click',event=>{event.preventDefault();showNotification('Este enlace aún no tiene un destino configurado.',true);});});
        document.querySelectorAll('i[class*="fa-"]').forEach(icon=>icon.setAttribute('aria-hidden','true'));
        const navIcons={Inicio:'house','Menú':'utensils','Sobre Nosotros':'circle-info','Historial de pedidos':'clock-rotate-left','Rastrear Pedido':'clock-rotate-left',Contacto:'phone'};
        function pictogram(control,label,icon){
            control.classList.add('header-icon');control.setAttribute('aria-label',label);control.setAttribute('title',label);control.dataset.tooltip=label;
            const glyph=document.createElement('i');glyph.className='fa-solid fa-'+icon;glyph.setAttribute('aria-hidden','true');
            const text=document.createElement('span');text.className='header-sr-only';text.textContent=label;
            control.replaceChildren(glyph,text);
        }
        document.querySelectorAll('.nav__link').forEach(link=>{
            const label=link.textContent.trim();if(label==='Iniciar Sesión'){link.closest('li').remove();return;}
            pictogram(link,label,navIcons[label]||'circle-info');
            const target=new URL(link.href);if(target.pathname===location.pathname && target.hash===location.hash)link.setAttribute('aria-current','page');
        });
        function markCurrentSection(){
            const normalize=path=>path.endsWith('/')?path+'index.html':path;
            document.querySelectorAll('.nav__link').forEach(link=>{const target=new URL(link.href);link.removeAttribute('aria-current');if(normalize(target.pathname)===normalize(location.pathname)&&target.hash===location.hash)link.setAttribute('aria-current','page');});
        }
        markCurrentSection();window.addEventListener('hashchange',markCurrentSection);
        let login=document.getElementById('login-btn');
        if(!login){login=document.createElement('button');login.id='login-btn';login.type='button';const area=document.getElementById('user-area');if(area)area.replaceChildren(login);else document.querySelector('.header__actions').prepend(login);}
        login.classList.remove('desktop-only');pictogram(login,'Mis pedidos','clock-rotate-left');
        pictogram(document.getElementById('theme-toggle-btn'),'Cambiar tema oscuro/claro','moon');
        const headerCart=document.getElementById('cart-toggle-btn');const badge=headerCart.querySelector('.cart-badge,.cart__badge');pictogram(headerCart,'Abrir carrito','cart-shopping');if(badge)headerCart.append(badge);
        const toggle=document.getElementById('hamburger-btn');pictogram(toggle,'Abrir menú de navegación','bars');toggle.setAttribute('aria-controls','main-nav');toggle.setAttribute('aria-expanded','false');
        document.addEventListener('keydown',event=>{if(event.key==='Escape'){document.getElementById('main-nav').classList.remove('active');toggle.classList.remove('active');toggle.setAttribute('aria-expanded','false');}});
        const SHIPPING_COST = 15;
        let cart = [];
        let catalogProducts = [];
        let linkCartItem;
        let validateCart;
        try {
            const saved = JSON.parse(localStorage.getItem('burgerhausCart') || '[]');
            if (Array.isArray(saved)) cart = saved.filter(item => typeof item.title === 'string' && Number.isInteger(item.quantity) && item.quantity > 0 && Number.isFinite(item.price)).map(item => ({ ...item, quantity: Math.min(100, item.quantity) }));
        } catch { /* carrito local inválido */ }
        let currentProduct = {
            title: '',
            basePrice: 0,
            quantity: 1
        };

        const elements = {
            notificationContainer: document.getElementById('notification-container'),
            themeToggleButton: document.getElementById('theme-toggle-btn'),
            hamburgerButton: document.getElementById('hamburger-btn'),
            mainNav: document.getElementById('main-nav'),
            cartBadge: document.querySelector('.cart-badge'),
            cartToggleButton: document.getElementById('cart-toggle-btn'),
            cartDrawer: document.getElementById('cart-drawer'),
            cartCloseButton: document.querySelector('.cart-drawer__close'),
            cartItemsContainer: document.getElementById('cart-items-container'),
            cartSubtotal: document.getElementById('cart-subtotal'),
            cartShipping: document.getElementById('cart-shipping'),
            cartTotal: document.getElementById('cart-total'),
            cartError: document.getElementById('cart-error-msg'),
            checkoutButton: document.getElementById('checkout-btn'),
            checkoutModal: document.getElementById('checkout-modal'),
            checkoutCloseButton: document.getElementById('close-checkout'),
            checkoutForm: document.getElementById('checkout-form'),
            trackingModal: document.getElementById('tracking-modal'),
            trackingCloseButton: document.getElementById('close-tracking'),
            trackingCode: document.getElementById('track-code'),
            infoModal: document.getElementById('info-modal'),
            infoCloseButton: document.getElementById('close-info'),
            infoTitle: document.getElementById('info-title'),
            infoDescription: document.getElementById('info-desc'),
            infoQuantity: document.getElementById('info-cantidad'),
            infoPrice: document.getElementById('info-total-price'),
            infoAddButton: document.getElementById('info-add-btn'),
            infoIncrementButton: document.getElementById('info-btn-sumar'),
            infoDecrementButton: document.getElementById('info-btn-restar'),
            loginButton: document.getElementById('login-btn'),
            loginModal: document.getElementById('login-modal'),
            loginCloseButton: document.getElementById('close-login'),
            loginForm: document.getElementById('login-form'),
            heroOrderButton: document.getElementById('hero-order-btn'),
            menuSection: document.getElementById('menu')
        };

        const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
        const productCards = Array.from(document.querySelectorAll('.product-card'));
        const extraCheckboxes = Array.from(document.querySelectorAll('.extra-checkbox'));

        function parsePrice(value) {
            const cleanedValue = String(value || '').replace(/[^\d.]/g, '');
            const parsedPrice = Number.parseFloat(cleanedValue);

            return Number.isFinite(parsedPrice) ? parsedPrice : 0;
        }

        function formatPrice(value) {
            const safeValue = Number.isFinite(value) ? value : 0;
            return `Bs. ${safeValue.toFixed(2)}`;
        }

        function showNotification(message, isError) {
            const container = elements.notificationContainer;
            if (!container) return;

            const notification = document.createElement('div');
            notification.setAttribute('role', isError ? 'alert' : 'status');
            notification.className = isError ? 'notification error' : 'notification';
            notification.textContent = String(message || '');
            container.appendChild(notification);

            window.setTimeout(function () {
                if (notification.parentNode) notification.remove();
            }, 3000);
        }

        function openDialog(dialog) {
            if (!dialog || typeof dialog.showModal !== 'function') return false;

            try {
                if (!dialog.open) dialog.showModal();
                return true;
            } catch (error) {
                return false;
            }
        }

        function closeDialog(dialog) {
            if (!dialog || typeof dialog.close !== 'function') return false;

            try {
                if (dialog.open) dialog.close();
                return true;
            } catch (error) {
                return false;
            }
        }

        function getCardData(card) {
            if (!card) return { title: 'Producto', price: 0, description: '' };

            const titleElement = card.querySelector('h3');
            const priceElement = card.querySelector('.price');
            const rawPrice = card.getAttribute('data-price') || (priceElement ? priceElement.textContent : '');

            return {
                title: titleElement && titleElement.textContent ? titleElement.textContent.trim() : 'Producto',
                price: parsePrice(rawPrice),
                description: card.getAttribute('data-desc') || ''
            };
        }

        function getExtraTotal() {
            return extraCheckboxes.reduce(function (total, checkbox) {
                if (!checkbox || !checkbox.checked) return total;
                return total + parsePrice(checkbox.getAttribute('data-price'));
            }, 0);
        }

        function updateInfoModalPrice() {
            const quantity = Math.max(1, Number.parseInt(currentProduct.quantity, 10) || 1);
            const total = (currentProduct.basePrice + getExtraTotal()) * quantity;

            if (elements.infoQuantity) elements.infoQuantity.textContent = String(quantity);
            if (elements.infoPrice) elements.infoPrice.textContent = total.toFixed(2);
        }

        function addToCart(title, price, quantity, personalizaciones = []) {
            if (!linkCartItem) { showNotification('Espera a que se cargue el catálogo de Supabase.', true); return false; }
            const safeTitle = String(title || 'Producto').trim() || 'Producto';
            const safeQuantity = Math.max(1, Number.parseInt(quantity, 10) || 1);
            let linked;
            try { linked = linkCartItem({ title: safeTitle, quantity: safeQuantity, personalizaciones }, catalogProducts); }
            catch (error) { showNotification(error.message, true); return false; }
            const next = cart.map(item => ({ ...item }));
            const existingItem = next.find(function (item) {
                return JSON.stringify([item.productIds, item.personalizaciones || []]) === JSON.stringify([linked.productIds, linked.personalizaciones]);
            });

            if (existingItem) {
                existingItem.quantity += safeQuantity;
            } else {
                next.push(linked);
            }
            try { validateCart(next, catalogProducts); }
            catch (error) { showNotification(error.message, true); return false; }
            cart = next;
            renderCart();
            return true;
        }

        function createCartButton(label, action, index, className) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = className;
            button.dataset.cartAction = action;
            button.dataset.index = String(index);
            button.textContent = label;
            return button;
        }

        function renderCart() {
            try { localStorage.setItem('burgerhausCart', JSON.stringify(cart)); } catch { /* almacenamiento no disponible */ }
            const totalItems = cart.reduce(function (total, item) {
                return total + (Number.isFinite(item.quantity) ? item.quantity : 0);
            }, 0);

            if (elements.cartBadge) elements.cartBadge.textContent = String(totalItems);
            elements.cartToggleButton?.setAttribute('aria-label', `Abrir carrito, ${totalItems} productos`);

            const subtotal = cart.reduce(function (total, item) {
                const price = Number.isFinite(item.price) ? item.price : 0;
                const quantity = Number.isFinite(item.quantity) ? item.quantity : 0;
                return total + price * quantity;
            }, 0);

            if (elements.cartSubtotal) elements.cartSubtotal.textContent = formatPrice(subtotal);
            const shipping = cart.length && elements.checkoutForm?.querySelector('[name="deliveryMethod"]:checked')?.value !== 'pickup' ? SHIPPING_COST : 0;
            if (elements.cartShipping) elements.cartShipping.textContent = formatPrice(shipping);
            if (elements.cartTotal) {
                elements.cartTotal.textContent = formatPrice(cart.length > 0 ? subtotal + shipping : 0);
            }

            const container = elements.cartItemsContainer;
            if (!container) return;

            container.replaceChildren();

            if (cart.length === 0) {
                const emptyMessage = document.createElement('p');
                emptyMessage.className = 'cart__empty-msg';
                emptyMessage.textContent = 'Tu carrito esta vacio.';
                container.appendChild(emptyMessage);
                return;
            }

            if (elements.cartError) elements.cartError.classList.add('hidden');

            cart.forEach(function (item, index) {
                const itemElement = document.createElement('div');
                itemElement.className = 'cart-item';

                const header = document.createElement('div');
                header.className = 'cart-item__header';

                const title = document.createElement('span');
                title.className = 'cart-item__title';
                title.textContent = item.title;

                const itemTotal = document.createElement('span');
                itemTotal.className = 'cart-item__total';
                itemTotal.textContent = formatPrice(item.price * item.quantity);

                const controls = document.createElement('div');
                controls.className = 'cart-item__controls';

                const decreaseButton = createCartButton('-', 'decrease', index, 'btn-restar btn btn--secondary cart-item__control');

                const quantity = document.createElement('span');
                quantity.className = 'cart-item__quantity';
                quantity.textContent = String(item.quantity);

                const increaseButton = createCartButton('+', 'increase', index, 'btn-sumar btn btn--secondary cart-item__control');

                const removeButton = createCartButton('x', 'remove', index, 'btn-eliminar cart-item__remove');
                removeButton.setAttribute('aria-label', `Eliminar ${item.title}`);

                header.append(title, itemTotal);
                controls.append(decreaseButton, quantity, increaseButton, removeButton);
                itemElement.append(header, controls);
                container.appendChild(itemElement);
            });
        }

        function handleCartControl(event) {
            const target = event.target instanceof Element ? event.target.closest('[data-cart-action]') : null;
            if (!target) return;

            const index = Number.parseInt(target.dataset.index || '', 10);
            const action = target.dataset.cartAction;
            if (!Number.isInteger(index) || !cart[index]) return;

            if (action === 'increase') {
                try { validateCart(cart.map((item, i) => ({ ...item, quantity: item.quantity + (i === index ? 1 : 0) })), catalogProducts); }
                catch (error) { return showNotification(error.message, true); }
                cart[index].quantity += 1;
            } else if (action === 'decrease') {
                if (cart[index].quantity > 1) {
                    cart[index].quantity -= 1;
                } else {
                    cart.splice(index, 1);
                }
            } else if (action === 'remove') {
                cart.splice(index, 1);
            } else {
                return;
            }

            renderCart();
        }

        if (elements.themeToggleButton) {
            elements.themeToggleButton.addEventListener('click', function () {
                window.burgerhausTheme.toggle();
                const icon = elements.themeToggleButton.querySelector('i');
                if (!icon) return;

                icon.classList.toggle('fa-moon', !document.body.classList.contains('dark-mode'));
                icon.classList.toggle('fa-sun', document.body.classList.contains('dark-mode'));
            });
        }

        if (elements.hamburgerButton && elements.mainNav) {
            elements.hamburgerButton.addEventListener('click', function () {
                elements.mainNav.classList.toggle('active');
                elements.hamburgerButton.classList.toggle('active');
            });

            document.querySelectorAll('.nav__link').forEach(function (link) {
                link.addEventListener('click', function () {
                    elements.mainNav.classList.remove('active');
                    elements.hamburgerButton.classList.remove('active');
                });
            });
        }

        filterButtons.forEach(function (button) {
            button.addEventListener('click', function () {
                const filter = button.getAttribute('data-filter') || 'all';

                filterButtons.forEach(function (filterButton) {
                    filterButton.classList.toggle('active', filterButton === button);
                });

                productCards.forEach(function (card) {
                    const matchesFilter = card.dataset.available !== 'false' && (filter === 'all' || card.getAttribute('data-category') === filter);
                    card.style.display = matchesFilter ? 'flex' : 'none';
                });
            });
        });

        const detailPurchase = document.getElementById('product-detail-add-to-cart');
        if (detailPurchase) detailPurchase.disabled = true;
        document.querySelectorAll('.product-detail__qty-btn').forEach(button => { button.disabled = true; });
        document.querySelectorAll('.btn-add').forEach(function (button) {
            button.disabled = true;
            button.addEventListener('click', function (event) {
                const target = event.currentTarget instanceof Element ? event.currentTarget : null;
                const card = target ? target.closest('.product-card') : null;
                const product = getCardData(card);

                if (!addToCart(product.title, product.price, 1)) return;
                showNotification(`\u00a1${product.title} anadido al carrito!`, false);
            });
        });

        if (elements.cartItemsContainer) {
            elements.cartItemsContainer.addEventListener('click', handleCartControl);
        }

        const cartBackground = new Map();
        function closeCart() {
            if (!elements.cartDrawer) return;
            elements.cartDrawer.classList.remove('open');
            elements.cartDrawer.inert = true;
            elements.cartDrawer.setAttribute('aria-hidden', 'true');
            for (const [node, previous] of cartBackground) node.inert = previous;
            cartBackground.clear();
            elements.cartToggleButton?.setAttribute('aria-expanded', 'false');
            elements.cartToggleButton?.focus();
        }
        if (elements.cartDrawer) {
            elements.cartDrawer.inert = true;
            elements.cartDrawer.setAttribute('aria-hidden', 'true');
            elements.cartDrawer.setAttribute('role', 'dialog');
            elements.cartDrawer.setAttribute('aria-modal', 'true');
            elements.cartDrawer.setAttribute('aria-label', 'Carrito de compras');
            elements.cartCloseButton?.setAttribute('aria-label', 'Cerrar carrito');
            document.addEventListener('keydown', event => {
                if (!elements.cartDrawer.classList.contains('open')) return;
                if (event.key === 'Escape') { event.preventDefault(); closeCart(); }
                if (event.key !== 'Tab') return;
                const controls = [...elements.cartDrawer.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled)')].filter(el => el.getClientRects().length);
                const first = controls[0], last = controls.at(-1);
                if (!elements.cartDrawer.contains(document.activeElement) || (!event.shiftKey && document.activeElement === last)) { event.preventDefault(); first?.focus(); }
                else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            });
        }

        if (elements.cartToggleButton && elements.cartDrawer) {
            elements.cartToggleButton.addEventListener('click', function () {
                elements.cartDrawer.inert = false;
                elements.cartDrawer.setAttribute('aria-hidden', 'false');
                elements.cartDrawer.classList.add('open');
                for (const node of document.body.children) {
                    if (node === elements.cartDrawer || node.contains(elements.cartDrawer) || node === elements.notificationContainer || node.tagName === 'SCRIPT') continue;
                    cartBackground.set(node, node.inert); node.inert = true;
                }
                elements.cartToggleButton.setAttribute('aria-expanded', 'true');
                elements.cartCloseButton?.focus();
            });
        }

        if (elements.cartCloseButton && elements.cartDrawer) {
            elements.cartCloseButton.addEventListener('click', function () {
                closeCart();
            });
        }

        if (elements.checkoutButton) {
            elements.checkoutButton.addEventListener('click', function () {
                if (cart.length === 0) {
                    if (elements.cartError) elements.cartError.classList.remove('hidden');
                    showNotification('\u00a1Error: el carrito esta vacio!', true);
                    return;
                }

                if (elements.cartError) elements.cartError.classList.add('hidden');
                try { if (!validateCart) throw new Error('Espera a que se cargue el catálogo.'); validateCart(cart, catalogProducts); }
                catch (error) { showNotification(error.message, true); return; }
                closeCart();

                if (!openDialog(elements.checkoutModal)) {
                    showNotification('No fue posible abrir el formulario de pago.', true);
                }
            });
        }

        if (elements.checkoutCloseButton) {
            elements.checkoutCloseButton.addEventListener('click', function () {
                closeDialog(elements.checkoutModal);
            });
        }

        if (elements.trackingCloseButton) {
            elements.trackingCloseButton.addEventListener('click', function () {
                closeDialog(elements.trackingModal);
            });
        }

        if (elements.checkoutForm) {
            elements.checkoutForm.addEventListener('submit', async function (event) {
                event.preventDefault();

                if (cart.length === 0) {
                    showNotification('\u00a1Error: el carrito esta vacio!', true);
                    return;
                }

                const submit = elements.checkoutForm.querySelector('[type="submit"]');
                if (submit.disabled) return;
                submit.disabled = true;
                const label = submit.textContent;
                submit.textContent = 'Guardando pedido…';
                try {
                    const api = await loadApi();
                    const saved = await api.crearPedido(cart, (document.getElementById('address') || document.getElementById('user-address')).value,
                        elements.checkoutForm.querySelector('[name="deliveryMethod"]:checked')?.value || 'delivery',
                        document.getElementById('payment-method')?.value || 'cash',
                        document.getElementById('user-name')?.value || document.getElementById('full-name')?.value,
                        document.getElementById('user-phone')?.value || document.getElementById('phone')?.value);
                    cart = [];
                    renderCart();
                    closeDialog(elements.checkoutModal);
                    elements.checkoutForm.reset();
                    window.location.href = new URL(`Rastreo de pedido/rastreo.html?orderId=${saved.id_pedido}`, appRoot).href;
                } catch (error) {
                    showNotification(error.message, true);
                } finally {
                    submit.disabled = false;
                    submit.textContent = label;
                }
            });
        }

        function openProductInfo(event) {
                const target = event.currentTarget instanceof Element ? event.currentTarget : null;
                const card = target ? target.closest('.product-card') : null;
                const product = getCardData(card);

                currentProduct = {
                    title: product.title,
                    basePrice: product.price,
                    quantity: 1
                };

                if (elements.infoTitle) elements.infoTitle.textContent = product.title;
                if (elements.infoDescription) elements.infoDescription.textContent = product.description;

                extraCheckboxes.forEach(function (checkbox) {
                    checkbox.checked = false;
                    const label = checkbox.closest('label');
                    if (label) label.hidden = ['bebida', 'acompanamiento'].includes(card?.dataset.category);
                });

                updateInfoModalPrice();

                if (!openDialog(elements.infoModal)) {
                    showNotification('No fue posible abrir los detalles del producto.', true);
                }
        }
        document.querySelectorAll('.btn-info').forEach(button => button.addEventListener('click', openProductInfo));

        if (elements.infoCloseButton) {
            elements.infoCloseButton.addEventListener('click', function () {
                closeDialog(elements.infoModal);
            });
        }

        if (elements.infoIncrementButton) {
            elements.infoIncrementButton.addEventListener('click', function () {
                if (currentProduct.quantity >= 100) return showNotification('Máximo 100 unidades por producto.', true);
                currentProduct.quantity += 1;
                updateInfoModalPrice();
            });
        }

        if (elements.infoDecrementButton) {
            elements.infoDecrementButton.addEventListener('click', function () {
                currentProduct.quantity = Math.max(1, currentProduct.quantity - 1);
                updateInfoModalPrice();
            });
        }

        extraCheckboxes.forEach(function (checkbox) {
            checkbox.addEventListener('change', updateInfoModalPrice);
        });

        if (elements.infoAddButton) {
            elements.infoAddButton.addEventListener('click', function () {
                if (!currentProduct.title) {
                    showNotification('Selecciona un producto antes de anadirlo.', true);
                    return;
                }

                const selectedExtras = extraCheckboxes.reduce(function (names, checkbox) {
                    if (!checkbox.checked) return names;

                    const label = checkbox.closest('label');
                    const name = label && label.textContent ? label.textContent.split('(')[0].trim() : '';
                    if (name) names.push(name);
                    return names;
                }, []);
                const itemName = selectedExtras.length > 0
                    ? `${currentProduct.title} (+ ${selectedExtras.join(', ')})`
                    : currentProduct.title;
                const unitPrice = currentProduct.basePrice + getExtraTotal();

                if (!addToCart(itemName, unitPrice, currentProduct.quantity)) return;
                closeDialog(elements.infoModal);
                showNotification(`\u00a1${currentProduct.title} anadido al pedido!`, false);
            });
        }

        if (elements.loginButton) {
            elements.loginButton.addEventListener('click', function () {
                window.location.href=new URL('Rastreo de pedido/rastreo.html',appRoot).href;
            });
        }

        if (elements.loginCloseButton) {
            elements.loginCloseButton.addEventListener('click', function () {
                closeDialog(elements.loginModal);
            });
        }

        if (elements.loginForm && elements.loginModal?.contains(elements.loginForm)) {
            elements.loginForm.addEventListener('submit', function (event) {
                event.preventDefault();
                window.location.href = new URL('Usuario/login.html', appRoot).href;
            });
        }

        if (elements.heroOrderButton && elements.menuSection) {
            elements.heroOrderButton.addEventListener('click', function () {
                elements.menuSection.scrollIntoView({ behavior: 'smooth' });
            });
        }

        renderCart();
        elements.hamburgerButton?.addEventListener('click',()=>elements.hamburgerButton.setAttribute('aria-expanded',elements.mainNav.classList.contains('active')));
        window.burgerhausTheme.apply(document.documentElement.dataset.theme || 'dark');
        document.getElementById('cart-tax')?.closest('.summary__row')?.remove();
        elements.checkoutForm?.querySelectorAll('[name="deliveryMethod"]').forEach(input => input.addEventListener('change', renderCart));
        const menuHost = document.getElementById('menu-grid') || document.querySelector('.product-detail__container');
        if (elements.infoAddButton) elements.infoAddButton.disabled = true;
        const menuStatus = document.createElement('p');
        menuStatus.id = 'menu-loading-status'; menuStatus.className = 'menu-status';
        menuStatus.setAttribute('role', 'status'); menuStatus.setAttribute('aria-live', 'polite');
        menuStatus.textContent = 'Cargando nuestro menú…';
        if (menuHost) { menuHost.before(menuStatus); menuHost.setAttribute('aria-busy', 'true'); }
        const retryMenu = document.createElement('button');
        retryMenu.type = 'button'; retryMenu.className = 'btn btn--secondary';
        retryMenu.textContent = 'Reintentar'; retryMenu.hidden = true;
        menuStatus.after(retryMenu);
        retryMenu.onclick = () => refreshMenu();
        function refreshMenu() {
        retryMenu.hidden = true;
        menuStatus.hidden = false; menuStatus.dataset.state = 'loading';
        menuStatus.setAttribute('role', 'status');
        menuStatus.textContent = 'Cargando nuestro menú…';
        menuHost?.setAttribute('aria-busy', 'true');
        let menuTimeout;
        const menuRequest = loadApi().then(async api => ({ api, products: await api.catalogo() }));
        const menuDeadline = new Promise((_, reject) => {
            menuTimeout = setTimeout(() => reject(new Error('El menú está tardando demasiado en cargar. Comprueba tu conexión y recarga la página.')), 20000);
        });
        Promise.race([menuRequest, menuDeadline]).finally(() => clearTimeout(menuTimeout)).then(async ({ api, products }) => {
            catalogProducts = products;
            linkCartItem = api.vincularItem;
            validateCart = api.lineasCarrito;
            const oldCart = JSON.stringify(cart.map(item => [item.productIds, item.quantity]));
            cart = api.normalizarCarrito(cart, products);
            if (oldCart !== JSON.stringify(cart.map(item => [item.productIds, item.quantity])) && oldCart !== '[]') showNotification('Actualizamos tu carrito: máximo 100 unidades por producto y solo productos disponibles.', true);
            for (const checkbox of extraCheckboxes) {
                const name = checkbox.closest('label')?.textContent.split('(')[0].trim();
                const product = products.find(p => p.nombre === name);
                if (product) checkbox.dataset.price = product.precio_catalogo;
            }
            renderCart();
            const grid = document.getElementById('menu-grid');
            if (grid && productCards.length) {
                const template = productCards[0];
                for (const product of products.filter(product => product.categoria !== 'extra')) {
                    if (productCards.some(card => card.querySelector('h3')?.textContent.trim() === product.nombre)) continue;
                    const card = template.cloneNode(true);
                    card.dataset.category = product.categoria;
                    card.dataset.desc = product.descripcion || '';
                    card.querySelector('h3').textContent = product.nombre;
                    const image = card.querySelector('img'); api.imagenProducto(image, product.imagen, appRoot); image.alt = product.nombre;
                    image.onerror = () => { image.onerror = null; image.removeAttribute('srcset'); image.src = new URL('assets/product-placeholder.svg', appRoot).href; };
                    card.querySelector('.btn-add').onclick = () => { if (addToCart(product.nombre, Number(product.precio_catalogo), 1)) showNotification('Producto añadido al carrito.', false); };
                    card.querySelector('.btn-info').onclick = product.nombre === 'The Haus Double'
                        ? () => { window.location.href = new URL('Menú/detalle-producto.html', appRoot).href; }
                        : openProductInfo;
                    productCards.push(card);grid.append(card);
                }
            }
            if (grid && productCards.length === 0) {
                // Reutilizar las imágenes y descripciones existentes de la portada.
                const metadata = new Map();
                try {
                    const response = await fetch(new URL('assets/generated/catalog.json', appRoot), { signal: AbortSignal.timeout(8000) });
                    if (response.ok) {
                        Object.entries(await response.json()).forEach(([name, data]) => metadata.set(name, data));
                    }
                } catch { /* El catálogo remoto sigue disponible. */ }
                const path = decodeURIComponent(window.location.pathname);
                const category = path.endsWith('/combos.html') ? 'combo' : path.endsWith('/hamburguesas.html') ? 'hamburguesa' : path.endsWith('/bebidas.html') ? 'bebida' : path.endsWith('/acompanamientos.html') ? 'acompanamiento' : null;
                const visible = products.filter(product => {
                    return product.categoria === category;
                });
                grid.replaceChildren();
                if (!visible.length) {
                    const empty = document.createElement('p');
                    empty.textContent = 'Esta categoría todavía no tiene productos disponibles. Puedes elegir hamburguesas y combos del menú.';
                    grid.append(empty);
                }
                for (const product of visible) {
                    const card = document.createElement('article');
                    card.className = 'product-card';
                    const title = document.createElement('h3'); title.textContent = product.nombre;
                    const details = { description: product.descripcion || metadata.get(product.nombre)?.description, image: product.imagen || metadata.get(product.nombre)?.image };
                    const image = document.createElement('img'); image.alt = product.nombre;
                    api.imagenProducto(image, details?.image || 'assets/product-placeholder.svg', appRoot);
                    image.onerror = () => { image.onerror = null; image.removeAttribute('srcset'); image.src = new URL('assets/product-placeholder.svg', appRoot).href; };
                    const description = document.createElement('p'); description.textContent = details?.description || '';
                    const price = document.createElement('p'); price.className = 'price'; price.textContent = formatPrice(Number(product.precio_catalogo));
                    const add = document.createElement('button'); add.className = 'btn btn--primary'; add.textContent = 'Añadir al pedido';
                    add.onclick = () => { if (addToCart(product.nombre, Number(product.precio_catalogo), 1)) showNotification('Producto añadido al carrito.', false); };
                    card.append(image, title, description, price, add); grid.append(card);
                }
            }
            const detailAdd = document.getElementById('product-detail-add-to-cart');
            if (detailAdd) {
                const name = document.querySelector('.product-detail__name').textContent.trim();
                const product = products.find(p => p.nombre === name);
                if (!product) throw new Error('Este producto no está disponible en el catálogo.');
                let quantity = 1;
                const chosen = () => [...document.querySelectorAll('[name="extra"]:checked')].map(el => {
                    const found = products.find(p => p.nombre === el.dataset.name);
                    if (!found) throw new Error('Extra no disponible.');
                    return found;
                });
                const update = () => {
                    document.getElementById('product-detail-quantity').textContent = quantity;
                    document.getElementById('product-detail-total').textContent = formatPrice((Number(product.precio_catalogo) + chosen().reduce((sum, p) => sum + Number(p.precio_catalogo), 0)) * quantity);
                };
                document.querySelectorAll('.product-detail__qty-btn').forEach(button => button.onclick = () => {
                    if (button.dataset.action === 'increase' && quantity >= 100) return showNotification('Máximo 100 unidades por producto.', true);
                    quantity = Math.max(1, Math.min(100, quantity + (button.dataset.action === 'increase' ? 1 : -1))); update();
                });
                document.querySelectorAll('[name="extra"]').forEach(el => el.onchange = update);
                detailAdd.onclick = () => {
                    const extras = chosen();
                    const custom = document.querySelector('[name="remove"][value="onion"]:checked') ? ['sin_cebolla'] : [];
                    if (!addToCart(name + (extras.length ? ` (+ ${extras.map(p => p.nombre).join(', ')})` : ''), Number(product.precio_catalogo) + extras.reduce((sum, p) => sum + Number(p.precio_catalogo), 0), quantity, custom)) return;
                    showNotification('Producto añadido al carrito.', false);
                };
                update();
                detailAdd.disabled = false;
                document.querySelectorAll('.product-detail__qty-btn').forEach(button => { button.disabled = false; });
            }
            for (const card of productCards) {
                const product = products.find(p => p.nombre === card.querySelector('h3')?.textContent.trim());
                card.dataset.available = product ? 'true' : 'false';
                if (!product) { card.style.display = 'none'; continue; }
                if (product) {
                    card.dataset.price = product.precio_catalogo;
                    card.querySelectorAll('.btn-add').forEach(button => { button.disabled = false; });
                    const price = card.querySelector('.price');
                    if (price) price.textContent = formatPrice(Number(product.precio_catalogo));
                }
            }
            document.body.dataset.catalogReady = 'true';
            menuStatus.hidden = true;
            menuHost?.setAttribute('aria-busy', 'false');
            if (elements.infoAddButton) elements.infoAddButton.disabled = false;
            const { data, error: sessionError } = await api.supabase.auth.getUser();
            if (sessionError && sessionError.name !== 'AuthSessionMissingError') throw new Error(api.authErrorMessage(sessionError, 'verificar la sesión después de abrir la página'));
            const area = document.getElementById('user-area');
            if ((area || elements.loginButton) && data.user && !data.user.is_anonymous) {
                const logout = document.createElement('button');
                logout.className = 'btn btn--secondary';
                pictogram(logout,'Cerrar sesión','user');
                logout.onclick = async () => {
                    const { error } = await api.supabase.auth.signOut({ scope: 'local' });
                    if (error) return showNotification(error.message, true);
                    localStorage.removeItem('burgerhausUser');
                    sessionStorage.removeItem('burgerhausPendingRequest');
                    window.location.replace(new URL('Usuario/login.html', appRoot).href);
                };
                const profile = document.createElement('a');
                profile.className = 'btn btn--secondary'; profile.textContent = 'Mi perfil';
                profile.href = new URL('Usuario/login.html?perfil=1', appRoot).href;
                if (area) area.replaceChildren(profile, logout);
                else { const account=document.createElement('div'); account.append(profile,logout); elements.loginButton.replaceWith(account); }
            }
        }).catch(error => {
            if (document.body.dataset.catalogReady !== 'true') {
                menuStatus.textContent = 'No pudimos cargar el menú. Comprueba tu conexión y pulsa Reintentar.';
                retryMenu.hidden = false;
                console.warn('Catálogo no disponible', { name: error.name, time: new Date().toISOString() });
                menuStatus.dataset.state = 'error'; menuStatus.setAttribute('role', 'alert');
                menuHost?.setAttribute('aria-busy', 'false');
            }
            const failureMessage = document.body.dataset.catalogReady === 'true' ? error.message : menuStatus.textContent;
            const grid = document.getElementById('menu-grid');
            if (grid && !productCards.length) { const message = document.createElement('p'); message.textContent = failureMessage; grid.replaceChildren(message); }
            showNotification(failureMessage, true);
        });
        }
        refreshMenu();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeApp);
    } else {
        initializeApp();
    }
}());
