import { escapeHtml } from './util.js';
import { showToast } from './ui.js';

export function initPanorama(map) {
    const content = document.getElementById('panorama-content');
    if (!content) return;

    let activeTab = false;
    let popup = null;
    let loaded = false;

    async function load() {
        if (popup) { popup.remove(); popup = null; }
        content.innerHTML = '<div class="item-sub" style="padding:8px 4px">Поиск панорам…</div>';

        const c = map.getCenter();
        const url = `https://api.openstreetcam.org/2.0/photo/?lat=${c.lat}&lng=${c.lng}&radius=100&itemsPerPage=5`;

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`KartaView HTTP ${res.status}`);
            const data = await res.json();
            const photos = (data.result && data.result.data) || [];

            if (!photos.length) {
                content.innerHTML = '<div class="item-sub" style="padding:8px 4px">Панорам рядом нет</div>';
                return;
            }

            content.innerHTML = '';
            photos.slice(0, 3).forEach((photo) => {
                const imgUrl = photo.lthUrl || photo.thumbUrl || photo.lthThumbUrl;
                if (!imgUrl) return;

                const img = document.createElement('img');
                img.src = imgUrl;
                img.className = 'panorama-thumb';
                img.loading = 'lazy';
                img.alt = 'Панорама';

                const wrap = document.createElement('button');
                wrap.type = 'button';
                wrap.className = 'panorama-item';
                wrap.appendChild(img);

                wrap.addEventListener('click', () => {
                    popup = new maplibregl.Popup({ maxWidth: '420px' })
                        .setLngLat([photo.lng, photo.lat])
                        .setHTML(
                            `<div class="popup-card">` +
                            `<img src="${imgUrl}" style="width:100%;border-radius:8px;margin-bottom:8px">` +
                            `<div class="item-sub">${escapeHtml(photo.captureDate || '')}</div>` +
                            `</div>`
                        )
                        .addTo(map);
                });

                content.appendChild(wrap);
            });
        } catch (e) {
            console.warn('Panorama error:', e);
            content.innerHTML = '<div class="item-sub" style="padding:8px 4px;color:var(--red)">Панорамы недоступны</div>';
            showToast('KartaView API недоступен');
        }
    }

    document.querySelectorAll('.dock-btn[data-tab]').forEach((btn) => {
        if (btn.dataset.tab === 'panorama') {
            btn.addEventListener('click', () => {
                activeTab = true;
                if (!loaded) { loaded = true; setTimeout(load, 50); }
            });
        }
    });

    map.on('moveend', () => {
        if (activeTab && loaded) load();
    });
}
