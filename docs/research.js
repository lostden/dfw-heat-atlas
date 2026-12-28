'use strict';
(() => {
  const rows = window.ANNUAL;
  const chart = el('trend');
  const yearParam = Number(new URLSearchParams(location.search).get('year'));
  let selected = rows.findIndex(row => row.year === yearParam);
  if (selected < 0) selected = rows.length - 1;

  // Linked to the same annual observations as the 3D map. Use the
  // unquantized group means for this chart, not the displayed grid values.
  const series = [
    { key: 'urban_gap_C', color: '#b1b0ff' },
    { key: 'growth_gap_C', color: '#ff8654' }
  ];
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  chart.append(svg);
  const buttons = rows.map((row, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = () => select(index);
    button.onkeydown = e => {
      const next = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: rows.length - 1}[e.key];
      if (next === undefined) return;
      e.preventDefault();
      if (!buttons[next]) return;
      select(next);
      buttons[next].focus({ preventScroll: true });
    };
    chart.append(button);
    return button;
  });

  function plot() {
    const width = chart.clientWidth, height = chart.clientHeight;
    if (!width || !height) return;
    const top = 16, base = height - 40;
    const left = F ? 43 : 32, right = width > 520 ? 22 : 16;
    const step = (width - left - right) / (rows.length - 1);
    const x = i => left + i * step;
    const y = v => base - (base - top) * v / 5;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    const cx = x(selected);
    let content = '<rect x="' + (cx - step * .42) + '" width="' + step * .84 + '" y="4" height="' + (base + 1) + '" rx="5" fill="#ffffff08"/>';
    for (let j = 0; j <= 5; j++) {
      const tick = F ? Number((j * 1.8).toFixed(1)) : j;
      content += '<path d="M' + left + ' ' + y(j) + 'H' + x(rows.length-1) + '" stroke="#ffffff24"/>' +
        '<text x="' + (left - 9) + '" y="' + (y(j)+4) + '" fill="#b8b4c1" font-size="13" text-anchor="end">' + tick + '°</text>';
    }
    content += '<path d="M' + cx + ' ' + top + 'V' + base + '" stroke="#fff9" stroke-dasharray="3 5"/>';
    for (const {key, color} of series) {
      const line = rows.map((row, i) => x(i) + ',' + y(row[key])).join(' ');
      content += '<polyline stroke="' + color + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none" points="' + line + '"/>';
      rows.forEach((row, i) => {
        const point = ' cx="' + x(i) + '" cy="' + y(row[key]) + '" fill="' + color + '"';
        if (selected === i) content += '<circle' + point + ' r="12" opacity=".2"/>';
        content += '<circle' + point + ' r="' + (i === selected ? 6.5 : 4.3) + '" stroke="#0b0a12" stroke-width="1.75"/>';
      });
    }
    rows.forEach((row, i) => {
      const active = i === selected;
      const label = step > 45 ? row.year : '’' + String(row.year).slice(-2);
      content += '<text x="' + x(i) + '" y="' + (base+28) + '" fill="' + (active ? '#fff' : '#b9b6c6') + '" font-size="13" font-weight="' + (active ? '740' : '480') + '" text-anchor="middle">' + label + '</text>';
      const button = buttons[i];
      const start = i === 0 ? 0 : x(i) - step / 2;
      const end = i === rows.length - 1 ? width : x(i) + step / 2;
      button.style.left = start + 'px';
      button.style.width = (end - start) + 'px';
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', row.year + ' · Newly developed ' + format(row.growth_gap_C) + ' · Established urban ' + format(row.urban_gap_C));
    });
    svg.innerHTML = content;
  }

  function select(index) {
    if (!rows[index]) return;
    selected = index;
    const row = rows[index];
    el('prevYear').disabled = index === 0;
    el('nextYear').disabled = index === rows.length - 1;
    el('focusYear').textContent = row.year;
    const pair = (label, value) => '<div><span>' + label + '</span><b>' + value + '</b></div>';
    el('focusStats').innerHTML = '<span class="visuallyHidden">Summer ' + row.year + '</span>' +
      pair('Newly developed', format(row.growth_gap_C)) +
      pair('Established urban', format(row.urban_gap_C)) +
      pair('Rural surface', format(row.rural_C, false, true)) +
      pair('Usable dates', row.scenes);
    const link = el('showYear');
    const url = new URL(link.href);
    url.searchParams.set('year', row.year);
    link.href = url.href;
    link.firstChild.textContent = 'View ' + row.year + ' in 3D ';
    plot();
  }

  el('growthBars').replaceChildren(...rows.filter(r => r.built_km2 != null).map(row => {
    const link = document.createElement('a');
    const area = Math.round(row.built_km2).toLocaleString('en-US') + ' km²';
    link.href = 'index.html?layer=built&year=' + row.year;
    link.setAttribute('aria-label', 'Map built area in ' + row.year + ', ' + area);
    link.innerHTML = '<span>' + row.year + '</span><b style="width:' + (row.built_km2 / 6600 * 100) + '%"></b><span>' + area + '</span>';
    return link;
  }));
  el('prevYear').onclick = () => select(selected - 1);
  el('nextYear').onclick = () => select(selected + 1);
  el('inspect23').onclick = () => {
    select(rows.findIndex(r => r.year === 2023));
    chart.scrollIntoView({ block: 'center' });
  };
  addEventListener('unitchange', () => select(selected));
  addEventListener('resize', plot);
  document.fonts.ready.then(plot);
  select(selected);
})();


(() => {
  const list=el('localRows'), toggle=el('showPlaces');
  const highlights=['Denton','DFW Airport','Dallas','Fort Worth'];
  const places=[...window.PLACES].sort((a,b)=>{
    const order=s=>highlights.includes(s)?highlights.indexOf(s):4;
    return order(a.place)-order(b.place)||a.place.localeCompare(b.place)
  });
  function renderPlaces(){
    const showAll=toggle.getAttribute('aria-expanded')==='true';
    list.replaceChildren(...places.slice(0,showAll?places.length:4).map(p=>{
      const a=document.createElement('a');
      a.href='index.html?place='+encodeURIComponent(p.place)+'&layer=change';
      a.innerHTML='<b>'+p.place+' <i>↗</i></b><span>'+format(p.early_C)+'</span><span>'+format(p.late_C)+'</span><span class="'+(p.change_C>=0?'warmer':'cooler')+'">'+format(p.change_C)+'</span>';
      return a;
    }));
    toggle.textContent=showAll?'Show four places':'Show all '+places.length+' places';
  }
  toggle.onclick=()=>{toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));renderPlaces()};
  window.addEventListener('unitchange',renderPlaces);renderPlaces();
})();
