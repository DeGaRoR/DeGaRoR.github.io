(() => { // the panel as the load left it (title and text), then a click on the second engine's row if this plane has one
  const say = () => ({ title: (document.getElementById('edPartName') || {}).textContent, panel: (document.querySelector('.edUnitPanel') || {}).innerText || null });
  const left = say();
  const r = [...document.querySelectorAll('*')].filter(e => e.children.length < 6 && /^\W*Engines? 2(-\d)? ·/.test(e.textContent.trim()) && e.offsetParent !== null)
    .find(e => typeof e.onclick === 'function');
  if (r) r.click();
  // the tree scrolled to the engines, so the still shows their rows (a repaint puts the list back at its top: again a little later)
  const show = () => { const on = document.querySelector('.edN.on'); if (on) on.scrollIntoView({ block: 'center' }); };
  show(); setTimeout(show, 1500); setTimeout(show, 4000);
  return { asLoaded: left, clicked: r ? r.textContent.trim() : null, after: say(), shells: (window.CAGE_COWL_SHELLS || []).length,
           parts: window.CAGE_PARTS.CAGE_PARTS.filter(q => q.parent === 'power').map(q => q.name) };
})()
