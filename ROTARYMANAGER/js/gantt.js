'use strict';
window.RC = window.RC || {};

RC.Gantt = (function() {

  // ── État interne ──────────────────────────────────────────────────────────
  var state = {
    view:        'multi',   // 'multi' | 'annual' | 'quarter'
    year:        new Date().getFullYear(),
    filterType:  'all',
    filterStatut:'all',
    filterResp:  'all',
    search:      ''
  };

  // ── Constantes visuelles ─────────────────────────────────────────────────
  var LABEL_W  = 230;
  var COL_MONTH_W = 52;   // px par mois (multi-year)
  var COL_WEEK_W  = 28;   // px par semaine (annual)

  var STATUT_COLORS = {
    idee:         '#adb5bd',
    planification:'#17a2b8',
    en_cours:     '#0047BA',
    termine:      '#28a745',
    suspendu:     '#ffc107'
  };
  var TYPE_COLORS = {
    service:      '#0047BA',
    convivialite: '#F7A81B',
    fondation:    '#6f42c1',
    jeunesse:     '#28a745',
    interne:      '#6c757d'
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  function _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function _fmtShort(d) { return RC.App.formatDateShort(d); }
  function _fmtCur(n)   { return RC.App.formatCurrency(n); }

  // Semaines ISO d'une année
  function _weeksInYear(year) {
    var weeks = [];
    var d = new Date(year, 0, 1);
    // Aller au lundi de la semaine 1
    var dow = d.getDay(); // 0=dim
    var diff = (dow <= 1) ? (1 - dow) : (8 - dow);
    d.setDate(d.getDate() + diff);
    var w = 1;
    while (d.getFullYear() <= year && w <= 54) {
      weeks.push({ num: w, start: new Date(d), end: new Date(d.getTime() + 6*864e5) });
      d.setDate(d.getDate() + 7);
      w++;
      if (d.getFullYear() > year) break;
    }
    return weeks;
  }

  // Mois dans la plage [minDate, maxDate]
  function _monthsInRange(minDate, maxDate) {
    var months = [], cur = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    while (cur <= maxDate) {
      months.push(new Date(cur));
      cur.setMonth(cur.getMonth() + 1);
    }
    return months;
  }

  // Trimestres d'une année
  function _quartersInYear(year) {
    return [
      { label: 'T1', start: new Date(year,0,1), end: new Date(year,2,31) },
      { label: 'T2', start: new Date(year,3,1), end: new Date(year,5,30) },
      { label: 'T3', start: new Date(year,6,1), end: new Date(year,8,30) },
      { label: 'T4', start: new Date(year,9,1), end: new Date(year,11,31) }
    ];
  }

  // ── Filtrage des projets ──────────────────────────────────────────────────
  function _filter(projets) {
    return projets.filter(function(p) {
      if (!p.dateDebut || !p.dateFin) return false;
      if (state.filterType !== 'all' && p.type !== state.filterType) return false;
      if (state.filterStatut !== 'all' && p.statut !== state.filterStatut) return false;
      if (state.filterResp !== 'all' && p.responsable !== state.filterResp) return false;
      if (state.search) {
        var q = state.search.toLowerCase();
        if ((p.titre||'').toLowerCase().indexOf(q) === -1 && (p.description||'').toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  // ── Responsables uniques ──────────────────────────────────────────────────
  function _responsables(projets) {
    var r = [];
    projets.forEach(function(p) { if (p.responsable && r.indexOf(p.responsable) === -1) r.push(p.responsable); });
    return r.sort();
  }

  // ── Métriques bar ─────────────────────────────────────────────────────────
  function _barMetrics(p, globalMin, totalMs) {
    var start = new Date(p.dateDebut) < globalMin ? globalMin : new Date(p.dateDebut);
    var end   = new Date(p.dateFin);
    if (start > new Date(globalMin.getTime() + totalMs)) return null;
    if (end < globalMin) return null;
    if (end > new Date(globalMin.getTime() + totalMs)) end = new Date(globalMin.getTime() + totalMs);
    var left  = Math.max(0, (start - globalMin) / totalMs * 100);
    var width = Math.max(0.5, (end - start) / totalMs * 100);
    return { left: left, width: width };
  }

  // ── Rendu barre projet ────────────────────────────────────────────────────
  function _barHtml(p, m, pct, actions, globalMin, totalMs) {
    var barColor = STATUT_COLORS[p.statut] || '#0047BA';
    var isSusp = p.statut === 'suspendu';
    var today = new Date();
    var todayPct = null;
    if (today >= globalMin && today <= new Date(globalMin.getTime() + totalMs)) {
      todayPct = (today - globalMin) / totalMs * 100;
    }

    var html = '<div style="flex:1;position:relative;display:flex;align-items:center;overflow:hidden;">';

    // Barre principale
    html += '<div style="position:absolute;top:7px;bottom:7px;' +
      'left:calc(' + m.left + '% + 2px);width:calc(' + m.width + '% - 4px);' +
      'min-width:4px;border-radius:6px;' +
      'background:' + (isSusp
        ? 'repeating-linear-gradient(45deg,' + barColor + ',' + barColor + ' 5px,rgba(255,255,255,.35) 5px,rgba(255,255,255,.35) 10px)'
        : barColor) + ';' +
      'box-shadow:0 2px 8px rgba(0,0,0,.13);overflow:hidden;cursor:pointer;' +
      'display:flex;align-items:center;"' +
      ' onclick="RC.Projets.openModal(\'' + p.id + '\')"' +
      ' title="' + _esc(p.titre) + ' · ' + _fmtShort(p.dateDebut) + ' → ' + _fmtShort(p.dateFin) + ' · ' + pct + '%">';

    // Progression overlay
    if (pct > 0 && pct < 100) {
      html += '<div style="position:absolute;left:0;top:0;bottom:0;width:' + pct + '%;' +
        'background:rgba(255,255,255,.22);border-radius:6px 0 0 6px;pointer-events:none;"></div>';
    }
    // Label
    if (m.width > 7) {
      html += '<span style="position:relative;z-index:1;padding:0 8px;font-size:10px;font-weight:700;' +
        'color:' + (p.statut === 'idee' || p.statut === 'convivialite' ? '#555' : '#fff') + ';' +
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">' +
        _esc(p.titre) + (pct > 0 ? ' · ' + pct + '%' : '') +
        '</span>';
    }
    html += '</div>';

    // Jalons (actions avec échéance)
    actions.forEach(function(act) {
      if (!act.echeance) return;
      var actDate = new Date(act.echeance);
      if (actDate < globalMin || actDate > new Date(globalMin.getTime() + totalMs)) return;
      var jalPct = (actDate - globalMin) / totalMs * 100;
      var jalColor = act.statut === 'terminee' ? '#28a745' : act.priorite === 'haute' ? '#dc3545' : '#F7A81B';
      html += '<div style="position:absolute;top:50%;transform:translate(-50%,-50%);' +
        'left:' + jalPct + '%;width:10px;height:10px;border-radius:50%;' +
        'background:' + jalColor + ';border:2px solid #fff;' +
        'box-shadow:0 1px 4px rgba(0,0,0,.25);z-index:4;pointer-events:none;"' +
        ' title="' + _esc(act.titre) + ' — ' + _fmtShort(act.echeance) + '"></div>';
    });

    // Ligne du jour
    if (todayPct !== null) {
      html += '<div style="position:absolute;top:0;bottom:0;left:' + todayPct + '%;' +
        'width:2px;background:#dc3545;opacity:.65;pointer-events:none;z-index:3;"></div>';
    }

    html += '</div>';
    return html;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  VUE MULTI-ANNÉES
  // ═══════════════════════════════════════════════════════════════════════════
  function _renderMulti(projets, allProjets, actions) {
    var withDates = _filter(allProjets);
    if (!withDates.length) return _emptyMsg();

    var allStarts = withDates.map(function(p){ return new Date(p.dateDebut); });
    var allEnds   = withDates.map(function(p){ return new Date(p.dateFin); });
    var globalMin = new Date(Math.min.apply(null, allStarts));
    var globalMax = new Date(Math.max.apply(null, allEnds));
    globalMin = new Date(globalMin.getFullYear(), globalMin.getMonth(), 1);
    globalMax = new Date(globalMax.getFullYear(), globalMax.getMonth() + 1, 0);
    var totalMs = globalMax - globalMin;

    var months = _monthsInRange(globalMin, globalMax);
    var MOIS = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];

    // Regroupement par années
    var yearSpans = [];
    months.forEach(function(m, i) {
      var y = m.getFullYear();
      if (!yearSpans.length || yearSpans[yearSpans.length-1].year !== y)
        yearSpans.push({ year: y, startIdx: i, count: 0 });
      yearSpans[yearSpans.length-1].count++;
    });

    var minW = LABEL_W + months.length * COL_MONTH_W;
    var today = new Date();

    var html = '<div style="overflow-x:auto;"><div style="min-width:' + minW + 'px;">';

    // ── En-tête années ──
    html += '<div style="display:flex;border-bottom:1px solid #e0e7ff;position:sticky;top:0;z-index:10;background:#f0f4ff;">';
    html += '<div style="min-width:' + LABEL_W + 'px;background:#e8efff;border-right:2px solid #c5d2f6;"></div>';
    html += '<div style="flex:1;display:flex;">';
    yearSpans.forEach(function(ys) {
      html += '<div style="flex:' + ys.count + ';text-align:center;font-weight:800;font-size:12px;' +
        'color:var(--primary);padding:5px 0;background:linear-gradient(135deg,#e8efff,#d8e6ff);' +
        'border-right:2px solid #c5d2f6;letter-spacing:.5px;">' + ys.year + '</div>';
    });
    html += '</div></div>';

    // ── En-tête mois ──
    html += '<div style="display:flex;border-bottom:2px solid #c5d2f6;position:sticky;top:28px;z-index:9;background:#f8f9ff;">';
    html += '<div style="min-width:' + LABEL_W + 'px;background:#f0f4ff;border-right:2px solid #c5d2f6;' +
      'font-size:11px;font-weight:700;color:#888;padding:6px 12px;display:flex;align-items:center;">Projet</div>';
    html += '<div style="flex:1;display:flex;">';
    months.forEach(function(m) {
      var isNow = m.getFullYear() === today.getFullYear() && m.getMonth() === today.getMonth();
      html += '<div style="flex:1;text-align:center;font-size:10px;font-weight:' + (isNow ? '800' : '600') + ';' +
        'color:' + (isNow ? 'var(--primary)' : '#555') + ';padding:5px 2px;white-space:nowrap;' +
        'background:' + (isNow ? 'rgba(0,71,186,.06)' : 'transparent') + ';border-right:1px solid #eef1fa;">' +
        MOIS[m.getMonth()] + '</div>';
    });
    html += '</div></div>';

    // ── Lignes projets ──
    withDates.forEach(function(p, idx) {
      var projActions = actions.filter(function(a){ return a.projetId === p.id; });
      var done = projActions.filter(function(a){ return a.statut === 'terminee'; }).length;
      var pct = projActions.length > 0 ? Math.round(done / projActions.length * 100) : (p.progression || 0);
      var m = _barMetrics(p, globalMin, totalMs);
      var barColor = STATUT_COLORS[p.statut] || '#0047BA';
      var rowBg = idx % 2 === 0 ? '#fff' : '#fafbff';
      var durMs = new Date(p.dateFin) - new Date(p.dateDebut);
      var durMois = Math.round(durMs / (30*864e5));

      html += '<div style="display:flex;border-bottom:1px solid #eef1fa;min-height:46px;background:' + rowBg + ';"' +
        ' onmouseenter="this.style.background=\'#eef4ff\'" onmouseleave="this.style.background=\'' + rowBg + '\'">';

      // Label
      html += '<div style="min-width:' + LABEL_W + 'px;border-right:2px solid #e0e7ff;padding:7px 12px;' +
        'display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="RC.Projets.openModal(\'' + p.id + '\')">';
      html += '<div style="width:10px;height:10px;border-radius:3px;background:' + barColor + ';flex-shrink:0;"></div>';
      html += '<div style="min-width:0;">';
      html += '<div style="font-size:12px;font-weight:700;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + _esc(p.titre) + '">' + _esc(p.titre) + '</div>';
      html += '<div style="font-size:10px;color:#888;">' + (RC.CONFIG.STATUTS_PROJET_LABELS[p.statut] || p.statut) +
        ' · ' + pct + '%' + (durMois > 0 ? ' · ' + durMois + ' mois' : '') + '</div>';
      html += '</div></div>';

      // Timeline
      if (m) {
        html += _barHtml(p, m, pct, projActions, globalMin, totalMs);
      } else {
        html += '<div style="flex:1;"></div>';
      }

      html += '</div>';
    });

    // Projets sans dates
    var noDates = allProjets.filter(function(p){ return !p.dateDebut || !p.dateFin; });
    if (noDates.length) {
      html += '<div style="padding:10px 16px;background:#fffbf0;border-top:1px solid #fde68a;font-size:12px;color:#92400e;">' +
        '<i class="fa-solid fa-triangle-exclamation me-2"></i>' +
        '<strong>' + noDates.length + ' projet(s) sans dates</strong> non affichés : ' +
        noDates.map(function(p){
          return '<span style="cursor:pointer;text-decoration:underline;" onclick="RC.Projets.openModal(\'' + p.id + '\')">' + _esc(p.titre) + '</span>';
        }).join(', ') + '</div>';
    }

    html += _legend();
    html += '</div></div>';
    return html;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  VUE ANNUELLE (semaines)
  // ═══════════════════════════════════════════════════════════════════════════
  function _renderAnnual(projets, allProjets, actions) {
    var year = state.year;
    var globalMin = new Date(year, 0, 1);
    var globalMax = new Date(year, 11, 31);
    var totalMs = globalMax - globalMin + 864e5;

    var filtered = _filter(allProjets).filter(function(p) {
      var s = new Date(p.dateDebut), e = new Date(p.dateFin);
      return e >= globalMin && s <= globalMax;
    });

    if (!filtered.length) return _emptyMsg();

    var weeks  = _weeksInYear(year);
    var MOIS   = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
    var today  = new Date();
    var minW   = LABEL_W + weeks.length * COL_WEEK_W;

    // Regroupement semaines par mois
    var monthSpans = [];
    weeks.forEach(function(w, i) {
      var mn = w.start.getMonth();
      if (!monthSpans.length || monthSpans[monthSpans.length-1].month !== mn)
        monthSpans.push({ month: mn, startIdx: i, count: 0 });
      monthSpans[monthSpans.length-1].count++;
    });

    var html = '<div style="overflow-x:auto;"><div style="min-width:' + minW + 'px;">';

    // En-tête mois
    html += '<div style="display:flex;border-bottom:1px solid #e0e7ff;position:sticky;top:0;z-index:10;background:#f0f4ff;">';
    html += '<div style="min-width:' + LABEL_W + 'px;background:#e8efff;border-right:2px solid #c5d2f6;"></div>';
    html += '<div style="flex:1;display:flex;">';
    monthSpans.forEach(function(ms) {
      html += '<div style="flex:' + ms.count + ';text-align:center;font-weight:700;font-size:11px;' +
        'color:var(--primary);padding:5px 2px;background:linear-gradient(135deg,#e8efff,#d8e6ff);' +
        'border-right:2px solid #c5d2f6;">' + MOIS[ms.month] + '</div>';
    });
    html += '</div></div>';

    // En-tête semaines
    html += '<div style="display:flex;border-bottom:2px solid #c5d2f6;position:sticky;top:27px;z-index:9;background:#f8f9ff;">';
    html += '<div style="min-width:' + LABEL_W + 'px;background:#f0f4ff;border-right:2px solid #c5d2f6;' +
      'font-size:11px;font-weight:700;color:#888;padding:5px 12px;display:flex;align-items:center;">Projet</div>';
    html += '<div style="flex:1;display:flex;">';
    weeks.forEach(function(w) {
      var isNow = today >= w.start && today <= w.end;
      html += '<div style="flex:1;text-align:center;font-size:9px;font-weight:' + (isNow ? '800' : '500') + ';' +
        'color:' + (isNow ? 'var(--primary)' : '#888') + ';padding:4px 1px;' +
        'background:' + (isNow ? 'rgba(0,71,186,.07)' : 'transparent') + ';' +
        'border-right:1px solid #eef1fa;white-space:nowrap;">S' + w.num + '</div>';
    });
    html += '</div></div>';

    // Lignes
    filtered.forEach(function(p, idx) {
      var projActions = actions.filter(function(a){ return a.projetId === p.id; });
      var done = projActions.filter(function(a){ return a.statut === 'terminee'; }).length;
      var pct = projActions.length > 0 ? Math.round(done / projActions.length * 100) : (p.progression || 0);
      var m = _barMetrics(p, globalMin, totalMs);
      var barColor = STATUT_COLORS[p.statut] || '#0047BA';
      var rowBg = idx % 2 === 0 ? '#fff' : '#fafbff';

      html += '<div style="display:flex;border-bottom:1px solid #eef1fa;min-height:44px;background:' + rowBg + ';"' +
        ' onmouseenter="this.style.background=\'#eef4ff\'" onmouseleave="this.style.background=\'' + rowBg + '\'">';

      html += '<div style="min-width:' + LABEL_W + 'px;border-right:2px solid #e0e7ff;padding:7px 12px;' +
        'display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="RC.Projets.openModal(\'' + p.id + '\')">';
      html += '<div style="width:10px;height:10px;border-radius:3px;background:' + barColor + ';flex-shrink:0;"></div>';
      html += '<div style="min-width:0;">';
      html += '<div style="font-size:12px;font-weight:700;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + _esc(p.titre) + '">' + _esc(p.titre) + '</div>';
      html += '<div style="font-size:10px;color:#888;">' + (RC.CONFIG.STATUTS_PROJET_LABELS[p.statut] || p.statut) + ' · ' + pct + '%</div>';
      html += '</div></div>';

      if (m) {
        html += _barHtml(p, m, pct, projActions, globalMin, totalMs);
      } else {
        html += '<div style="flex:1;"></div>';
      }

      html += '</div>';
    });

    html += _legend();
    html += '</div></div>';
    return html;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  VUE TRIMESTRIELLE
  // ═══════════════════════════════════════════════════════════════════════════
  function _renderQuarter(projets, allProjets, actions) {
    var year     = state.year;
    var quarters = _quartersInYear(year);
    var globalMin = new Date(year, 0, 1);
    var globalMax = new Date(year, 11, 31);
    var totalMs   = globalMax - globalMin + 864e5;

    var filtered = _filter(allProjets).filter(function(p) {
      var s = new Date(p.dateDebut), e = new Date(p.dateFin);
      return e >= globalMin && s <= globalMax;
    });

    if (!filtered.length) return _emptyMsg();

    var today = new Date();
    var minW  = LABEL_W + 4 * 130; // 4 trimestres × 130px

    var html = '<div style="overflow-x:auto;"><div style="min-width:' + minW + 'px;">';

    // En-tête trimestres
    html += '<div style="display:flex;border-bottom:2px solid #c5d2f6;position:sticky;top:0;z-index:10;background:#f0f4ff;">';
    html += '<div style="min-width:' + LABEL_W + 'px;background:#e8efff;border-right:2px solid #c5d2f6;' +
      'font-size:11px;font-weight:700;color:#888;padding:7px 12px;">Projet</div>';
    html += '<div style="flex:1;display:flex;">';
    quarters.forEach(function(q) {
      var isNow = today >= q.start && today <= q.end;
      html += '<div style="flex:1;text-align:center;font-weight:800;font-size:13px;' +
        'color:' + (isNow ? '#fff' : 'var(--primary)') + ';padding:7px 0;' +
        'background:' + (isNow ? 'var(--primary)' : 'linear-gradient(135deg,#e8efff,#d8e6ff)') + ';' +
        'border-right:2px solid #c5d2f6;">' + q.label + ' ' + year + '</div>';
    });
    html += '</div></div>';

    filtered.forEach(function(p, idx) {
      var projActions = actions.filter(function(a){ return a.projetId === p.id; });
      var done = projActions.filter(function(a){ return a.statut === 'terminee'; }).length;
      var pct = projActions.length > 0 ? Math.round(done / projActions.length * 100) : (p.progression || 0);
      var m = _barMetrics(p, globalMin, totalMs);
      var barColor = STATUT_COLORS[p.statut] || '#0047BA';
      var rowBg = idx % 2 === 0 ? '#fff' : '#fafbff';

      html += '<div style="display:flex;border-bottom:1px solid #eef1fa;min-height:44px;background:' + rowBg + ';"' +
        ' onmouseenter="this.style.background=\'#eef4ff\'" onmouseleave="this.style.background=\'' + rowBg + '\'">';

      html += '<div style="min-width:' + LABEL_W + 'px;border-right:2px solid #e0e7ff;padding:7px 12px;' +
        'display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="RC.Projets.openModal(\'' + p.id + '\')">';
      html += '<div style="width:10px;height:10px;border-radius:3px;background:' + barColor + ';flex-shrink:0;"></div>';
      html += '<div style="min-width:0;">';
      html += '<div style="font-size:12px;font-weight:700;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + _esc(p.titre) + '</div>';
      html += '<div style="font-size:10px;color:#888;">' + (RC.CONFIG.STATUTS_PROJET_LABELS[p.statut] || p.statut) + ' · ' + pct + '%</div>';
      html += '</div></div>';

      if (m) {
        html += _barHtml(p, m, pct, projActions, globalMin, totalMs);
      } else {
        html += '<div style="flex:1;"></div>';
      }

      html += '</div>';
    });

    html += _legend();
    html += '</div></div>';
    return html;
  }

  // ── Message vide ─────────────────────────────────────────────────────────
  function _emptyMsg() {
    return '<div class="empty-state py-5">' +
      '<i class="fa-solid fa-calendar-xmark" style="font-size:48px;color:#ddd;margin-bottom:12px;display:block;"></i>' +
      '<h5 style="color:#999;">Aucun projet avec dates dans cette période</h5>' +
      '<p class="text-muted" style="font-size:13px;">Créez ou éditez des projets en renseignant une date de début et une date de fin.</p>' +
      '<button class="btn btn-outline-primary btn-sm mt-2" onclick="RC.App.navigate(\'projets\')"><i class="fa-solid fa-diagram-project me-1"></i>Gérer les projets</button>' +
      '</div>';
  }

  // ── Légende ───────────────────────────────────────────────────────────────
  function _legend() {
    return '<div style="padding:10px 16px;background:#f8f9ff;border-top:1px solid #e0e7ff;' +
      'display:flex;gap:16px;align-items:center;flex-wrap:wrap;font-size:11px;color:#555;">' +
      '<span style="font-weight:700;color:#888;">Statuts :</span>' +
      Object.keys(STATUT_COLORS).map(function(k) {
        return '<span style="display:flex;align-items:center;gap:4px;">' +
          '<span style="width:12px;height:12px;border-radius:3px;background:' + STATUT_COLORS[k] + ';display:inline-block;"></span>' +
          (RC.CONFIG.STATUTS_PROJET_LABELS[k] || k) + '</span>';
      }).join('') +
      '<span style="display:flex;align-items:center;gap:4px;">' +
        '<span style="width:2px;height:14px;background:#dc3545;opacity:.7;display:inline-block;"></span>Aujourd\'hui</span>' +
      '</div>';
  }

  // ── KPI cards ─────────────────────────────────────────────────────────────
  function _kpis(projets) {
    var total     = projets.length;
    var enCours   = projets.filter(function(p){ return p.statut === 'en_cours'; }).length;
    var termines  = projets.filter(function(p){ return p.statut === 'termine'; }).length;
    var multiYear = projets.filter(function(p) {
      if (!p.dateDebut || !p.dateFin) return false;
      return new Date(p.dateFin).getFullYear() > new Date(p.dateDebut).getFullYear();
    }).length;
    var withDates = projets.filter(function(p){ return p.dateDebut && p.dateFin; }).length;

    var now = new Date();
    var overdue = projets.filter(function(p) {
      return p.dateFin && new Date(p.dateFin) < now && p.statut !== 'termine' && p.statut !== 'suspendu';
    }).length;

    return [
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-2-4">',
      '    <div class="stat-card primary">',
      '      <div class="stat-icon"><i class="fa-solid fa-diagram-project"></i></div>',
      '      <div class="stat-body"><div class="stat-value">' + total + '</div><div class="stat-label">Projets total</div><div class="stat-sub">' + withDates + ' avec dates</div></div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-2-4">',
      '    <div class="stat-card info">',
      '      <div class="stat-icon"><i class="fa-solid fa-spinner"></i></div>',
      '      <div class="stat-body"><div class="stat-value">' + enCours + '</div><div class="stat-label">En cours</div></div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-2-4">',
      '    <div class="stat-card success">',
      '      <div class="stat-icon"><i class="fa-solid fa-trophy"></i></div>',
      '      <div class="stat-body"><div class="stat-value">' + termines + '</div><div class="stat-label">Terminés</div></div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-2-4">',
      '    <div class="stat-card secondary">',
      '      <div class="stat-icon"><i class="fa-solid fa-calendar-week"></i></div>',
      '      <div class="stat-body"><div class="stat-value">' + multiYear + '</div><div class="stat-label">Pluriannuels</div></div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-2-4">',
      '    <div class="stat-card ' + (overdue > 0 ? 'danger' : 'success') + '">',
      '      <div class="stat-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>',
      '      <div class="stat-body"><div class="stat-value">' + overdue + '</div><div class="stat-label">En retard</div></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  }

  // ── Toolbar (filtres + vue) ───────────────────────────────────────────────
  function _toolbar(projets) {
    var years = [];
    projets.forEach(function(p) {
      if (!p.dateDebut || !p.dateFin) return;
      var y1 = new Date(p.dateDebut).getFullYear();
      var y2 = new Date(p.dateFin).getFullYear();
      for (var y = y1; y <= y2; y++) if (years.indexOf(y) === -1) years.push(y);
    });
    years.sort();
    var responsables = _responsables(projets);

    var html = '<div class="filter-bar mb-3" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">';

    // Sélecteur de vue
    html += '<div class="btn-group btn-group-sm">';
    html += '<button class="btn ' + (state.view === 'multi' ? 'btn-primary' : 'btn-outline-secondary') + '" onclick="RC.Gantt._setView(\'multi\')"><i class="fa-solid fa-timeline me-1"></i>Multi-années</button>';
    html += '<button class="btn ' + (state.view === 'annual' ? 'btn-primary' : 'btn-outline-secondary') + '" onclick="RC.Gantt._setView(\'annual\')"><i class="fa-solid fa-calendar-days me-1"></i>Annuel</button>';
    html += '<button class="btn ' + (state.view === 'quarter' ? 'btn-primary' : 'btn-outline-secondary') + '" onclick="RC.Gantt._setView(\'quarter\')"><i class="fa-solid fa-table-columns me-1"></i>Trimestriel</button>';
    html += '</div>';

    // Filtre année (pour vues annual/quarter)
    if (state.view !== 'multi' && years.length > 0) {
      html += '<div class="btn-group btn-group-sm">';
      years.forEach(function(y) {
        html += '<button class="btn ' + (state.year === y ? 'btn-primary' : 'btn-outline-secondary') + '" ' +
          'onclick="RC.Gantt._setYear(' + y + ')">' + y + '</button>';
      });
      html += '</div>';
    }

    // Filtre type
    html += '<select class="form-select form-select-sm" style="width:auto;" onchange="RC.Gantt._setFilter(\'type\',this.value)">' +
      '<option value="all"' + (state.filterType==='all'?' selected':'') + '>Tous types</option>';
    RC.CONFIG.TYPES_PROJET.forEach(function(t) {
      html += '<option value="' + t + '"' + (state.filterType===t?' selected':'') + '>' + (RC.CONFIG.TYPES_PROJET_LABELS[t]||t) + '</option>';
    });
    html += '</select>';

    // Filtre statut
    html += '<select class="form-select form-select-sm" style="width:auto;" onchange="RC.Gantt._setFilter(\'statut\',this.value)">' +
      '<option value="all"' + (state.filterStatut==='all'?' selected':'') + '>Tous statuts</option>';
    RC.CONFIG.STATUTS_PROJET.forEach(function(s) {
      html += '<option value="' + s + '"' + (state.filterStatut===s?' selected':'') + '>' + (RC.CONFIG.STATUTS_PROJET_LABELS[s]||s) + '</option>';
    });
    html += '</select>';

    // Filtre responsable
    if (responsables.length > 0) {
      html += '<select class="form-select form-select-sm" style="width:auto;" onchange="RC.Gantt._setFilter(\'resp\',this.value)">' +
        '<option value="all"' + (state.filterResp==='all'?' selected':'') + '>Tous responsables</option>';
      responsables.forEach(function(r) {
        html += '<option value="' + _esc(r) + '"' + (state.filterResp===r?' selected':'') + '>' + _esc(r) + '</option>';
      });
      html += '</select>';
    }

    // Recherche
    html += '<input type="search" class="form-control form-control-sm" style="width:180px;" placeholder="Rechercher..." ' +
      'value="' + _esc(state.search) + '" oninput="RC.Gantt._setSearch(this.value)">';

    // Bouton créer projet
    html += '<button class="btn btn-primary btn-sm ms-auto" onclick="RC.App.navigate(\'projets\')">' +
      '<i class="fa-solid fa-diagram-project me-1"></i>Gérer les projets</button>';

    html += '</div>';
    return html;
  }

  // ── Point d'entrée public ─────────────────────────────────────────────────
  return {

    _setView: function(v) { state.view = v; this.render(); },
    _setYear: function(y) { state.year = y; this.render(); },
    _setFilter: function(k, v) {
      if (k === 'type')   state.filterType   = v;
      if (k === 'statut') state.filterStatut = v;
      if (k === 'resp')   state.filterResp   = v;
      this.render();
    },
    _setSearch: function(v) { state.search = v; this.render(); },

    init: function(container) {
      this.container = container;
      // Synchroniser l'année avec l'exercice en cours
      if (state.year === new Date().getFullYear()) {
        var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
        if (settings.dateDebutExercice) {
          state.year = new Date(settings.dateDebutExercice).getFullYear();
        }
      }
      this.render();
    },

    render: function() {
      if (!this.container) return;
      var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
      var actions = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.actions);
      var filtered = _filter(projets);

      var ganttContent = '';
      if (state.view === 'multi')   ganttContent = _renderMulti(filtered, projets, actions);
      else if (state.view === 'annual')  ganttContent = _renderAnnual(filtered, projets, actions);
      else if (state.view === 'quarter') ganttContent = _renderQuarter(filtered, projets, actions);

      this.container.innerHTML = [
        '<div class="page-header">',
        '  <div>',
        '    <h2><i class="fa-solid fa-bars-progress me-2"></i>Planning Gantt</h2>',
        '    <p>Suivi visuel des projets annuels et pluriannuels</p>',
        '  </div>',
        '  <button class="btn btn-light btn-sm" onclick="RC.App.navigate(\'projets\')">',
        '    <i class="fa-solid fa-diagram-project me-1"></i>Module Projets',
        '  </button>',
        '</div>',
        _kpis(projets),
        _toolbar(projets),
        '<div class="card" style="border-radius:12px;overflow:hidden;box-shadow:var(--shadow);">',
        '  <div class="card-body p-0">',
        ganttContent,
        '  </div>',
        '</div>'
      ].join('');
    }
  };

})();
