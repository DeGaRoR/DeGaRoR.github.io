(async () => { // the finish view, the livery section open: what the panel lists
  const wait = ms => new Promise(r => setTimeout(r, ms)), tab = document.getElementById('edTabFinish');
  if (tab) tab.click(); await wait(1500);
  const seen = g => [...document.querySelectorAll('details[data-g^="' + g + '/"]')].map(d => ({ t: d.querySelector('summary').textContent, off: d.style.display === 'none' }));
  const d10 = document.querySelector('details[data-g="livery/10"]');
  let up = d10; while (up && up !== document.body) { if (up.tagName === 'DETAILS' && up !== d10) up.open = true; up = up.parentElement; }
  const heads = [...document.querySelectorAll('summary,.h,h3,h4,.hd')].filter(e => /^\W*livery\b(?! \d)/i.test(e.textContent.trim()));
  if (d10 && d10.offsetParent === null && heads[0]) { heads[0].click(); await wait(500); }
  const d1 = document.querySelector('details[data-g="livery/1"]'); if (d1) d1.scrollIntoView({ block: 'start' }); await wait(400);
  const S = window.AEROSKIN.aeroSharedU(window.THREE);
  return { layers: seen('livery'), texts: seen('lettering'), stickers: seen('sticker'), shown: !!(d10 && d10.offsetParent), heads: heads.map(h => h.textContent.trim().slice(0, 40)), slots: S.uDecN.value };
})()
