try { window.CAGE_PAGE.load(window.__store.get()); return 'PAGE.load ok'; } catch (e) { return 'PAGE.load THREW: ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join(' | '); }
