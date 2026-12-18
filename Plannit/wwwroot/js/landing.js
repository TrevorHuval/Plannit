(function () {
    'use strict';

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var DEFAULT_SAVINGS = 1200;
    var DEFAULT_RATE = 7;
    var DEFAULT_YEARS = 20;

    var currencyFmt = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0
    });

    function formatCurrency(value) {
        return currencyFmt.format(Math.round(value));
    }

    function formatCompact(value) {
        var abs = Math.abs(value);
        var sign = value < 0 ? '-' : '';
        if (abs >= 1000000) {
            return sign + '$' + (abs / 1000000).toFixed(abs >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'M';
        }
        if (abs >= 1000) {
            return sign + '$' + Math.round(abs / 1000) + 'k';
        }
        return sign + '$' + Math.round(abs);
    }

    function niceStep(range, targetTicks) {
        if (range <= 0) return 1000;
        var rough = range / targetTicks;
        var mag = Math.pow(10, Math.floor(Math.log10(rough)));
        var norm = rough / mag;
        if (norm <= 1) return mag;
        if (norm <= 2) return 2 * mag;
        if (norm <= 2.5) return 2.5 * mag;
        if (norm <= 5) return 5 * mag;
        return 10 * mag;
    }

    function svgEl(tag, attrs) {
        var el = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            Object.keys(attrs).forEach(function (k) {
                el.setAttribute(k, String(attrs[k]));
            });
        }
        return el;
    }

    function computeProjection(startValue, monthlySavings, annualRatePct, years) {
        var monthlyRate = (annualRatePct / 100) / 12;
        var points = [{ year: 0, projected: startValue, principal: startValue }];
        var balance = startValue;
        var principal = startValue;

        for (var y = 1; y <= years; y++) {
            for (var m = 0; m < 12; m++) {
                balance = balance * (1 + monthlyRate) + monthlySavings;
                principal += monthlySavings;
            }
            points.push({ year: y, projected: balance, principal: principal });
        }
        return points;
    }

    function renderChart(svg, points, years) {
        if (!svg) return;
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }

        var title = svgEl('title', { id: 'demoChartTitle' });
        title.textContent = 'Projected portfolio value chart';
        var desc = svgEl('desc', { id: 'demoChartDesc' });
        var end = points[points.length - 1];
        desc.textContent = 'Projected balance reaches ' + formatCurrency(end.projected) +
            ' after ' + years + ' years compared with ' + formatCurrency(end.principal) + ' contributed.';
        svg.appendChild(title);
        svg.appendChild(desc);

        var w = 600;
        var h = 230;
        var padLeft = 58;
        var padRight = 20;
        var padTop = 20;
        var padBottom = 30;
        var plotW = w - padLeft - padRight;
        var plotH = h - padTop - padBottom;

        var rawMin = 0;
        var rawMax = 1000;
        points.forEach(function (p) {
            rawMin = Math.min(rawMin, p.projected, p.principal);
            rawMax = Math.max(rawMax, p.projected, p.principal);
        });

        var step = niceStep(rawMax - rawMin, 4);
        var yMin = Math.floor(rawMin / step) * step;
        var yMax = Math.ceil(rawMax / step) * step;
        if (yMax <= yMin) yMax = yMin + step;

        function xFor(year) {
            return padLeft + (year / years) * plotW;
        }
        function yFor(val) {
            return padTop + (1 - (val - yMin) / (yMax - yMin)) * plotH;
        }

        // Gridlines + Y-axis labels
        for (var v = yMin; v <= yMax + step * 0.01; v += step) {
            var y = yFor(v);
            svg.appendChild(svgEl('line', {
                x1: padLeft,
                y1: y.toFixed(1),
                x2: w - padRight,
                y2: y.toFixed(1),
                'class': v === 0 ? 'pl-chart-zero' : 'pl-chart-grid'
            }));
            var yLabel = svgEl('text', {
                x: padLeft - 8,
                y: (y + 4).toFixed(1),
                'text-anchor': 'end',
                'class': 'pl-chart-axis-text'
            });
            yLabel.textContent = formatCompact(v);
            svg.appendChild(yLabel);
        }

        // X-axis labels (Now + 4 evenly spaced steps)
        var xTicks = 4;
        for (var i = 0; i <= xTicks; i++) {
            var yr = Math.round((years * i) / xTicks);
            var x = xFor(yr);
            var xLabel = svgEl('text', {
                x: x.toFixed(1),
                y: h - 8,
                'text-anchor': i === 0 ? 'start' : (i === xTicks ? 'end' : 'middle'),
                'class': 'pl-chart-axis-text'
            });
            xLabel.textContent = yr === 0 ? 'Now' : yr + 'y';
            svg.appendChild(xLabel);
        }

        // Paths
        var projCoords = points.map(function (p) {
            return xFor(p.year).toFixed(1) + ',' + yFor(p.projected).toFixed(1);
        });
        var baseCoords = points.map(function (p) {
            return xFor(p.year).toFixed(1) + ',' + yFor(p.principal).toFixed(1);
        });

        var baselineY = yFor(Math.max(yMin, Math.min(yMax, 0))).toFixed(1);
        var areaD = 'M ' + xFor(0).toFixed(1) + ',' + baselineY +
            ' L ' + projCoords.join(' L ') +
            ' L ' + xFor(years).toFixed(1) + ',' + baselineY + ' Z';
        svg.appendChild(svgEl('path', { d: areaD, 'class': 'pl-chart-area' }));

        svg.appendChild(svgEl('path', {
            d: 'M ' + baseCoords.join(' L '),
            'class': 'pl-chart-baseline'
        }));

        svg.appendChild(svgEl('path', {
            d: 'M ' + projCoords.join(' L '),
            'class': 'pl-chart-line'
        }));

        var endX = xFor(years);
        var endY = yFor(end.projected);
        svg.appendChild(svgEl('circle', {
            cx: endX.toFixed(1),
            cy: endY.toFixed(1),
            r: 4.5,
            'class': 'pl-chart-dot'
        }));
    }

    function init() {
        var themeBtn = document.getElementById('plPublicThemeBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', function () {
                if (window.PlTheme && typeof window.PlTheme.toggle === 'function') {
                    window.PlTheme.toggle();
                }
            });
        }

        var toggles = Array.prototype.slice.call(document.querySelectorAll('.demo-account-toggle'));
        var monthlySlider = document.getElementById('demoMonthlySavings');
        var rateSlider = document.getElementById('demoReturnRate');
        var yearsSlider = document.getElementById('demoYears');
        var resetBtn = document.getElementById('demoResetBtn');
        var svg = document.getElementById('demoProjectionSvg');

        if (!monthlySlider || !rateSlider || !yearsSlider || !svg) return;

        var netWorthEl = document.getElementById('demoNetWorth');
        var assetsTotalEl = document.getElementById('demoAssetsTotal');
        var debtTotalEl = document.getElementById('demoDebtTotal');
        var assetsBar = document.getElementById('demoAssetsBar');
        var debtBar = document.getElementById('demoDebtBar');

        var monthlyValEl = document.getElementById('demoMonthlySavingsVal');
        var rateValEl = document.getElementById('demoReturnRateVal');
        var yearsValEl = document.getElementById('demoYearsVal');
        var horizonLabelEl = document.getElementById('demoHorizonLabel');
        var projectedEl = document.getElementById('demoProjectedValue');
        var contributedEl = document.getElementById('demoContributedTotal');
        var growthEl = document.getElementById('demoGrowthTotal');

        function update() {
            var assets = 0;
            var debt = 0;
            toggles.forEach(function (cb) {
                if (!cb.checked) return;
                var bal = parseFloat(cb.getAttribute('data-balance')) || 0;
                if (cb.getAttribute('data-liability') === 'true') {
                    debt += bal;
                } else {
                    assets += bal;
                }
            });

            var netWorth = assets - debt;
            if (netWorthEl) {
                netWorthEl.textContent = formatCurrency(netWorth);
                netWorthEl.classList.toggle('positive', netWorth >= 0);
                netWorthEl.classList.toggle('negative', netWorth < 0);
            }
            if (assetsTotalEl) assetsTotalEl.textContent = formatCurrency(assets);
            if (debtTotalEl) debtTotalEl.textContent = formatCurrency(debt);

            var gross = assets + debt;
            if (assetsBar && debtBar) {
                var assetPct = gross > 0 ? (assets / gross) * 100 : 0;
                var debtPct = gross > 0 ? (debt / gross) * 100 : 0;
                assetsBar.setAttribute('width', assetPct.toFixed(2));
                debtBar.setAttribute('x', assetPct.toFixed(2));
                debtBar.setAttribute('width', debtPct.toFixed(2));
            }

            var monthly = parseFloat(monthlySlider.value) || 0;
            var rate = parseFloat(rateSlider.value) || 0;
            var years = parseInt(yearsSlider.value, 10) || DEFAULT_YEARS;

            if (monthlyValEl) monthlyValEl.textContent = formatCurrency(monthly) + '/mo';
            if (rateValEl) rateValEl.textContent = rate.toFixed(1) + '%';
            if (yearsValEl) yearsValEl.textContent = years + ' yrs';
            if (horizonLabelEl) horizonLabelEl.textContent = String(years);

            var points = computeProjection(netWorth, monthly, rate, years);
            var end = points[points.length - 1];
            var growth = end.projected - end.principal;

            if (projectedEl) projectedEl.textContent = formatCurrency(end.projected);
            if (contributedEl) contributedEl.textContent = formatCurrency(end.principal);
            if (growthEl) {
                growthEl.textContent = (growth >= 0 ? '+' : '') + formatCurrency(growth);
                growthEl.classList.toggle('text-positive', growth >= 0);
                growthEl.classList.toggle('text-negative', growth < 0);
            }

            renderChart(svg, points, years);
        }

        toggles.forEach(function (cb) {
            cb.addEventListener('change', update);
        });
        monthlySlider.addEventListener('input', update);
        rateSlider.addEventListener('input', update);
        yearsSlider.addEventListener('input', update);

        if (resetBtn) {
            resetBtn.addEventListener('click', function () {
                toggles.forEach(function (cb) { cb.checked = true; });
                monthlySlider.value = String(DEFAULT_SAVINGS);
                rateSlider.value = String(DEFAULT_RATE);
                yearsSlider.value = String(DEFAULT_YEARS);
                update();
            });
        }

        update();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
