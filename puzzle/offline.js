// Shared by both games: keeps everything on the phone and explains how to get the icon.
{
  const { name, files } = window.GAME, css = 'position:fixed;z-index:99;left:50%;transform:translateX(-50%);font:600 15px/1.4 system-ui,sans-serif;';
  const pill = document.createElement('div');
  pill.setAttribute('role', 'status'); pill.hidden = true;
  pill.style.cssText = css + 'top:max(8px,env(safe-area-inset-top));background:#eceae5;color:#1d1e20;padding:8px 16px;border-radius:20px;pointer-events:none;white-space:nowrap';
  document.body.append(pill);
  const say = t => { pill.textContent = t; pill.hidden = !t; };
  const KEY = name + '-offline-ready';
  const keep = async () => {
    if (!('serviceWorker' in navigator)) return;
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    navigator.storage?.persist?.().catch(() => {});
    const box = await caches.open(name + '-img'), have = new Set((await box.keys()).map(r => new URL(r.url).pathname));
    const todo = files.filter(f => !have.has(new URL(f, location).pathname)), all = files.length;
    let done = all - todo.length;
    const worker = async () => { for (let f; f = todo.shift();) { const r = await fetch(f); if (!r.ok) throw Error(f); await box.put(f, r); say(`Saving for offline play: ${Math.round(++done / all * 100)}%`); } };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const keepSet = new Set(files.map(f => new URL(f, location).pathname));   // images retirées du jeu : libérer la place
    for (const r of await box.keys()) if (!keepSet.has(new URL(r.url).pathname)) await box.delete(r);
    let first = true; try { first = !localStorage.getItem(KEY); localStorage.setItem(KEY, 1); } catch { }
    say(first ? 'Ready! You can play without internet.' : '');
    setTimeout(() => say(''), 5000);
  };
  const run = () => keep().catch(() => { say(navigator.onLine ? '' : 'Connect once to finish saving the game.'); setTimeout(() => say(''), 5000); });

  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), app = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  let seen = false; try { seen = !!localStorage.getItem(name + '-tip'); } catch { }
  if (ios && !app && !seen) {
    const tip = document.createElement('div');
    tip.style.cssText = css + 'bottom:max(12px,env(safe-area-inset-bottom));width:min(100vw - 24px,380px);background:#eceae5;color:#1d1e20;padding:16px;border-radius:16px;box-shadow:0 8px 40px #000c;text-align:center';
    tip.innerHTML = '<b style="font-size:18px">Get the game on your phone</b><br>1. Tap <b>Share</b> <svg viewBox="0 0 24 24" style="width:20px;height:20px;vertical-align:-4px;fill:none;stroke:#2559a8;stroke-width:2"><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>' + (/CriOS/.test(navigator.userAgent) ? ', next to the address' : ' in Safari') + '<br>2. Tap <b>Add to Home Screen</b><br>3. Open the game with its new icon<br><button style="margin-top:12px;min-height:44px;padding:0 20px;border:0;border-radius:10px;background:#1d1e20;color:#fff;font:inherit">Just play here</button>';
    tip.querySelector('button').onclick = () => { try { localStorage.setItem(name + '-tip', 1); } catch { } tip.remove(); run(); };
    document.body.append(tip);
  } else run();
}
