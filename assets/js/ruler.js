import { formatDistance, haversine } from './util.js';

export function initRuler(map) {
    const btn = document.getElementById('ruler-button');
    if (!btn) return;

    let active = false;
    let points = [];
    let markers = [];

    function clear() {
        points = [];
        markers.forEach((m) => m.remove());
        markers = [];
        const src = map.getSource('ruler-line');
        if (src) src.setData({ type: 'FeatureCollection', features: [] });
    }

    function addMarker(coord, className, html) {
        const el = document.createElement('div');
        el.className = className;
        if (html) el.textContent = html;
        const m = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat(coord)
            .addTo(map);
        markers.push(m);
    }

    function updateLine() {
        if (points.length < 2) return;

        const geojson = {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: points }
        };

        if (!map.getSource('ruler-line')) {
            map.addSource('ruler-line', { type: 'geojson', data: geojson });
            map.addLayer({
                id: 'ruler-line', type: 'line', source: 'ruler-line',
                metadata: { overlay: true },
                paint: {
                    'line-color': '#22d3ee',
                    'line-width': 2,
                    'line-dasharray': [2, 2]
                }
            });
        } else {
            map.getSource('ruler-line').setData(geojson);
        }

        let total = 0;
        for (let i = 1; i < points.length; i++) {
            total += haversine(points[i - 1], points[i]);
        }

        // Удаляем предыдущую метку расстояния
        const last = markers[markers.length - 1];
        if (last && last._isLabel) {
            last.remove();
            markers.pop();
        }

        const mid = points[Math.floor(points.length / 2)];
        const el = document.createElement('div');
        el.className = 'ruler-label';
        el.textContent = formatDistance(total);
        const labelMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat(mid)
            .addTo(map);
        labelMarker._isLabel = true;
        markers.push(labelMarker);
    }

    function onClick(e) {
        if (!active) return;
        const coord = [e.lngLat.lng, e.lngLat.lat];
        points.push(coord);
        addMarker(coord, 'ruler-dot', '');
        updateLine();
    }

    btn.addEventListener('click', () => {
        active = !active;
        btn.classList.toggle('active', active);
        if (active) {
            clear();
            map.getCanvas().style.cursor = 'crosshair';
            map.on('click', onClick);
        } else {
            map.getCanvas().style.cursor = '';
            map.off('click', onClick);
            clear();
        }
    });
}
