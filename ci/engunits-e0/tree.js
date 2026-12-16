(() => { // the panel as the load left it (title, section headings, text); Engine 2's row of the TREE is clicked only on a plane that is not on it yet
  const say = () => ({ title: (document.getElementById('edPartName') || {}).textContent, panel: (document.querySelector('.edUnitPanel') || {}).innerText || null,
    heads: [...document.querySelectorAll('.edHP')].filter(e => e.offsetParent).map(e => (e.children[0] || e).textContent) });
  const left = say(), rows = () => [...document.querySelectorAll('.edN')];
  let r = null;
  if (!/^Engines? 2/.test(left.title || '')) { r = rows().find(e => /^\W*Engines? 2(-\d)? ·/.test(e.textContent.trim())); if (r) (r.onclick ? r : r.querySelector('*') || r).click(); }
  const two = say(), P = rows().find(e => /^\W*Powerplant/.test(e.textContent.trim()));
  if (P) P.click(); const power = say();
  const back = rows().find(e => /^\W*Engines? 2(-\d)? ·/.test(e.textContent.trim())); if (back) back.click();
  const show = () => { const on = document.querySelector('.edN.on'); if (on) on.scrollIntoView({ block: 'center' }); };
  show(); setTimeout(show, 1500); setTimeout(show, 4000);
  return { asLoaded: left, clicked: r ? r.textContent.trim() : null, two, powerHeads: power.heads, last: say(),
           parts: window.CAGE_PARTS.CAGE_PARTS.filter(q => q.parent === 'power').map(q => q.name) };
})()
