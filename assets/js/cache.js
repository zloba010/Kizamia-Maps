const SESSION_PREFIX = 'km_s_';
const LOCAL_PREFIX = 'km_l_';

export function sessionGet(key) {
    try {
        const raw = sessionStorage.getItem(SESSION_PREFIX + key);
        if (!raw) return null;
        const { ts, data, ttl } = JSON.parse(raw);
        if (ttl && Date.now() - ts > ttl) {
            sessionStorage.removeItem(SESSION_PREFIX + key);
            return null;
        }
        return data;
    } catch {
        return null;
    }
}

export function sessionSet(key, data, ttlMs = 30 * 60 * 1000) {
    try {
        sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify({
            ts: Date.now(), data, ttl: ttlMs
        }));
    } catch {
        // quota — ignore
    }
}

export function localGet(key) {
    try {
        const raw = localStorage.getItem(LOCAL_PREFIX + key);
        if (!raw) return null;
        const { ts, data, ttl } = JSON.parse(raw);
        if (ttl && Date.now() - ts > ttl) {
            localStorage.removeItem(LOCAL_PREFIX + key);
            return null;
        }
        return data;
    } catch {
        return null;
    }
}

export function localSet(key, data, ttlMs = 24 * 60 * 60 * 1000) {
    try {
        localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify({
            ts: Date.now(), data, ttl: ttlMs
        }));
    } catch {
        // quota — ignore
    }
}
