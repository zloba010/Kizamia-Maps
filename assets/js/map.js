import { config } from './config.js';

export function initMap() {
    const map = L.map('map', {
        center: config.defaultCenter,
        zoom: config.defaultZoom
    });

    // --- Векторный слой OpenFreeMap (без лимитов) ---
    // Для отображения векторных тайлов внутри Leaflet используется плагин maplibre-gl-leaflet
    const openfreemapLayer = L.maplibreGL({
        style: config.openfreemapStyle,
        attribution: '© OpenFreeMap © OpenStreetMap contributors'
    });

    // --- Растровый слой OpenStreetMap (запасной вариант) ---
    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    });

    // По умолчанию — OpenFreeMap
    openfreemapLayer.addTo(map);

    // Переключение слоёв
    document.querySelectorAll('[data-layer]').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-layer]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const layer = btn.dataset.layer;
            map.removeLayer(openfreemapLayer);
            map.removeLayer(osmLayer);

            if (layer === 'openfreemap') {
                openfreemapLayer.addTo(map);
            } else if (layer === 'osm') {
                osmLayer.addTo(map);
            }
        });
    });

    return map;
}