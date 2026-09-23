// localStorage/sessionStorage can throw (private mode, blocked storage); never let that break the app.

const safe = (area) => ({
  get(key, fallback = null) {
    try {
      const raw = window[area].getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      window[area].setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  },
  remove(key) {
    try {
      window[area].removeItem(key);
    } catch {
      /* storage unavailable */
    }
  }
});

export const local = safe('localStorage');
export const session = safe('sessionStorage');
