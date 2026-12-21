// Landing page demo: a net worth total and a compound-growth chart, worked out in the browser
// from the sample inputs in Landing.cshtml. Nothing here touches the network.
(function () {
    'use strict';

    var themeButton = document.getElementById('plPublicThemeBtn');
    if (themeButton) {
        themeButton.addEventListener('click', function () { window.PlTheme.toggle(); });
    }

    var chart = document.getElementById('demoChart');
    if (!chart) return;

    var $ = function (id) { return document.getElementById(id); };
    var accounts = Array.from(document.querySelectorAll('.pl-demo-account input'));
    var monthly = $('demoMonthly');
    var rate = $('demoReturn');
    var years = $('demoYears');
    var points = [];
    var statusTimer;

    var dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    var shortDollars = new Intl.NumberFormat('en-US', {
        style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0
    });

    // Balances grow monthly. A negative one does not: a debt should not earn the market's return.
    function project(start, saving, yearlyPercent, count) {
        var growth = yearlyPercent / 100 / 12;
        var balance = start;
        var result = [{ balance: start, saved: start }];
        for (var month = 1; month <= count * 12; month++) {
            balance += Math.max(balance, 0) * growth + saving;
            if (month % 12 === 0) result.push({ balance: balance, saved: start + saving * month });
        }
        return result;
    }

    // The smallest 1, 2 or 5 times a power of ten that covers the range in at most `steps` steps.
    function niceStep(range, steps) {
        var rough = range / steps;
        var power = Math.pow(10, Math.floor(Math.log10(rough)));
        return [1, 2, 5, 10].map(function (n) { return n * power; }).find(function (n) { return n >= rough; });
    }

    function add(tag, attributes, text) {
        var element = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.keys(attributes).forEach(function (name) { element.setAttribute(name, attributes[name]); });
        if (text) element.textContent = text;
        chart.appendChild(element);
    }

    // Drawn at the element's real size, so the labels stay readable on a phone.
    function draw() {
        var width = chart.clientWidth;
        var height = chart.clientHeight;
        if (!width || !points.length) return;

        var left = 52, right = 8, top = 10, bottom = 26;
        var last = points.length - 1;
        var values = points.flatMap(function (p) { return [p.balance, p.saved]; });
        var low = Math.min(0, Math.min.apply(null, values));
        var high = Math.max(1000, Math.max.apply(null, values));
        var step = niceStep(high - low, 4);
        low = Math.floor(low / step) * step;
        high = Math.ceil(high / step) * step;

        var x = function (year) { return left + (width - left - right) * year / last; };
        var y = function (value) { return top + (height - top - bottom) * (high - value) / (high - low); };
        var line = function (key) {
            return points.map(function (p, year) { return x(year).toFixed(1) + ',' + y(p[key]).toFixed(1); }).join('L');
        };

        chart.replaceChildren();
        chart.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

        for (var i = 0; i <= Math.round((high - low) / step); i++) {
            var value = low + i * step;
            add('path', { 'class': value === 0 ? 'zero' : 'grid', d: 'M' + left + ' ' + y(value) + 'H' + (width - right) });
            add('text', { x: left - 8, y: y(value) + 4, 'text-anchor': 'end' }, shortDollars.format(value));
        }

        var every = Math.max(1, niceStep(last, 5));
        for (var year = 0; year <= last; year += every) {
            add('text', { x: x(year), y: height - 6, 'text-anchor': year === 0 ? 'start' : year === last ? 'end' : 'middle' },
                year === 0 ? 'Now' : year + ' yr');
        }

        add('path', {
            'class': 'growth',
            d: 'M' + line('balance') + 'L' + points.map(function (p, n) {
                return x(n).toFixed(1) + ',' + y(p.saved).toFixed(1);
            }).reverse().join('L') + 'Z'
        });
        add('path', { 'class': 'saved', d: 'M' + line('saved') });
        add('path', { 'class': 'balance', d: 'M' + line('balance') });
        add('circle', { cx: x(last), cy: y(points[last].balance), r: 4 });
    }

    function update() {
        var today = accounts.reduce(function (sum, input) {
            return sum + (input.checked ? Number(input.dataset.balance) : 0);
        }, 0);
        points = project(today, Number(monthly.value), Number(rate.value), Number(years.value));

        var end = points[points.length - 1];
        $('demoNetWorth').textContent = dollars.format(today);
        $('demoHorizon').textContent = years.value;
        $('demoProjected').textContent = dollars.format(end.balance);
        $('demoSaved').textContent = dollars.format(end.saved);
        $('demoGrowth').textContent = dollars.format(end.balance - end.saved);

        $('demoMonthlyOut').textContent = dollars.format(monthly.value);
        $('demoReturnOut').textContent = rate.value + '%';
        $('demoYearsOut').textContent = years.value;
        monthly.setAttribute('aria-valuetext', dollars.format(monthly.value) + ' a month');
        rate.setAttribute('aria-valuetext', rate.value + ' percent a year');
        years.setAttribute('aria-valuetext', years.value + ' years');

        var summary = dollars.format(today) + ' today becomes ' + dollars.format(end.balance) + ' in ' + years.value + ' years.';
        chart.setAttribute('aria-label', 'Line chart. ' + summary);
        draw();
        return summary;
    }

    // One announcement once the visitor pauses, rather than one per slider step.
    function changed() {
        var summary = update();
        clearTimeout(statusTimer);
        statusTimer = setTimeout(function () { $('demoStatus').textContent = summary; }, 700);
    }

    accounts.concat(monthly, rate, years).forEach(function (input) { input.addEventListener('input', changed); });
    new ResizeObserver(draw).observe(chart);
    update();
})();
