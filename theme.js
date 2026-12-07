// Run before styles: first visits are dark, explicit choices survive navigation.
(() => {
    let theme = 'dark';
    try { if (localStorage.getItem('burgerhausTheme') === 'light') theme = 'light'; } catch {}
    const apply = value => {
        document.documentElement.dataset.theme = value;
        document.documentElement.style.colorScheme = value;
        document.body?.classList.toggle('dark-mode', value === 'dark');
        const button = document.getElementById('theme-toggle-btn');
        button?.setAttribute('aria-pressed', String(value === 'dark'));
    };
    window.burgerhausTheme = { apply, toggle() {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        apply(next);
        try { localStorage.setItem('burgerhausTheme', next); } catch {}
    } };
    apply(theme);
    document.addEventListener('DOMContentLoaded', () => apply(document.documentElement.dataset.theme));
})();
