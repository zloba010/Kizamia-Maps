import { config } from './config.js';
import { hideLoader, showToast } from './ui.js';
import { formatCoord } from './util.js';
import { localGet, localSet } from './cache.js';

const RASTER_SOURCES = {
    'raster-osm': {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256, maxzoom: 19,
        attribution: '© OpenStreetMap contributors'
    },
    'raster-satellite': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256, maxzoom: 19,
        attribution: 'Tiles © Esri'
    },
    'raster-terrain': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256, maxzoom: 19,
        attribution: 'Tiles © Esri'
    }
};

const RASTER_LAYERS = [
    { id: 'raster-osm', type: 'raster', source: 'raster-osm', layout: { visibility: 'none' } },
    { id: 'raster-satellite', type: 'raster', source: 'raster-satellite', layout: { visibility: 'none' } },
    { id: 'raster-terrain', type: 'raster', source: 'raster-terrain', layout: { visibility: 'none' } }
];

// --- Преобразование цветов стиля в тёмную тему ---

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h *= 60;
    }
    return { h, s, l };
}

function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
}

function parseColor(str) {
    if (typeof str !== 'string') return null;
    const s = str.trim().toLowerCase();
    if (s === 'transparent' || s === 'none') return null;
    if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
    if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };

    let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
    if (m) {
        let h = m[1];
        if (h.length === 3) h = h.split('').map((c) => c + c).join('');
        return {
            r: parseInt(h.slice(0, 2), 16),
            g: parseInt(h.slice(2, 4), 16),
            b: parseInt(h.slice(4, 6), 16),
            a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
        };
    }

    m = s.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
        const parts = m[1].split(',').map((x) => x.trim());
        const r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
        if ([r, g, b].some(Number.isNaN)) return null;
        return { r, g, b, a: parts[3] !== undefined ? parseFloat(parts[3]) : 1 };
    }

    m = s.match(/^hsla?\(([^)]+)\)$/);
    if (m) {
        const parts = m[1].split(',').map((x) => x.trim());
        const h = parseFloat(parts[0]);
        const sat = parseFloat(parts[1]) / 100;
        const l = parseFloat(parts[2]) / 100;
        if ([h, sat, l].some(Number.isNaN)) return null;
        return { ...hslToRgb(h, sat, l), a: parts[3] !== undefined ? parseFloat(parts[3]) : 1 };
    }
    return null;
}

function transformColor(str, key = '') {
    const c = parseColor(str);
    if (!c) return str;
    const { h, s, l } = rgbToHsl(c.r, c.g, c.b);
    const isLabel = /text|halo|icon/i.test(key);
    let nh = h, ns = s, nl = l;

    if (isLabel) {
        if (l < 0.55) { nh = 210; ns = 0.25; nl = 0.86; }
        else { nh = 220; ns = 0.30; nl = 0.09; }
    } else if (s < 0.08) {
        if (l > 0.97) { nh = 215; ns = 0.25; nl = 0.17; }
        else if (l > 0.85) { nh = 220; ns = 0.50; nl = 0.075; }
        else if (l > 0.65) { nh = 220; ns = 0.30; nl = 0.105; }
        else if (l > 0.35) { nh = 215; ns = 0.25; nl = 0.20; }
        else { nh = 220; ns = 0.30; nl = 0.03; }
    } else {
        if (h >= 170 && h <= 250) {
            nh = 210; ns = Math.min(0.7, s * 0.85);
            nl = clamp(0.08 + (1 - l) * 0.45, 0.06, 0.32);
        } else if (h >= 60 && h <= 170) {
            nh = 160; ns = Math.min(0.55, s * 0.7);
            nl = clamp(0.10 + (1 - l) * 0.35, 0.07, 0.25);
        } else {
            nh = h * 0.85; ns = Math.min(0.55, s * 0.65);
            nl = clamp(0.12 + (1 - l) * 0.45, 0.10, 0.35);
        }
    }

    const rgb = hslToRgb(nh, clamp(ns, 0, 1), clamp(nl, 0, 1));
    const a = Number.isFinite(c.a) ? c.a : 1;
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
}

function darkenValue(value, key) {
    if (typeof value === 'string') return transformColor(value, key);
    if (Array.isArray(value)) return value.map((v) => darkenValue(v, key));
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) out[k] = darkenValue(v, k);
        return out;
    }
    return value;
}

function transformStyleColors(node) {
    if (Array.isArray(node)) return node.map(transformStyleColors);
    if (node && typeof node === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(node)) {
            if (/color/i.test(k) && (typeof v === 'string' || Array.isArray(v))) {
                out[k] = darkenValue(v, k);
            } else {
                out[k] = transformStyleColors(v);
            }
        }
        return out;
    }
    return node;
}

async function loadDarkStyle(styleUrl) {
    const cacheKey = `style:${styleUrl}`;
    const cached = localGet(cacheKey);
    if (cached) return cached;

    const res = await fetch(styleUrl);
    if (!res.ok) throw new Error(`style HTTP ${res.status}`);
    const raw = await res.json();
    const style = transformStyleColors(raw);

    style.sources = style.sources || {};
    Object.assign(style.sources, RASTER_SOURCES);
    style.layers = [...RASTER_LAYERS, ...style.layers];

    localSet(cacheKey, style, 12 * 60 * 60 * 1000); // 12 часов
    return style;
}

// --- Инициализация карты ---

export async function initMap() {
    let style;
    try {
        style = await loadDarkStyle(config.styleUrl);
    } catch (e) {
        console.warn('Style transform failed, fallback to original:', e);
        style = config.styleUrl;
    }

    const map = new maplibregl.Map({
        container: 'map',
        style,
        center: config.defaultCenter,
        zoom: config.defaultZoom,
        minZoom: 2, maxZoom: 19,
        maxPitch: 70, pitch: 0, bearing: 0,
        antialias: true,
        attributionControl: false,
        dragRotate: true,
        touchPitch: true
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    // Подавляем неинформативные ошибки о null
    map.on('error', (e) => {
        const msg = (e && e.error && e.error.message) || '';
        if (msg.includes('Expected value to be of type number, but found null')) return;
        console.error('MapLibre error:', e);
    });

    await new Promise((resolve) => {
        if (map.loaded()) resolve();
        else map.once('load', resolve);
    });

    // Если стиль — строка (fallback), добавляем растровые источники вручную
    if (typeof style === 'string') {
        Object.entries(RASTER_SOURCES).forEach(([id, src]) => {
            if (!map.getSource(id)) map.addSource(id, src);
        });
        const firstLayerId = map.getStyle().layers[0]?.id;
        RASTER_LAYERS.forEach((layer) => {
            if (!map.getLayer(layer.id)) {
                if (firstLayerId) map.addLayer(layer, firstLayerId);
                else map.addLayer(layer);
            }
        });
    }

    // Сохраняем исходную видимость для переключения слоёв
    const originalVisibility = new Map();
    const originalFillOpacity = new Map();
    map.getStyle().layers.forEach((layer) => {
        originalVisibility.set(layer.id, (layer.layout && layer.layout.visibility) || 'visible');
        if (layer.type === 'fill') {
            const op = map.getPaintProperty(layer.id, 'fill-opacity');
            originalFillOpacity.set(layer.id, op !== undefined ? op : null);
        }
    });
    map.__originalVisibility = originalVisibility;
    map.__originalFillOpacity = originalFillOpacity;

    // 3D-здания
    add3DBuildings(map);

    // FIAS-слой (если файл есть)
    await tryLoadFias(map);

    setBaseLayer(map, 'vector');

    const coordsEl = document.getElementById('coords');
    const zoomEl = document.getElementById('zoom-level');
    const updateStatus = () => {
        const c = map.getCenter();
        const z = map.getZoom();
        if (coordsEl) coordsEl.textContent = formatCoord(c.lat, c.lng);
        if (zoomEl) zoomEl.textContent = `z ${z.toFixed(1)}`;
    };
    map.on('move', updateStatus);
    updateStatus();

    hideLoader();
    return map;
}

function add3DBuildings(map) {
    if (map.getLayer('3d-buildings')) return;
    const style = map.getStyle();
    const buildingLayer = style.layers.find(
        (l) => l['source-layer'] === 'building' && l.type === 'fill'
    );
    if (!buildingLayer) return;

    map.addLayer({
        id: '3d-buildings',
        source: buildingLayer.source,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 15,
        metadata: { overlay: true },
        paint: {
            'fill-extrusion-color': [
                'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0],
                0, '#334155',
                50, '#475569',
                100, '#64748b',
                200, '#94a3b8'
            ],
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 10],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
            'fill-extrusion-opacity': 0.85
        }
    });
}

async function tryLoadFias(map) {
    const url = config.fiasDataUrl;
    if (!url) return;
    try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) return;
    } catch {
        return;
    }

    if (map.getSource('fias-houses')) return;

    map.addSource('fias-houses', { type: 'geojson', data: url });

    map.addLayer({
        id: 'fias-houses-points',
        type: 'circle',
        source: 'fias-houses',
        minzoom: 15,
        layout: { visibility: 'none' },
        metadata: { overlay: true },
        paint: {
            'circle-radius': 4,
            'circle-color': '#f59e0b',
            'circle-stroke-color': '#041016',
            'circle-stroke-width': 1.5
        }
    });

    map.addLayer({
        id: 'fias-houses-labels',
        type: 'symbol',
        source: 'fias-houses',
        minzoom: 16,
        layout: {
            visibility: 'none',
            'text-field': ['coalesce', ['get', 'house_number'], ['get', 'housenumber'], ''],
            'text-size': 11,
            'text-offset': [0, 1.2],
            'text-anchor': 'top'
        },
        metadata: { overlay: true },
        paint: {
            'text-color': '#fbbf24',
            'text-halo-color': '#041016',
            'text-halo-width': 1.5
        }
    });
}

export function setBaseLayer(map, mode) {
    const style = map.getStyle();
    if (!style || !style.layers) return;

    const origVis = map.__originalVisibility || new Map();
    const origOpacity = map.__originalFillOpacity || new Map();

    style.layers.forEach((layer) => {
        const id = layer.id;
        const meta = layer.metadata || {};
        if (meta.overlay) return;

        const sourceLayer = layer['source-layer'] || '';
        const isRaster = id.startsWith('raster-');
        const isBuilding = sourceLayer === 'building' || id.includes('building');
        const isExtrusion = layer.type === 'fill-extrusion';
        const isSymbol = layer.type === 'symbol';
        const isFias = id.startsWith('fias-houses');
        const orig = origVis.get(id) ?? 'visible';

        let visible = false;
        let fillOpacity;

        const vectorLike = mode === 'vector' || mode === 'fias';

        if (vectorLike) {
            visible = !isRaster && !isFias && orig !== 'none';
            if (isBuilding && layer.type === 'fill' && origOpacity.has(id)) {
                fillOpacity = origOpacity.get(id);
            }
        } else if (mode === 'osm') {
            visible = id === 'raster-osm';
        } else if (mode === 'satellite') {
            if (id === 'raster-satellite') visible = true;
            else if (isRaster) visible = false;
            else if (isFias) visible = false;
            else if (isBuilding && !isExtrusion) { visible = orig !== 'none'; fillOpacity = 0.3; }
            else if (isExtrusion) visible = orig !== 'none';
            else if (isSymbol) visible = orig !== 'none';
        } else if (mode === 'terrain') {
            if (id === 'raster-terrain') visible = true;
            else if (isRaster) visible = false;
            else if (isFias) visible = false;
            else if (isBuilding && !isExtrusion) { visible = orig !== 'none'; fillOpacity = 0.25; }
            else if (isExtrusion) visible = orig !== 'none';
            else if (isSymbol) visible = orig !== 'none';
        }

        try {
            map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
            if (layer.type === 'fill' && fillOpacity !== undefined) {
                map.setPaintProperty(id, 'fill-opacity', fillOpacity);
            }
        } catch { /* ignore */ }
    });

    // FIAS-слой
    const fiasVisible = mode === 'fias';
    ['fias-houses-points', 'fias-houses-labels'].forEach((id) => {
        if (map.getLayer(id)) {
            try {
                map.setLayoutProperty(id, 'visibility', fiasVisible ? 'visible' : 'none');
            } catch { /* ignore */ }
        }
    });

    if (mode === 'fias' && !map.getLayer('fias-houses-points')) {
        showToast('Файл FIAS не найден: добавьте assets/data/fias_houses.geojson');
    }
}

export function initMapControls(map) {
    const zoomIn = document.getElementById('zoom-in');
    const zoomOut = document.getElementById('zoom-out');
    const compass = document.getElementById('btn-compass');
    const btn3d = document.getElementById('btn-3d');
    const locate = document.getElementById('btn-locate');

    zoomIn?.addEventListener('click', () => map.zoomIn({ duration: 300 }));
    zoomOut?.addEventListener('click', () => map.zoomOut({ duration: 300 }));

    compass?.addEventListener('click', () => {
        map.easeTo({ bearing: 0, pitch: 0, duration: 600 });
        btn3d?.classList.remove('active');
    });

    let is3d = false;
    btn3d?.addEventListener('click', () => {
        is3d = !is3d;
        btn3d.classList.toggle('active', is3d);
        if (is3d) map.easeTo({ pitch: 60, bearing: -20, duration: 700 });
        else map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    });

    let meMarker = null;
    locate?.addEventListener('click', () => {
        if (!navigator.geolocation) {
            showToast('Геолокация не поддерживается');
            return;
        }
        showToast('Определяем местоположение…', 1800);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                if (meMarker) meMarker.remove();
                const el = document.createElement('div');
                el.className = 'route-marker me';
                el.textContent = '●';
                meMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
                    .setLngLat([longitude, latitude])
                    .addTo(map);
                map.flyTo({ center: [longitude, latitude], zoom: 14, duration: 1200, essential: true });
                showToast('Вы здесь');
            },
            (err) => {
                console.warn(err);
                showToast('Не удалось получить геолокацию');
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
        );
    });
}
