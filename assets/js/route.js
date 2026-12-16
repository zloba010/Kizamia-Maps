import { searchPlaces, geocodeFirst } from './geo.js';
import { escapeHtml, formatDistance, formatDuration } from './util.js';
import { showToast } from './ui.js';

let ctx = null;

export function setRouteEndpoint(which, place) {
    if (!ctx) return;
    ctx.setEndpoint(which, place);
}

async function fetchRoute(from, to) {
    const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;

    const urls = [
        `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=full&geometries=geojson`
    ];

    for (const url of urls) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;

            const data = await res.json();
            if (data.routes && data.routes[0]) return data.routes[0];
        } catch (e) {
            console.warn('OSRM error:', url, e);
        }
    }

    throw new Error('Маршрутный сервер недоступен');
}

export function initRoute(map) {
    const fromInput = document.getElementById('route-from');
    const toInput = document.getElementById('route-to');
    const fromStatus = document.getElementById('route-from-status');
    const toStatus = document.getElementById('route-to-status');
    const fromSuggest = document.getElementById('route-from-suggest');
    const toSuggest = document.getElementById('route-to-suggest');
    const swapBtn = document.getElementById('route-swap');
    const buildBtn = document.getElementById('route-button');
    const clearBtn = document.getElementById('route-clear');
    const infoEl = document.getElementById('route-info');

    if (!fromInput || !toInput || !buildBtn) return;

    const state = { from: null, to: null };
    const routeMarkers = [];

    // Источник и слои маршрута
    if (!map.getSource('route')) {
        map.addSource('route', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
        });
    }

    const addLayerIfMissing = (layer) => {
        if (!map.getLayer(layer.id)) map.addLayer(layer);
    };

    addLayerIfMissing({
        id: 'route-glow',
        type: 'line',
        source: 'route',
        metadata: { overlay: true },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
            'line-color': '#22d3ee',
            'line-width': 12,
            'line-opacity': 0.22,
            'line-blur': 8
        }
    });

    addLayerIfMissing({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        metadata: { overlay: true },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
            'line-color': '#05070d',
            'line-width': 8,
            'line-opacity': 0.8
        }
    });

    addLayerIfMissing({
        id: 'route-line',
        type: 'line',
        source: 'route',
        metadata: { overlay: true },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
            'line-color': '#38bdf8',
            'line-width': 4.5,
            'line-opacity': 1
        }
    });

    function clearMarkers() {
        while (routeMarkers.length) {
            routeMarkers.pop().remove();
        }
    }

    function clearRouteGraphics() {
        clearMarkers();
        const source = map.getSource('route');
        if (source) {
            source.setData({ type: 'FeatureCollection', features: [] });
        }
    }

    function addRouteMarker(place, cls, label) {
        const el = document.createElement('div');
        el.className = `route-marker ${cls}`;
        el.textContent = label;

        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([place.lon, place.lat])
            .addTo(map);

        routeMarkers.push(marker);
    }

    function fitCoords(coords) {
        if (!coords || !coords.length) return;

        const bounds = new maplibregl.LngLatBounds();
        coords.forEach(([lon, lat]) => bounds.extend([lon, lat]));

        const isMobile = window.innerWidth <= 760;

        const padding = isMobile
            ? { top: 100, bottom: 240, left: 30, right: 30 }
            : { top: 90, bottom: 80, left: 470, right: 90 };

        map.fitBounds(bounds, { padding, duration: 900, maxZoom: 15 });
    }

    function updateStatus(which) {
        const place = state[which];
        const status = which === 'from' ? fromStatus : toStatus;

        if (!status) return;

        if (place) {
            status.textContent = '✓ ' + (place.subtitle || place.full || 'выбрано');
            status.classList.add('show');
        } else {
            status.textContent = '';
            status.classList.remove('show');
        }
    }

    function setEndpoint(which, place) {
        state[which] = place;

        const input = which === 'from' ? fromInput : toInput;
        const suggest = which === 'from' ? fromSuggest : toSuggest;

        input.value = place.title;
        if (suggest) suggest.innerHTML = '';

        updateStatus(which);
    }

    function renderSuggest(container, list, onPick) {
        if (!container) return;

        container.innerHTML = '';

        if (!list.length) {
            container.innerHTML = '<div class="item-sub" style="padding:6px 8px">Ничего не найдено</div>';
            return;
        }

        list.forEach((place) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'suggest-item';
            btn.innerHTML =
                `<span class="item-title">${escapeHtml(place.title)}</span>` +
                (place.subtitle ? `<span class="item-sub">${escapeHtml(place.subtitle)}</span>` : '');

            btn.addEventListener('click', () => onPick(place));
            container.appendChild(btn);
        });
    }

    function attachField(which, input, suggestEl, statusEl) {
        let timer = null;
        let ctrl = null;

        input.addEventListener('input', () => {
            state[which] = null;
            if (statusEl) {
                statusEl.textContent = '';
                statusEl.classList.remove('show');
            }

            clearTimeout(timer);

            const q = input.value.trim();
            if (q.length < 2) {
                if (suggestEl) suggestEl.innerHTML = '';
                return;
            }

            timer = setTimeout(async () => {
                if (ctrl) ctrl.abort();
                ctrl = new AbortController();

                if (suggestEl) {
                    suggestEl.innerHTML = '<div class="item-sub" style="padding:6px 8px">Поиск…</div>';
                }

                try {
                    const list = await searchPlaces(q, 5, ctrl.signal);

                    renderSuggest(suggestEl, list, (place) => {
                        setEndpoint(which, place);
                    });
                } catch (e) {
                    if (e && e.name !== 'AbortError') {
                        console.warn(e);
                        if (suggestEl) suggestEl.innerHTML = '';
                    }
                }
            }, 280);
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                clearTimeout(timer);
                if (suggestEl) suggestEl.innerHTML = '';
                build();
            }
        });
    }

    function setLoading(flag) {
        buildBtn.classList.toggle('loading', flag);
        buildBtn.disabled = flag;
    }

    async function build() {
        const fromText = fromInput.value.trim();
        const toText = toInput.value.trim();

        if (!fromText || !toText) {
            showToast('Укажите откуда и куда');
            return;
        }

        let from = state.from;
        let to = state.to;

        setLoading(true);
        infoEl.innerHTML = '';
        clearRouteGraphics();

        try {
            if (!from) {
                infoEl.innerHTML = '<div class="item-sub">Ищем адрес отправления…</div>';
                from = await geocodeFirst(fromText);

                if (!from) throw new Error('Не найден адрес отправления');

                state.from = from;
                fromInput.value = from.title;
                updateStatus('from');
            }

            if (!to) {
                infoEl.innerHTML = '<div class="item-sub">Ищем адрес назначения…</div>';
                to = await geocodeFirst(toText);

                if (!to) throw new Error('Не найден адрес назначения');

                state.to = to;
                toInput.value = to.title;
                updateStatus('to');
            }

            infoEl.innerHTML = '<div class="item-sub">Строим маршрут…</div>';

            const route = await fetchRoute(from, to);
            const coords = route.geometry.coordinates;

            const source = map.getSource('route');
            if (source) {
                source.setData({
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'LineString', coordinates: coords }
                });
            }

            addRouteMarker(from, 'a', 'A');
            addRouteMarker(to, 'b', 'B');
            fitCoords(coords);

            const dist = formatDistance(route.distance);
            const dur = formatDuration(route.duration);

            infoEl.innerHTML =
                `<div class="route-summary">` +
                `<div class="route-stat"><span class="stat-val">${escapeHtml(dist)}</span><span class="stat-label">Дистанция</span></div>` +
                `<div class="route-stat"><span class="stat-val">${escapeHtml(dur)}</span><span class="stat-label">В пути</span></div>` +
                `</div>`;
        } catch (e) {
            console.error(e);
            const msg = e && e.message ? e.message : 'Не удалось построить маршрут';
            infoEl.innerHTML = `<div class="item-sub" style="color:var(--red)">${escapeHtml(msg)}</div>`;
            showToast(msg);
        } finally {
            setLoading(false);
        }
    }

    function clearAll() {
        fromInput.value = '';
        toInput.value = '';
        state.from = null;
        state.to = null;
        updateStatus('from');
        updateStatus('to');
        if (fromSuggest) fromSuggest.innerHTML = '';
        if (toSuggest) toSuggest.innerHTML = '';
        infoEl.innerHTML = '';
        clearRouteGraphics();
    }

    attachField('from', fromInput, fromSuggest, fromStatus);
    attachField('to', toInput, toSuggest, toStatus);

    swapBtn?.addEventListener('click', () => {
        const tmpVal = fromInput.value;
        fromInput.value = toInput.value;
        toInput.value = tmpVal;

        const tmpState = state.from;
        state.from = state.to;
        state.to = tmpState;

        updateStatus('from');
        updateStatus('to');

        if (fromSuggest) fromSuggest.innerHTML = '';
        if (toSuggest) toSuggest.innerHTML = '';

        clearRouteGraphics();
        infoEl.innerHTML = '';
    });

    buildBtn.addEventListener('click', build);
    clearBtn?.addEventListener('click', clearAll);

    ctx = { setEndpoint };
}
