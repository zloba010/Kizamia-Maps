# Карты

Статический картографический сервис на OpenFreeMap и OpenStreetMap.
Работает на GitHub Pages, доступен в России и Крыму.

## Возможности

- Схема: **OpenFreeMap** (векторные тайлы, без лимитов и ключей)
- Запасная схема: **OpenStreetMap** (растровые тайлы)
- Поиск адреса: **Nominatim** (через leaflet-control-geocoder)
- Маршруты: **OSRM** (через leaflet-routing-machine)

## Ограничения

- **Nominatim**: до 1 запроса в секунду на всё приложение.
- **OSRM**: без жёсткого лимита, но при интенсивном использовании возможны ограничения.
- **OpenFreeMap**: без лимитов и ключей.

## Локальный запуск

```bash
make dev          # Go-сервер на http://localhost:8080
# или
docker build -t my-maps . && docker run --rm -p 8080:8080 my-maps