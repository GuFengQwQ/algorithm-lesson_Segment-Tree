/* The same palette tokens drive the page and both Canvas renderers. */
(() => {
  'use strict';
  const keys = 'base mantle crust surface edge ink muted quiet blue sapphire green amber peach red teal mauve ceramic'.split(' ');
  const palette = (name,dark,hex) => ({
    name,dark,colors:Object.fromEntries(hex.split(' ').map((value,i) => [keys[i],'#'+value])),
  });
  const palettes = {
    latte: palette('Catppuccin Latte',false,'eff1f5 e6e9ef dce0e8 ccd0da bcc0cc 4c4f69 6c6f85 9ca0b0 1e66f5 209fb5 40a02b df8e1d fe640b d20f39 179299 8839ef dce5f1'),
    alabaster: palette('宣纸素墨',false,'faf8f5 f2efe9 eae4dc e5e0d8 d4cabd 1c1917 57534e 958780 2563eb 0369a1 15803d ca8a04 ea580c dc2626 0d9488 7c3aed eee5da'),
    snow: palette('极光雪白',false,'ffffff f8fafc eef4fa e2e8f0 cbd5e1 0f172a 64748b 899bb1 0284c7 0369a1 059669 d97706 ea580c e11d48 0891b2 4f46e5 dcecf9'),
    dawn: palette('Rosé Pine Dawn',false,'faf4ed f2e9e1 ece2d9 dfdad9 cecacd 575279 797593 9893a5 286983 286983 56949f ea9d34 d7827e b4637a 286983 907aa9 efe0e6'),
    frappe: palette('Catppuccin Frappé',true,'303446 292c3c 232634 414559 51576d c6d0f5 a5adce 737994 8caaee 85c1dc a6d189 e5c890 ef9f76 e78284 81c8be ca9ee6 51576d'),
    macchiato: palette('Catppuccin Macchiato',true,'24273a 1e2030 181926 363a4f 494d64 cad3f5 a5adcb 6e738d 8aadf4 7dc4e4 a6da95 eed49f f5a97f ed8796 8bd5ca c6a0f6 494d64'),
    mocha: palette('Catppuccin Mocha',true,'1e1e2e 181825 11111b 313244 45475a cdd6f4 a6adc8 6c7086 89b4fa 74c7ec a6e3a1 f9e2af fab387 f38ba8 94e2d5 cba6f7 45475a'),
  };
  const tokens = Object.fromEntries(keys.map(key => [key,key]));
  const storageKey = 'segtree.theme';
  const params = new URLSearchParams(location.search);
  const valid = value => Object.hasOwn(palettes,value) ? value : null;
  const fromURL = valid(params.get('theme'));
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
    const {dark,colors} = palettes[name];
    root.dataset.theme = name;
    root.style.colorScheme = dark ? 'dark' : 'light';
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
    if (params.has('theme')) {
      const url = new URL(location.href);
      url.searchParams.set('theme',name);
      try { history.replaceState(null,'',url); } catch { /* Some file origins disallow history writes. */ }
    }
    apply(name);
  }
  function mount(host) {
    host.innerHTML = `<details class="theme-picker">
      <summary aria-label="配色"><i class="theme-dot" aria-hidden="true"></i><span class="current-theme"></span></summary>
      <div class="theme-options" aria-label="配色">${Object.entries(palettes).map(([id,{name,colors}]) =>
        `<button type="button" data-choice="${id}" aria-pressed="false"><i class="theme-dot" aria-hidden="true" style="--dot:${colors.blue};--dot-bg:${colors.base}"></i>${name}</button>`
      ).join('')}</div></details>`;
    const picker = host.querySelector('details'), summary = picker.querySelector('summary');
    const update = () => {
      const {name} = palettes[current];
      summary.setAttribute('aria-label',`配色 · ${name}`);
      summary.querySelector('.current-theme').textContent = name;
      for (const button of picker.querySelectorAll('[data-choice]')) {
        button.setAttribute('aria-pressed',String(button.dataset.choice === current));
      }
    };
    picker.addEventListener('click',event => {
      const button = event.target.closest('[data-choice]');
      if (!button) return;
      choose(button.dataset.choice);
      picker.open = false;
      summary.focus();
    });
    picker.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || !picker.open) return;
      picker.open = false;
      summary.focus();
    });
    document.addEventListener('pointerdown',event => {
      if (!picker.contains(event.target)) picker.open = false;
    });
    window.addEventListener('segtree-theme',update);
    update();
  }

  apply(fromURL ?? saved() ?? 'latte');
  window.addEventListener('storage',event => {
    if (!fromURL && event.key === storageKey) apply(saved() ?? 'latte');
  });
  globalThis.VizThemes = {
    tokens,mix,forText,mount,
    get name() { return current; },
    get colors() { return palettes[current].colors; },
    get dark() { return palettes[current].dark; },
  };
})();
