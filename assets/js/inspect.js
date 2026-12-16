import { reverseGeocode } from './geo.js';
import { escapeHtml, formatCoord } from './util.js';
import { activateTab } from './ui.js';
import { setRouteEndpoint } from './route.js';

export function initMapInspect(map) {
    let popup = null;
    let marker = null;
    let currentCtrl = null;
    const cache = new Map();

    function close() {
        if (currentCtrl) {
            currentCtrl.abort();
            currentCtrl = null;
        }
        if (popup) {
            popup.remove();
            popup = null;
        }
        if (marker) {
            marker.remove();
            marker = null;
        }
    }

    map.on('click', async (e) => {
        const features = map.queryRenderedFeatures(e.point);
        const relevant = features.find((f) => {
            if (!f.layer || !f.layer.id) return false;
            if (f.layer.id.startsWith('route-')) return false;
            const p = f.properties || {};
            return Boolean(p.name || p['name:ru'] || p.housenumber || p.street);
        });

        const { lng, lat } = e.lngLat;

        let featureTitle = '';
        if (relevant) {
            const p = relevant.properties || {};
            const name = p.name || p['name:ru'] || p.name_en;
            if (name) featureTitle = name;
            else if (p.street && p.housenumber) featureTitle = `${p.street}, ${p.housenumber}`;
            else if (p.housenumber) featureTitle = `Дом ${p.housenumber}`;
            else if (p.street) featureTitle = p.street;
        }

        close();

        if (currentCtrl) currentCtrl.abort();
        currentCtrl = new AbortController();
        const signal = currentCtrl.signal;

        // Маркер точки
        const el = document.createElement('div');
        el.className = 'map-pin inspect';
        el.innerHTML = '<span class="pin-core"></span>';

        marker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([lng, lat])
            .addTo(map);

        // Содержимое попапа
        const content = document.createElement('div');
        content.className = 'popup-card';
        content.innerHTML =
            `<div class="popup-title" data-role="title">${
                featureTitle ? escapeHtml(featureTitle) : 'Определяем место…'
            }</div>` +
            `<div class="item-sub" data-role="sub">${formatCoord(lat, lng)}</div>` +
            `<div class="popup-actions">` +
            `<button type="button" class="popup-btn" data-action="from">Отсюда</button>` +
            `<button type="button" class="popup-btn" data-action="to">Куда</button>` +
            `</div>`;

        popup = new maplibregl.Popup({
            offset: 14,
            closeButton: true,
            maxWidth: '300px'
        })
            .setLngLat([lng, lat])
            .setDOMContent(content)
            .addTo(map);

        const thisPopup = popup;

        popup.on('close', () => {
            if (popup === thisPopup) {
                popup = null;
                if (marker) {
                    marker.remove();
                    marker = null;
                }
            }
        });

        const titleEl = content.querySelector('[data-role="title"]');
        const subEl = content.querySelector('[data-role="sub"]');

        const place = {
            lon: lng,
            lat,
            title: featureTitle || formatCoord(lat, lng),
            subtitle: '',
            full: featureTitle || formatCoord(lat, lng),
            type: ''
        };

        content.querySelector('[data-action="from"]').addEventListener('click', () => {
            setRouteEndpoint('from', place);
            activateTab('route');
            if (popup) popup.remove();
        });

        content.querySelector('[data-action="to"]').addEventListener('click', () => {
            setRouteEndpoint('to', place);
            activateTab('route');
            if (popup) popup.remove();
        });

        // Reverse-геокодинг
        const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
        let rev = cache.get(key);

        if (!rev) {
            try {
                rev = await reverseGeocode(lng, lat, signal);
            } catch (err) {
                if (err && err.name === 'AbortError') return;
                console.warn(err);
            }
            if (rev) cache.set(key, rev);
        }

        if (!popup || popup !== thisPopup) return;

        if (rev) {
            if (!featureTitle) {
                titleEl.textContent = rev.title;
                place.title = rev.title;
                place.full = rev.full;
            } else {
                place.full = `${featureTitle}, ${rev.subtitle || ''}`.trim();
            }

            subEl.textContent = rev.subtitle || formatCoord(lat, lng);
            place.subtitle = rev.subtitle || '';
        } else if (!featureTitle) {
            titleEl.textContent = 'Место';
        }
    });
}
