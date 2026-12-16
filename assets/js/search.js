export function initSearch(map) {
    const resultsEl = document.getElementById('search-results');

    // Встроенный геокодер Leaflet, по умолчанию использующий Nominatim[reference:2]
    const geocoder = L.Control.geocoder({
        defaultMarkGeocode: false,
        geocoder: L.Control.Geocoder.nominatim({
            geocodingQueryParams: {
                'accept-language': 'ru'
            }
        })
    }).on('markgeocode', (e) => {
        const { center, name } = e.geocode;
        map.setView(center, 15);

        L.marker(center)
            .addTo(map)
            .bindPopup(name)
            .openPopup();

        resultsEl.textContent = `Найдено: ${name}`;
    }).addTo(map);
}