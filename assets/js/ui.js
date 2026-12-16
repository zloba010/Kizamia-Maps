let activeTab = 'search';
let toastTimer = null;

export function initUI() {
    document.querySelectorAll('.dock-btn[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    });

    const collapseBtn = document.getElementById('dock-collapse');
    const panel = document.getElementById('panel');

    if (collapseBtn && panel) {
        collapseBtn.addEventListener('click', () => {
            panel.classList.toggle('collapsed');
        });
    }
}

export function activateTab(name) {
    activeTab = name;

    document.querySelectorAll('.dock-btn[data-tab]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === name);
    });

    document.querySelectorAll('.tab-content').forEach((content) => {
        content.classList.toggle('active', content.dataset.tabContent === name);
    });

    const panel = document.getElementById('panel');
    if (panel && panel.classList.contains('collapsed')) {
        panel.classList.remove('collapsed');
    }
}

export function showToast(message, ms = 2600) {
    const el = document.getElementById('toast');
    if (!el) return;

    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function hideLoader() {
    const loader = document.getElementById('map-loader');
    if (loader) loader.classList.add('hidden');
}
