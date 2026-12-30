/* ==================== BOTTOM AD BAR ====================
   One file for the whole site: index.html and every other page load it, so the bar is the same everywhere. It slides in 1.2 seconds
   after the page, stays while visitors move between tabs and pages, and stays away for the rest of the visit once they press the x.
   Until a real ad fills it, visitors see the "Support & Sponsor" line.

   To fill it with an AdSense unit, put the unit's number (data-ad-slot, 10 digits) in SLOT. The ad is then asked for as soon as the bar
   has come in. Without a number there is nothing to ask for: Google would answer every request with an error in the console.
   READ FIRST: AdSense does not allow a 728x90 unit in a bar that stays on screen, nor any such bar on phones
   (https://support.google.com/adsense/answer/10734935). Fill this in only if Google has approved it for you. Otherwise leave it empty
   and use Google's own anchor ads (AdSense > Auto ads > Anchor ads). For another network or a direct sponsor, put their code in AD. */
(() => {
  const CLIENT = 'ca-pub-5186777704540226', SLOT = '', DELAY = 1200, KEY = 'ghm_ad_closed';
  const AD = `<ins class="adsbygoogle" data-ad-client="${CLIENT}" data-ad-slot="${SLOT}"></ins>`;
  const body = document.body, bar = document.createElement('aside');
  let closed = false, ready = false, anchor = false;
  try { closed = sessionStorage.getItem(KEY) === '1'; } catch {}
  bar.id = 'ad-bar'; bar.className = 'adbar'; bar.setAttribute('aria-label', 'Advertisement'); bar.inert = true;
  bar.innerHTML = `<span class="adlabel">Advertisement</span>
    <div class="adslot"><p class="adhouse"><span>This monitor is free to use. Ads and sponsors help keep it that way.</span> <a href="/contact.html#sponsor">Support &amp; Sponsor</a></p>${SLOT ? AD : ''}</div>
    <button type="button" class="adclose" aria-label="Close advertisement" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  body.append(bar);

  const show = on => { bar.classList.toggle('on', on); bar.inert = !on; body.classList.toggle('ad-on', on || anchor); };
  // asks Google for an ad; until one arrives, or if none does, the sponsor line stays
  const fill = () => {
    const ins = bar.querySelector('ins.adsbygoogle');
    if (!ins || bar.dataset.asked) return;
    bar.dataset.asked = '1';
    new MutationObserver(() => bar.classList.toggle('filled', ins.dataset.adStatus === 'filled')).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
      document.head.append(s);
    }
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { console.info('No ad:', e.message); }
  };
  // Google's own anchor ad takes over the bottom edge when it appears, and the page leaves room for its height instead
  const google = x => {
    const now = x.dataset.anchorStatus === 'displayed', h = x.offsetHeight, low = x.getBoundingClientRect().bottom > innerHeight / 2;
    if ((now && (!h || !low)) || now === anchor) return;
    anchor = now;
    if (now) body.style.setProperty('--ad', h + 'px'); else body.style.removeProperty('--ad');
    show(!now && !closed && ready);
  };
  const look = n => { if (n.nodeType === 1 && n.matches('ins.adsbygoogle')) { google(n); watch.observe(n, { attributes: true, attributeFilter: ['data-anchor-status', 'style'] }); } };
  const watch = new MutationObserver(ms => ms.forEach(m => m.type === 'childList' ? m.addedNodes.forEach(look) : google(m.target)));
  if (document.querySelector('script[src*="adsbygoogle.js"]')) { watch.observe(body, { childList: true }); [...body.children].forEach(look); }

  // counted from when the page is ready, so on a slow connection the bar never comes before the globe
  const begin = () => setTimeout(() => { ready = true; if (!closed && !anchor) { show(true); fill(); } }, DELAY);
  if (document.readyState === 'complete') begin(); else addEventListener('DOMContentLoaded', begin, { once: true });
  bar.addEventListener('click', e => {
    if (e.target.closest('.adclose')) { closed = true; try { sessionStorage.setItem(KEY, '1'); } catch {} show(false); }
    // on the globe page the app opens its own sponsor panel instead of leaving the page
    else if (e.target.closest('.adhouse a') && !dispatchEvent(new CustomEvent('ghm:sponsor', { cancelable: true }))) e.preventDefault();
  });
})();
