(() => { // open the parts tree on engine 2 (a real click on its row), and say what the page shows
  const rows = [...document.querySelectorAll('*')].filter(e => e.children.length < 6 && /^\W*Engine 2 ·/.test(e.textContent.trim()) && e.offsetParent !== null);
  const r = rows.find(e => typeof e.onclick === 'function') || rows[0];
  if (r) r.click();
  const p = document.querySelector('.edUnitPanel');
  if (p) { try { p.scrollIntoView({ block: 'start' }); } catch (e) {} }
  const own = document.getElementById('edUnitOwn'), wear = document.getElementById('edUnitWear');
  return { treeRow: r ? r.textContent.trim() : null, found: rows.length, panel: p ? p.innerText : null,
           own: own ? own.value : null, wear: wear ? wear.value : null, unit: window.CAGE_UI && CAGE_UI.unit,
           shells: (window.CAGE_COWL_SHELLS || []).length, lost: window.CAGE_ENG_LOST || null,
           parts: window.CAGE_PARTS.CAGE_PARTS.filter(q => q.parent === 'power').map(q => q.name) };
})()
