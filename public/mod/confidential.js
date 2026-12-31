/* Konto bez dostępu do folderu poufnego: sekcje finansowe i kadrowe są ukryte. */
(function () {
  var hidden = false;
  try { hidden = window.parent !== window && !!window.parent.__bosHidden; } catch (e) {}
  if (!hidden) return;
  var IDS = ['fin', 'inv', 'ivt', 'ivr', 'pay', 'rec', 'onb', 'edoc', 'rpt', 'rnt', 'kgw', 'wnd', 'ph_fi1'];
  for (var i = PANELS.length - 1; i >= 0; i--) if (IDS.indexOf(PANELS[i][0]) >= 0) PANELS.splice(i, 1);
  Object.keys(ROLES).forEach(function (r) {
    if (Array.isArray(ROLES[r])) ROLES[r] = ROLES[r].filter(function (x) { return IDS.indexOf(x) < 0; });
  });
  var open = renderApp;
  renderApp = function () {
    if (S && IDS.indexOf(S.panel) >= 0) S.panel = 'dash';
    return open.apply(this, arguments);
  };
})();
