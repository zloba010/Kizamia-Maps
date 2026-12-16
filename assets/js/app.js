import { initMap } from './map.js';
import { initSearch } from './search.js';
import { initRoute } from './route.js';

function main() {
    const map = initMap();
    initSearch(map);
    initRoute(map);
}

main();