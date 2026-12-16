import { searchPlaces, zoomForPlace } from './geo.js';
import { debounce, escapeHtml } from './util.js';
import { activateTab, showToast } from './ui.js';
import { setRouteEndpoint } from './route.js';

export function initSearch(map) {
    const input = document.getElementById('search-input');
    const button = document.getElementById('search-button');
    const resultsEl = document.getElementById('search-results');

    let searchMarker = null;
    let searchPopup = null;
    let abortController = null;

    function clearResults() {
        resultsEl.innerHTML = '';
    }

    function clearMarker() {
        if (searchPopup) {
            searchPopup.remove();
            searchPopup = null;
        }
        if (searchMarker) {
            searchMarker.remove();
            searchMarker = null;
        }
    }

    function renderList(list, container, onPick) {
        container.innerHTML = '';

        if (!list.length) {
            const empty = document.createElement('div');
            empty.className = 'item-sub';
            empty.style.padding = '8px 4px';
            empty.textContent = 'Ничего не найдено';
            container.appendChild(empty);
            return;
        }

        list.forEach((place) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'result-item';
            btn.innerHTML =
                `<span class="item-title">${escapeHtml(place.title)}</span>` +
                (place.subtitle ? `<span class="item-sub">${escapeHtml(place.subtitle)}</span>` : '');

            btn.addEventListener('click', () => onPick(place));
            container.appendChild(btn);
        });
    }

    function showPlace(place, openPopup = true) {
        map.flyTo({
            center: [place.lon, place.lat],
            zoom: zoomForPlace(place),
            duration: 1200,
            essential: true,
            pitch: 0,
            bearing: 0
        });

        clearMarker();

        const el = document.createElement('div');
        el.className = 'map-pin search';
        el.innerHTML = '<span class="pin-core"></span>';

        searchMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([place.lon, place.lat])
            .addTo(map);

        if (!openPopup) return;

        const popupEl = document.createElement('div');
        popupEl.className = 'popup-card';
        popupEl.innerHTML =
            `<div class="popup-title">${escapeHtml(place.full || place.title)}</div>` +
            `<div class="popup-actions">` +
            `<button type="button" class="popup-btn" data-action="from">Отсюда</button>` +
            `<button type="button" class="popup-btn" data-action="to">Куда</button>` +
            `</div>`;

        popupEl.querySelector('[data-action="from"]').addEventListener('click', () => {
            setRouteEndpoint('from', place);
            activateTab('route');
            if (searchPopup) {
                searchPopup.remove();
                searchPopup = null;
            }
        });

        popupEl.querySelector('[data-action="to"]').addEventListener('click', () => {
            setRouteEndpoint('to', place);
            activateTab('route');
            if (searchPopup) {
                searchPopup.remove();
                searchPopup = null;
            }
        });

        searchPopup = new maplibregl.Popup({
            offset: 18,
            closeButton: true,
            maxWidth: '300px'
        })
            .setLngLat([place.lon, place.lat])
            .setDOMContent(popupEl)
            .addTo(map);
    }

    async function runSearch(query) {
        const q = (query || '').trim();
        if (!q) return;

        if (abortController) abortController.abort();
        abortController = new AbortController();

        resultsEl.innerHTML = '<div class="item-sub" style="padding:8px 4px">Поиск…</div>';

        try {
            const list = await searchPlaces(q, 6, abortController.signal);

            renderList(list, resultsEl, (place) => {
                clearResults();
                showPlace(place);
            });

            if (!list.length) showToast('Адрес не найден');
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            console.warn(e);
            resultsEl.innerHTML =
                '<div class="item-sub" style="padding:8px 4px;color:var(--red)">Ошибка поиска</div>';
        }
    }

    const debouncedSearch = debounce(() => {
        const q = input.value.trim();
        if (q.length < 2) {
            clearResults();
            return;
        }
        runSearch(q);
    }, 320);

    input.addEventListener('input', () => {
        if (input.value.trim().length < 2) {
            clearResults();
            return;
        }
        debouncedSearch();
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            debouncedSearch.cancel();
            runSearch(input.value);
        }
    });

    button.addEventListener('click', () => {
        debouncedSearch.cancel();
        runSearch(input.value);
    });
}
