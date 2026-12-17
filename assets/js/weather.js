export function initWeather(map) {
    const widget = document.getElementById('weather-widget');
    if (!widget) return;

    const codeMap = {
        0: 'Ясно', 1: 'Малооблачно', 2: 'Облачно', 3: 'Пасмурно',
        45: 'Туман', 48: 'Туман',
        51: 'Морось', 53: 'Морось', 55: 'Морось',
        61: 'Дождь', 63: 'Дождь', 65: 'Дождь',
        71: 'Снег', 73: 'Снег', 75: 'Снег',
        80: 'Ливень', 81: 'Ливень', 82: 'Ливень',
        95: 'Гроза', 96: 'Гроза', 99: 'Гроза'
    };

    let timer = null;
    let lastFetchKey = '';

    async function update() {
        const c = map.getCenter();
        const key = `${c.lat.toFixed(2)},${c.lng.toFixed(2)}`;
        if (key === lastFetchKey) return;
        lastFetchKey = key;

        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}` +
            `&current=temperature_2m,weather_code,wind_speed_10m&wind_speed_unit=ms&timezone=auto`;

        try {
            const res = await fetch(url);
            if (!res.ok) return;
            const data = await res.json();
            const cur = data.current;
            if (!cur) return;

            const temp = Math.round(cur.temperature_2m);
            const wind = Math.round(cur.wind_speed_10m * 10) / 10;
            const desc = codeMap[cur.weather_code] || '—';

            widget.innerHTML =
                `<span class="weather-temp">${temp}°</span>` +
                `<span class="weather-desc">${desc}</span>` +
                `<span class="weather-wind">${wind} м/с</span>`;
        } catch (e) {
            console.warn('Weather error:', e);
        }
    }

    map.on('move', () => {
        clearTimeout(timer);
        timer = setTimeout(update, 1500);
    });

    update();
}
