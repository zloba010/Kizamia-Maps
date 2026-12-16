function normalizePhotonFeature(f, query) {
    const [lon, lat] = f.geometry.coordinates;
    const p = f.properties || {};

    const titleParts = [];
    if (p.name) titleParts.push(p.name);
    if (p.street && p.street !== p.name) titleParts.push(p.street);
    if (p.housenumber) titleParts.push(p.housenumber);

    const title = titleParts.join(' ').trim() || p.street || query;
    const subParts = [p.city, p.state, p.country].filter(Boolean);
    const subtitle = [...new Set(subParts)].join(', ');
    const full = [title, subtitle].filter(Boolean).join(', ');

    return {
        lon,
        lat,
        title,
        subtitle,
        full,
        type: p.type || p.osm_value || '',
        source: 'photon'
    };
}

export async function photonSearch(query, limit = 6, signal) {
    // Без lang=ru — Photon определяет язык по заголовку Accept-Language
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=${limit}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
    const data = await res.json();

    return (data.features || []).map((f) => normalizePhotonFeature(f, query));
}

export async function nominatimSearch(query, limit = 6) {
    const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1` +
        `&limit=${limit}&accept-language=ru&q=${encodeURIComponent(query)}`;

    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const data = await res.json();

    return (Array.isArray(data) ? data : []).map((item) => {
        const parts = (item.display_name || query)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

        return {
            lon: parseFloat(item.lon),
            lat: parseFloat(item.lat),
            title: parts.slice(0, 2).join(', ') || query,
            subtitle: parts.slice(2, 5).join(', '),
            full: parts.join(', '),
            type: item.type || '',
            source: 'nominatim'
        };
    });
}

export async function searchPlaces(query, limit = 6, signal) {
    const q = (query || '').trim();
    if (!q) return [];

    try {
        const res = await photonSearch(q, limit, signal);
        if (res.length) return res;
    } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        console.warn('Photon error:', e);
    }

    try {
        return await nominatimSearch(q, limit);
    } catch (e) {
        console.warn('Nominatim error:', e);
        return [];
    }
}

export async function geocodeFirst(query) {
    const list = await searchPlaces(query, 1);
    return list[0] || null;
}

export function zoomForPlace(place) {
    const t = ((place && place.type) || '').toLowerCase();

    if (/country/.test(t)) return 4;
    if (/state|region|province/.test(t)) return 6;
    if (/county/.test(t)) return 8;
    if (/city|town/.test(t)) return 11;
    if (/village|hamlet|locality|suburb|district|quarter/.test(t)) return 13;
    if (/street|road|pedestrian|highway/.test(t)) return 15;
    if (/house|building/.test(t)) return 17;

    return 12;
}

export async function reverseGeocode(lon, lat, signal) {
    // 1. Photon reverse — тоже без lang=ru
    try {
        const url = `https://photon.komoot.io/reverse?lon=${lon}&lat=${lat}&limit=1`;
        const res = await fetch(url, { signal });
        if (res.ok) {
            const data = await res.json();
            const f = data.features && data.features[0];
            if (f) {
                const p = f.properties || {};
                const titleParts = [];
                if (p.name) titleParts.push(p.name);
                if (p.street && p.street !== p.name) titleParts.push(p.street);
                if (p.housenumber) titleParts.push(p.housenumber);
                const title = titleParts.join(' ').trim() || p.street || p.city || 'Место';
                const subParts = [p.city, p.state, p.country].filter(Boolean);
                const subtitle = [...new Set(subParts)].join(', ');
                return {
                    title,
                    subtitle,
                    full: [title, subtitle].filter(Boolean).join(', ')
                };
            }
        }
    } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        console.warn('Photon reverse error:', e);
    }

    // 2. Nominatim reverse (резерв)
    try {
        const url =
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
            `&lat=${lat}&lon=${lon}&accept-language=ru&zoom=18`;
        const res = await fetch(url, {
            headers: { Accept: 'application/json' },
            signal
        });
        if (res.ok) {
            const data = await res.json();
            if (data && data.display_name) {
                const parts = data.display_name
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                return {
                    title: parts[0] || 'Место',
                    subtitle: parts.slice(1, 4).join(', '),
                    full: data.display_name
                };
            }
        }
    } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        console.warn('Nominatim reverse error:', e);
    }

    return null;
}
