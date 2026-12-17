import { escapeHtml } from './util.js';
import { showToast } from './ui.js';

const CATEGORIES = {
    cafe: 'amenity=cafe',
    restaurant: 'amenity=restaurant',
    pharmacy: 'amenity=pharmacy',
    bank: 'amenity=atm',
    fuel: 'amenity=fuel',
    shop: 'shop=supermarket',
    parking: 'amenity=parking',
    hospital: 'amenity=hospital'
};

export function initPOI(map) {
    const select = document.getElementById('poi-category');
    const list = document.getElementById('poi-list');
    if (!select || !list) return;

    let markers = [];
    let activeTab = false;
    let currentCtrl = null;

    function clearMarkers() {
        markers.forEach((m) => m.remove());
        markers = [];
    }

    async function load() {
        const key = select.value;
        const query = CATEGORIES[key];
        if (!query) return;

        clearMarkers();
        if (currentCtrl) currentCtrl.abort();
        currentCtrl = new AbortController();

        list.innerHTML = '<div class="item-sub" style="padding:8px 4px">Загрузка…</div>';

        const c = map.getCenter();
        const r = 1500;
        const q = `[out:json][timeout:25];(` +
            `node[${query}](around:${r},${c.lat},${c.lng});` +
            `way[${query}](around:${r},${c.lat},${c.lng});` +
            `);out center 30;`;

        try {
            const res = await fetch('https://overpass-api.de/api/interpreter', {
                method: 'POST',
                body: 'data=' + encodeURIComponent(q),
                signal: currentCtrl.signal
            });
            if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
            const data = await res.json();
            const elements = (data.elements || []).filter((el) => el.tags && el.tags.name);

            list.innerHTML = '';

            if (!elements.length) {
                list.innerHTML = '<div class="item-sub" style="padding:8px 4px">Ничего не найдено рядом</div>';
                return;
            }

            elements.forEach((el) => {
                const lat = el.lat || (el.center && el.center.lat);
                const lon = el.lon || (el.center && el.center.lon);
                if (!lat || !lon) return;

                const name = el.tags.name;
                const addr = [el.tags['addr:street'], el.tags['addr:housenumber']].filter(Boolean).join(', ');

                const elMarker = document.createElement('div');
                elMarker.className = 'poi-marker';
                elMarker.innerHTML = '<span class="poi-dot"></span>';

                const marker = new maplibregl.Marker({ element: elMarker, anchor: 'center' })
                    .setLngLat([lon, lat])
                    .setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(
                        `<div class="popup-card">` +
                        `<div class="popup-title">${escapeHtml(name)}</div>` +
                        (addr ? `<div class="item-sub">${escapeHtml(addr)}</div>` : '') +
                        `</div>`
                    ))
                    .addTo(map);
                markers.push(marker);

                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'result-item';
                item.innerHTML =
                    `<span class="item-title">${escapeHtml(name)}</span>` +
                    (addr ? `<span class="item-sub">${escapeHtml(addr)}</span>` : '');
                item.addEventListener('click', () => {
                    map.flyTo({ center: [lon, lat], zoom: 16, duration: 1000 });
                    marker.togglePopup();
                });
                list.appendChild(item);
            });
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            console.error(e);
            list.innerHTML = '<div class="item-sub" style="padding:8px 4px;color:var(--red)">Ошибка загрузки</div>';
            showToast('Overpass временно недоступен');
        }
    }

    select.addEventListener('change', () => { if (activeTab) load(); });

    // Загружаем при первом открытии таба
    document.querySelectorAll('.dock-btn[data-tab]').forEach((btn) => {
        if (btn.dataset.tab === 'poi') {
            btn.addEventListener('click', () => {
                activeTab = true;
                setTimeout(() => { if (!markers.length) load(); }, 50);
            });
        }
    });
}
