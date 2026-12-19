/* Realistyczne uprawnienia ról w firmie budowlanej (zamiast "każdy widzi prawie wszystko").
   Nadpisuje ROLES; własne ustawienia firmy (S.biz.acl, granty) nadal mają pierwszeństwo. */
(function () {
  'use strict';
  if (typeof ROLES === 'undefined' || typeof PANELS === 'undefined') return;
  var ids = {}; PANELS.forEach(function (p) { ids[p[0]] = 1; });
  var A = { prod: ['rd', 'pr', 'fu'], cli: ['mk', 'sa', 'as'], biz: ['op', 'ad', 'fi', 'le', 'hr', 'pu', 'it', 'in'] };
  function areas(list) {
    var o = [];
    list.forEach(function (a) { ['pj', 'gn'].forEach(function (k) { o.push(k + '_a_' + a); }); });
    ['prod', 'cli', 'biz'].forEach(function (s) {
      if (A[s].some(function (a) { return list.indexOf(a) >= 0; })) { o.push('pj_s_' + s, 'gn_s_' + s); }
    });
    return o;
  }
  function uniq(a) { var s = {}; return a.filter(function (x) { return ids[x] && !s[x] && (s[x] = 1); }); }
  var common = ['tsk', 'tms', 'lve', 'gen', 'wsz', 'ph_it2'];
  var fin = ['fin', 'inv', 'ivt', 'ivr', 'pay', 'ctr', 'rpt', 'trm', 'kgw', 'wnd', 'eks'];
  var KP = (ROLES['Kierownik projektu'] || []).filter(function (x) { return !/^(pj|gn)_a_(hr|le|fi|in)$/.test(x); });
  var next = {
    'Pracownik': common.concat(['prj', 'bud', 'lrn', 'ph_pr3', 'ph_pr4', 'pfe'], areas(['pr'])),
    'Magazynier': common.concat(['wh', 'buy', 'res', 'trm', 'ph_fu1', 'ph_pr3'], areas(['fu'])),
    'Księgowy': common.concat(fin, areas(['fi', 'pu'])),
    'Dyrektor finansowy': common.concat(fin, ['buy', 'rnt', 'ana', 'por'], areas(['fi', 'pu', 'ad', 'le'])),
    'Handlowiec': common.concat(['sal', 'crm', 'mkt', 'ctr', 'ph_as1'], areas(['mk', 'sa', 'as'])),
    'HR': common.concat(['hr', 'org', 'lrn', 'rec', 'onb', 'edoc', 'trm', 'ph_pr4'], areas(['hr'])),
    'Prawnik': common.concat(['leg', 'buy', 'ctr', 'trm', 'kgw', 'wnd', 'bkb'], areas(['le'])),
    'Kierownik projektu': KP.concat(['wh', 'buy', 'res', 'ctr', 'bkb'])
  };
  Object.keys(next).forEach(function (r) { ROLES[r] = uniq(next[r]); });
})();
