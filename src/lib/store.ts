/** The browser's small store. It can be switched off, and then even asking for it throws. */
export const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
export const write = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* not remembered, then */ } }
