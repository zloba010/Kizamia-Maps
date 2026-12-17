import { initMap, setBaseLayer, initMapControls } from './map.js';
import { initUI } from './ui.js';
import { initSearch } from './search.js';
import { initRoute } from './route.js';
import { initMapInspect } from './inspect.js';
import { initPOI } from './poi.js';
import { initPanorama } from './panorama.js';
import { initRuler } from './ruler.js';
import { initWeather } from './weather.js';

async function main() {
    initUI();

    const map = await initMap();

    initMapControls(map);
    initRoute(map);
    initSearch(map);
    initMapInspect(map);
    initPOI(map);
    initPanorama(map);
    initRuler(map);
    initWeather(map);

    document.querySelectorAll('.layer-card').forEach((card) => {
        card.addEventListener('click', () => {
            const mode = card.dataset.layer;
            document.querySelectorAll('.layer-card').forEach((c) => {
                c.classList.toggle('active', c === card);
            });
            setBaseLayer(map, mode);
        });
    });
}

main().catch((err) => {
    console.error(err);
    const loader = document.getElementById('map-loader');
    if (loader) {
        loader.innerHTML =
            `<div style="color:#fb7185;padding:20px;text-align:center;max-width:340px">` +
            `Не удалось загрузить карту.<br>` +
            `<span style="color:#8b9bb4;font-size:12px">${String(err && err.message ? err.message : err)}</span>` +
            `</div>`;
    }
});

// Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((e) => {
            console.warn('SW register failed:', e);
        });
    });
}
