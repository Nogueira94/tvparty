/**
 * A pair of players for Powder Keg that knows nothing but what the phones show: the view of a module
 * and the page of the manual, read as text. Shared by the unit, protocol and browser tests.
 */
const COLORS = ['vermelha', 'azul', 'amarela', 'verde', 'branca'], PLURAL = ['vermelhas', 'azuis', 'amarelas', 'verdes', 'brancas'];

/** The whole page out of the two halves of a trio. */
export function join(a, b) {
  const page = { ...a };
  for (const key of ['rules', 'names', 'rows', 'columns']) if (a[key]) page[key] = [...a[key], ...b[key]];
  return page;
}

export function hoseToCut(hoses, rules) {
  const names = hoses.map((c) => COLORS[c]), count = (c) => names.filter((x) => x === c).length;
  for (const { text } of [...rules].sort((x, y) => x.n - y.n)) {
    const [, when, cut] = /^Se (.*), corte a (.*)\.$/.exec(text) ?? [];
    if (!when) throw new Error(`cannot read "${text}"`);
    let m, fits;
    if ((m = /^não houver mangueira (\S+)$/.exec(when))) fits = count(m[1]) === 0;
    else if ((m = /^houver só uma mangueira (\S+)$/.exec(when))) fits = count(m[1]) === 1;
    else if ((m = /^houver duas ou mais mangueiras (\S+)$/.exec(when))) fits = count(COLORS[PLURAL.indexOf(m[1])]) >= 2;
    else if ((m = /^a primeira for (\S+)$/.exec(when))) fits = names[0] === m[1];
    else if ((m = /^a última for (\S+)$/.exec(when))) fits = names.at(-1) === m[1];
    else if (when === 'nada disso servir') fits = true;
    else throw new Error(`cannot read "${text}"`);
    if (!fits) continue;
    const place = { primeira: 0, segunda: 1, terceira: 2, 'última': hoses.length - 1 }[cut];
    const at = place ?? names.lastIndexOf(cut.replace('última ', ''));
    if (at < 0) throw new Error(`nothing to cut: "${text}" with ${names}`);
    return at;
  }
  throw new Error('no rule fits');
}

/** What to touch next, or the number at which to let go of the valve. */
export function answer(view, page) {
  switch (view.kind) {
    case 'hoses': return hoseToCut(view.hoses, page.rules);
    case 'taps': {
      // By number: the halves of a manual come in any order
      const listed = [...page.names].sort((x, y) => x.n - y.n).map((x) => x.name).filter((x) => view.taps.includes(x));
      const order = (view.pressure < page.below) === page.lowGoesDown ? listed : listed.reverse();
      return view.taps.indexOf(order[view.open.length]);
    }
    case 'labels': {
      const columns = page.columns.filter((c) => view.labels.every((x) => c.includes(x)));
      if (columns.length !== 1) throw new Error(`${columns.length} columns have these labels`);
      return view.labels.indexOf(columns[0].filter((x) => view.labels.includes(x))[view.pressed.length]);
    }
    case 'lights': return page.rows.find((r) => r.from === view.flashes[view.typed]).to;
    case 'valve': return view.lamp === null ? null : page.rows.find((r) => r.lamp === view.lamp).at[view.liquid];
    default: throw new Error(view.kind);
  }
}
