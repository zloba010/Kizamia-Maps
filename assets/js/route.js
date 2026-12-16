export function initRoute(map) {
    const infoEl = document.getElementById('route-info');

    const routingControl = L.Routing.control({
        // Публичный OSRM-сервер: без жёсткого лимита, но «be reasonable»[reference:4]
        router: L.Routing.osrmv1({
            serviceUrl: 'https://router.project-osrm.org/route/v1',
            profile: 'driving'
        }),
        lineOptions: {
            styles: [{ color: '#38bdf8', weight: 5, opacity: 0.8 }]
        },
        routeWhileDragging: false,
        addWaypoints: false,
        draggableWaypoints: false,
        fitSelectedRoutes: true,
        show: false, // скрываем стандартную панель инструкций
        createMarker: (i, waypoint) => L.marker(waypoint.latLng)
    }).addTo(map);

    routingControl.on('routesfound', (e) => {
        const route = e.routes[0];
        const distanceKm = (route.summary.totalDistance / 1000).toFixed(1);
        const timeMin = Math.round(route.summary.totalTime / 60);
        infoEl.textContent = `Маршрут: ${distanceKm} км, ~${timeMin} мин`;
    });

    routingControl.on('routingerror', () => {
        infoEl.textContent = 'Не удалось построить маршрут. Попробуйте ещё раз.';
    });
}