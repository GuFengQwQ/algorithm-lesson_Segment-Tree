/* The same palette tokens drive the page and both Canvas renderers. */
(() => {
  'use strict';
  const keys = 'base mantle crust surface edge ink muted quiet blue sapphire green amber peach red teal mauve ceramic'.split(' ');
  const palette = hex => Object.fromEntries(hex.split(' ').map((value,i) => [keys[i],'#'+value]));
  const palettes = {
    latte: palette('eff1f5 e6e9ef dce0e8 ccd0da bcc0cc 4c4f69 6c6f85 9ca0b0 1e66f5 209fb5 40a02b df8e1d fe640b d20f39 179299 8839ef dce5f1'),
    frappe: palette('303446 292c3c 232634 414559 51576d c6d0f5 a5adce 737994 8caaee 85c1dc a6d189 e5c890 ef9f76 e78284 81c8be ca9ee6 51576d'),
  };
  const tokens = Object.fromEntries(keys.map(key => [key,key]));
  const storageKey = 'segtree.theme';
  const valid = value => Object.hasOwn(palettes,value) ? value : null;
  const urlTheme = () => {
    const value = new URLSearchParams(location.search).get('theme');
    if (value === 'light') return 'latte';
    if (value === 'dark') return 'frappe';
    return valid(value);
  };
  const saved = () => {
    try { return valid(localStorage.getItem(storageKey)); }
    catch { return null; }
  };
  let current, textColors;
  const rgb = hex => [1,3,5].map(start => parseInt(hex.slice(start,start+2),16));
  function luminance(hex) {
    return rgb(hex).map(value => value/255).map(value =>
      value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4
    ).reduce((sum,v,i) => sum+v*[.2126,.7152,.0722][i],0);
  }
  function contrast(a,b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  function mix(a,b,t) {
    if (!a || !b || a === b) return b ?? a;
    const target = rgb(b);
    return '#'+rgb(a).map((value,i) => Math.round(value+(target[i]-value)*t).toString(16).padStart(2,'0')).join('');
  }
  function forText(key) {
    return textColors[key] ?? key;
  }
  function apply(name) {
    if (name === current) return;
    current = name;
    const root = document.documentElement;
    const colors = palettes[name];
    root.dataset.theme = name;
    root.style.colorScheme = name === 'frappe' ? 'dark' : 'light';
    textColors = {};
    for (const [key,color] of Object.entries(colors)) {
      root.style.setProperty('--'+key,color);
      let adjusted = color;
      for (let i=1; i<=10 && contrast(adjusted,colors.base)<4.65; i++) adjusted = mix(color,colors.ink,i/10);
      textColors[key] = adjusted;
      root.style.setProperty('--'+key+'-ink',adjusted);
    }
    window.dispatchEvent(new CustomEvent('segtree-theme'));
  }
  function choose(name) {
    if (!valid(name)) return;
    try { localStorage.setItem(storageKey,name); } catch { /* The theme still travels with local links. */ }
    const url = new URL(location.href);
    if (url.searchParams.has('theme')) {
      url.searchParams.set('theme',name);
      try { history.replaceState(null,'',url); } catch { /* Some file origins disallow history writes. */ }
    }
    apply(name);
  }
  function mount(host) {
    host.innerHTML = `<button type="button" id="theme-toggle" class="theme-toggle">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.55"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path class="moon-icon" d="M20.5 15.1A8.5 8.5 0 0 1 8.9 3.5a8.8 8.8 0 1 0 11.6 11.6Z"/>
        <g class="sun-icon">
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>
        </g>
      </svg>
    </button>`;
    const button = host.firstElementChild;
    const update = () => {
      const label = current === 'latte' ? '切换到暗色' : '切换到亮色';
      button.title = label;
      button.setAttribute('aria-label',label);
    };
    button.addEventListener('click',() => choose(current === 'latte' ? 'frappe' : 'latte'));
    window.addEventListener('segtree-theme',update);
    update();
  }

  apply(urlTheme() ?? saved() ?? 'latte');
  window.addEventListener('storage',event => {
    if (!urlTheme() && event.key === storageKey) apply(saved() ?? 'latte');
  });
  globalThis.VizThemes = {
    tokens,mix,forText,mount,
    get name() { return current; },
    get colors() { return palettes[current]; },
    get dark() { return current === 'frappe'; },
  };
})();
