// El catálogo remoto y los eventos se inicializan en ../app.js.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#menu-filters a').forEach(link => {
        link.classList.toggle('active', new URL(link.href).pathname === window.location.pathname);
    });
});
