/* Wyraźnie klikalne i nieklikalne elementy („affordance”).
   - Główny przycisk: wypełniony akcentem, uniesiony (cień), po dotknięciu wciska się.
   - Przycisk pomocniczy (.btn.g): białe tło, ramka, cień i tekst w kolorze akcentu, więc różni się od plakietek.
   - Plakietki (.pill) i etykiety są płaskie: bez ramki i cienia, bez efektu najechania.
   - Rozwijane menu (summary) wyglądają jak przyciski pomocnicze ze strzałką.
   - Karty, kafelki KPI i wiersze, które reagują na kliknięcie, dostają klasę .clk (obwódka i cień przy najechaniu,
     strzałka w rogu kafelków). Klasę nadaje skrypt po tym, że element ma kursor „pointer”.
   - Linki w treści: kolor akcentu + podkreślenie.
   - Wyłączone przyciski: wyblakłe, bez cienia, kursor „not-allowed”.
   Zmiana tylko wyglądu: żadna funkcja ani dane nie są ruszane. Segmenty (.seg) zachowują swój wygląd. */
(function () {
  'use strict';
  var css = document.createElement('style');
  css.textContent = [
    ':root{--bdr:color-mix(in srgb,var(--mut) 42%,transparent);--bdr-h:color-mix(in srgb,var(--ac) 65%,transparent);--raise:0 1px 1px rgba(0,0,0,.05),0 1px 3px rgba(0,0,0,.09)}',
    '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--bdr:color-mix(in srgb,var(--mut) 55%,transparent);--raise:0 1px 1px rgba(0,0,0,.45),0 1px 3px rgba(0,0,0,.45)}}',
    ':root[data-theme="dark"]{--bdr:color-mix(in srgb,var(--mut) 55%,transparent);--raise:0 1px 1px rgba(0,0,0,.45),0 1px 3px rgba(0,0,0,.45)}',
    /* przycisk główny */
    'html body .btn:not(.g):not(.del):not(:disabled){box-shadow:0 1px 2px rgba(0,0,0,.22),0 4px 12px color-mix(in srgb,var(--ac) 30%,transparent),inset 0 1px 0 rgba(255,255,255,.22)}',
    'html body .btn.del:not(:disabled){box-shadow:0 1px 2px rgba(0,0,0,.22),inset 0 1px 0 rgba(255,255,255,.2)}',
    /* przycisk pomocniczy */
    'html body .btn.g,html body .btn.sm.g{background:var(--sf);color:var(--acp);border:1px solid var(--bdr);box-shadow:var(--raise);font-weight:600}',
    '@media(hover:hover){html body .btn.g:hover:not(:disabled){background:var(--acs);border-color:var(--bdr-h)}html body .btn:not(.g):not(.del):hover:not(:disabled){filter:brightness(1.07)}}',
    'html body .btn:active:not(:disabled){transform:scale(.97);filter:brightness(.93)}html body .btn.g:active:not(:disabled){background:var(--acs);box-shadow:none}',
    'html body .btn:disabled,html body .btn[disabled]{opacity:.45;box-shadow:none;cursor:not-allowed}html body .btn.g:disabled,html body .btn.g[disabled]{background:transparent;color:var(--mut)}',
    /* segmenty i inne grupy zostają płaskie */
    'html body .seg .btn,html body .seg .btn.g,html body .seg .btn.sm.g{border:0;box-shadow:none;background:transparent;color:var(--mut)}',
    'html body .seg .btn:not(.g),html body .seg .btn[aria-pressed="true"],html body .seg .btn[aria-selected="true"]{background:var(--sf);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.14),0 0 0 .5px rgba(0,0,0,.04)}',
    'html body .seg .btn.g[aria-pressed="false"]{background:transparent;color:var(--mut);box-shadow:none}',
    'html body .seg .btn{box-shadow:none!important}html body .seg .btn:not(.g),html body .seg .btn[aria-pressed="true"],html body .seg .btn[aria-selected="true"]{box-shadow:0 1px 3px rgba(0,0,0,.14),0 0 0 .5px rgba(0,0,0,.04)!important}',
    'html body .ap-chip button{box-shadow:none}',
    /* menu rozwijane i filtry */
    'details.ap-scope>summary,details.ap-filters>summary,.ap-menu>summary{background:var(--sf)!important;color:var(--acp)!important;border:1px solid var(--bdr);box-shadow:var(--raise);font-weight:600}',
    'details.ap-scope>summary b{color:var(--acp)}',
    '@media(hover:hover){details.ap-scope>summary:hover,details.ap-filters>summary:hover,.ap-menu>summary:hover{background:var(--acs)!important;border-color:var(--bdr-h)}}',
    'details.ap-scope>summary:active,details.ap-filters>summary:active,.ap-menu>summary:active{transform:scale(.97)}',
    /* IT-009: wszystko, co się rozwija po kliknięciu, ma strzałkę (obraca się po otwarciu) */
    'details.ap-filters>summary::after,details.ap-scope>summary::after{content:"";flex:none;width:7px;height:7px;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.7;transition:transform .15s}',
    'details.ap-filters[open]>summary::after,details.ap-scope[open]>summary::after,.ap-menu[open]>summary::after{transform:translateY(2px) rotate(-135deg)}',
    'details:not(.ap-menu):not(.ap-filters):not(.ap-scope):not(.pd-more)>summary[style*="display:flex"]::after{content:"";flex:none;width:7px;height:7px;margin-left:auto;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.7;transition:transform .15s}',
    'details[open]:not(.ap-menu):not(.ap-filters):not(.ap-scope):not(.pd-more)>summary[style*="display:flex"]::after{transform:translateY(2px) rotate(-135deg)}',
    '@media(prefers-reduced-motion:reduce){details.ap-filters>summary::after,details.ap-scope>summary::after{transition:none}}',
    /* plakietki i etykiety: płaskie, nie wyglądają na przyciski */
    '.pill{box-shadow:none;border:0;cursor:inherit}',
    /* linki w treści */
    '#view a:not(.btn):not(.nav){color:var(--acp);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--acp) 45%,transparent);text-underline-offset:3px}#view a:not(.btn):not(.nav):hover{text-decoration-color:currentColor}',
    /* klikalne karty, kafelki i wiersze (klasa .clk nadawana skryptem) */
    '.clk{cursor:pointer;transition:box-shadow .18s,border-color .18s,background-color .18s,transform .18s}',
    '@media(hover:hover){.clk:hover{border-color:var(--bdr-h)!important;box-shadow:0 2px 12px rgba(0,0,0,.1)}tr.clk:hover>td{background:var(--acs)}}',
    '.clk:active{transform:scale(.992)}tr.clk:active{transform:none}',
    '.kpi.clk>span:first-child{display:block;padding-right:16px}',
    '.kpi.clk,.card.clk,.tk.clk{position:relative}.kpi.clk::after{content:"›";position:absolute;right:14px;top:10px;font-size:22px;line-height:1;color:var(--mut)}',
    '@media(hover:hover){.kpi.clk:hover::after{color:var(--ac)}}',
    '@media(prefers-reduced-motion:reduce){html body .btn:active:not(:disabled),.clk:active,details.ap-scope>summary:active,.ap-menu>summary:active{transform:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---- oznaczanie klikalnych kart i wierszy ---- */
  var SEL = '#view .card,#view .kpi,#view .tk,#view .tile,#view .pcard,#view tbody tr,#view .col>div,#view li,#view .dis,#view [data-sc]', pending = 0;
  function mark() {
    pending = 0;
    var v = document.getElementById('view'); if (!v) return;
    var L = v.querySelectorAll(SEL), n = Math.min(L.length, 500);
    for (var i = 0; i < n; i++) {
      var e = L[i]; if (e.__clk !== undefined) continue;
      var c = '';
      try { c = getComputedStyle(e).cursor; } catch (x) { }
      e.__clk = c === 'pointer' ? 1 : 0;
      if (e.__clk && !e.matches('button,a,summary,label,.btn')) e.classList.add('clk');
    }
  }
  function sched() { if (!pending) { pending = 1; (window.requestAnimationFrame || setTimeout)(mark, 60); } }
  /* #view jest odtwarzany przy każdym renderze, więc obserwujemy body (jedna klatka rAF na serię zmian) */
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
  sched();
  window.bosAfford = { mark: mark };
})();
