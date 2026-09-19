/**
 * Generates the documentation charts in docs/img from dist/data.json.
 *
 * The charts are checked in so GitHub renders them without a build step, and they
 * are derived from the dataset so they cannot drift away from it. Run this after
 * any change to dist/data.json or tools/update-data.mjs.
 *
 *   node tools/generate-doc-charts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs', 'img');
const data = JSON.parse(fs.readFileSync(path.join(root, 'dist/data.json'), 'utf8'));
const updateSource = fs.readFileSync(path.join(root, 'tools/update-data.mjs'), 'utf8');

const C = {
  canvas: '#101c1d',
  surface: '#162628',
  surface2: '#1c3032',
  line: 'rgba(234,242,239,.14)',
  ink: '#eaf2ef',
  muted: '#9caaa7',
  lime: '#d8fa63',
  blue: '#82d8e8',
  coral: '#ff8c6b'
};

const ANIMATION = `
  text { font-family: "Avenir Next", "Segoe UI", Arial, sans-serif; }
  .t { fill: ${C.ink}; font-size: 17px; font-weight: 600; }
  .s { fill: ${C.muted}; font-size: 12px; }
  .lbl { fill: ${C.ink}; font-size: 12.5px; }
  .val { fill: ${C.muted}; font-size: 12px; }
  .mono { font-family: Consolas, "Liberation Mono", monospace; }
  .bar { transform-box: fill-box; transform-origin: left center; animation: grow .85s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  .seg { animation: fade .6s ease both; }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  .orbit { transform-box: view-box; animation: spin 14s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .flow { stroke-dasharray: 5 7; animation: march 1.4s linear infinite; }
  @keyframes march { to { stroke-dashoffset: -24; } }
  .halo { animation: pulse 2.6s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: .25; } 50% { opacity: .85; } }
  @media (prefers-reduced-motion: reduce) {
    .bar, .seg, .orbit, .flow, .halo { animation: none; }
  }`;

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const tally = (field) => {
  const counts = new Map();
  for (const entry of data) {
    for (const value of [].concat(entry[field] ?? [])) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

const svg = ({ width, height, title, desc, body }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="ttl dsc">
  <title id="ttl">${esc(title)}</title>
  <desc id="dsc">${esc(desc)}</desc>
  <style>${ANIMATION}</style>
  <rect width="${width}" height="${height}" rx="14" fill="${C.canvas}"/>
${body}
</svg>
`;

const heading = (x, y, title, sub) =>
  `<text x="${x}" y="${y}" class="t">${esc(title)}</text>` +
  (sub ? `<text x="${x}" y="${y + 19}" class="s">${esc(sub)}</text>` : '');

const bars = ({ x, y, width, title, sub, rows, color = C.lime, labelWidth = 148 }) => {
  const valueWidth = 42;
  const barWidth = width - labelWidth - valueWidth;
  const rowHeight = 29;
  const max = Math.max(...rows.map((row) => row.value));
  const top = y + (title ? 48 : 0);
  let out = title ? heading(x, y, title, sub) : '';
  rows.forEach((row, index) => {
    const rowY = top + index * rowHeight;
    const fill = Math.max(3, (row.value / max) * barWidth);
    out += `  <text x="${x}" y="${rowY + 14}" class="lbl">${esc(row.label)}</text>\n`;
    out += `  <rect x="${x + labelWidth}" y="${rowY + 2}" width="${barWidth}" height="14" rx="7" fill="${C.surface2}"/>\n`;
    out += `  <rect class="bar" style="animation-delay:${(0.05 * index + 0.12).toFixed(2)}s" x="${x + labelWidth}" y="${rowY + 2}" width="${fill.toFixed(1)}" height="14" rx="7" fill="${row.color ?? color}"/>\n`;
    out += `  <text x="${x + labelWidth + barWidth + 8}" y="${rowY + 14}" class="val">${row.value}</text>\n`;
  });
  return out;
};

const donut = ({ cx, cy, radius, thickness, slices, centerLabel, centerValue }) => {
  const ring = radius - thickness / 2;
  const circumference = 2 * Math.PI * ring;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  let offset = 0;
  let out = `  <circle cx="${cx}" cy="${cy}" r="${ring}" fill="none" stroke="${C.surface2}" stroke-width="${thickness}"/>\n`;
  slices.forEach((slice, index) => {
    const length = (slice.value / total) * circumference;
    out += `  <circle class="seg" style="animation-delay:${(0.08 * index + 0.15).toFixed(2)}s" cx="${cx}" cy="${cy}" r="${ring}" fill="none" stroke="${slice.color}" stroke-width="${thickness}" stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>\n`;
    offset += length;
  });
  out += `  <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="${C.ink}" font-size="30" font-weight="600">${esc(centerValue)}</text>\n`;
  out += `  <text x="${cx}" y="${cy + 18}" text-anchor="middle" class="s">${esc(centerLabel)}</text>\n`;
  out += `  <g class="orbit" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy - ring}" r="4" fill="${C.lime}"/></g>\n`;
  return out;
};

const legend = ({ x, y, slices, valueOffset = 132 }) => {
  let out = '';
  slices.forEach((slice, index) => {
    const rowY = y + index * 24;
    out += `  <rect x="${x}" y="${rowY}" width="10" height="10" rx="3" fill="${slice.color}"/>\n`;
    out += `  <text x="${x + 18}" y="${rowY + 9}" class="lbl">${esc(slice.label)}</text>\n`;
    out += `  <text x="${x + valueOffset}" y="${rowY + 9}" class="val">${slice.value}</text>\n`;
  });
  return out;
};

const chip = (x, y, label, fill = C.surface2, text = C.ink) => {
  const width = label.length * 7.4 + 22;
  return `  <rect x="${x}" y="${y}" width="${width.toFixed(1)}" height="30" rx="15" fill="${fill}" stroke="${C.line}"/>
  <text x="${x + width / 2}" y="${y + 20}" text-anchor="middle" fill="${text}" font-size="12.5">${esc(label)}</text>
`;
};

const arrow = (x1, y, x2, color = C.muted) =>
  `  <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${C.line}"/>
  <line class="flow" x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="1.6"/>
  <path d="M${x2 - 7} ${y - 4} L${x2} ${y} L${x2 - 7} ${y + 4}" fill="none" stroke="${color}" stroke-width="1.6"/>
`;

const box = (x, y, width, height, title, sub, accent = C.lime) =>
  `  <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="10" fill="${C.surface}" stroke="${C.line}"/>
  <rect x="${x}" y="${y}" width="4" height="${height}" rx="2" fill="${accent}"/>
  <text x="${x + 16}" y="${y + 26}" class="lbl">${esc(title)}</text>
  <text x="${x + 16}" y="${y + 44}" class="s mono">${esc(sub)}</text>
`;

const write = (name, contents) => {
  fs.writeFileSync(path.join(outDir, name), contents);
  console.log(`wrote docs/img/${name}`);
};

/* ------------------------------------------------------------------ data --- */

const kinds = tally('kind');
const platforms = tally('platforms');
const paradigms = tally('paradigms');
const typings = tally('typing');
const executions = tally('execution');
const runtimes = tally('runtimes');

const kindColors = [C.lime, C.blue, C.coral, C.ink, C.muted];
const kindSlices = kinds.map(([label, value], index) => ({
  label,
  value,
  color: kindColors[index % kindColors.length]
}));

const removals = (() => {
  const block = updateSource.split('const conservativePlatformChanges = {')[1]?.split('\n};')[0] ?? '';
  const changes = new Map();
  for (const match of block.matchAll(/'([^']+)':\s*\[([^\]]*)\]/g)) {
    const values = match[2].split(',').map((value) => value.trim().replace(/^'|'$/g, '')).filter(Boolean);
    if (values.length) changes.set(match[1], values);
  }
  const counts = new Map();
  for (const values of changes.values()) {
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return { languages: changes.size, counts: [...counts.entries()].sort((a, b) => b[1] - a[1]) };
})();

const caveatNotes = data.filter((entry) => entry.notes).length;
const removalNotes = data.filter((entry) => /removed/i.test(entry.notes ?? '')).length;

const jvm = data.filter((entry) => entry.runtimes.includes('JVM (Java)'));
const jvmNotOo = jvm.filter((entry) => !entry.paradigms.includes('Object-oriented'));
const taxonomyValues = new Set();
for (const entry of data) {
  for (const field of ['kind', 'paradigms', 'typing', 'execution', 'platforms', 'runtimes']) {
    for (const value of [].concat(entry[field] ?? [])) taxonomyValues.add(value);
  }
}

/* --------------------------------------------------------------- charts --- */

fs.mkdirSync(outDir, { recursive: true });

write(
  'atlas-composition.svg',
  svg({
    width: 820,
    height: 372,
    title: 'Language Atlas dataset composition',
    desc: `Kind breakdown of the ${data.length} entries and how many languages label each platform.`,
    body: [
      heading(34, 44, 'What is in the atlas', `${data.length} reviewed entries, one JSON file, no backend`),
      donut({
        cx: 146,
        cy: 214,
        radius: 96,
        thickness: 26,
        slices: kindSlices,
        centerValue: data.length,
        centerLabel: 'entries'
      }),
      legend({ x: 274, y: 138, slices: kindSlices }),
      bars({
        x: 470,
        y: 96,
        width: 316,
        title: 'Platform labels',
        sub: 'conservative: first-class targets only',
        rows: platforms.map(([label, value]) => ({
          label,
          value,
          color: label === 'Web Browser' || label === 'iOS' || label === 'Android' ? C.blue : C.lime
        })),
        color: C.lime
      })
    ].join('\n')
  })
);

write(
  'atlas-traits.svg',
  svg({
    width: 820,
    height: 330,
    title: 'Language Atlas trait distribution',
    desc: 'Paradigm, typing, and execution-mode counts across the dataset.',
    body: [
      heading(34, 44, 'How the entries are labelled', 'multi-select fields, so columns do not sum to 83'),
      bars({ x: 34, y: 84, width: 240, title: 'Paradigm', rows: paradigms.map(([label, value]) => ({ label, value })) }).trimEnd(),
      bars({ x: 294, y: 84, width: 240, title: 'Typing', rows: typings.map(([label, value]) => ({ label, value })), color: C.blue }).trimEnd(),
      bars({
        x: 554,
        y: 84,
        width: 232,
        title: 'Execution',
        sub: `${data.filter((entry) => entry.execution.length === 2).length} entries are both`,
        rows: executions.map(([label, value]) => ({ label, value })),
        color: C.coral
      }).trimEnd(),
      `  <text x="34" y="312" class="s">Typing splits "when types are checked" (static / dynamic / gradual) from "how strictly" (strong / weak).</text>`
    ].join('\n')
  })
);

write(
  'atlas-runtimes.svg',
  svg({
    width: 820,
    height: 412,
    title: 'Language Atlas runtime distribution',
    desc: 'Runtime ecosystem counts plus headline dataset facts.',
    body: [
      heading(34, 44, 'Where the code actually runs', `${runtimes.length} runtime categories, ${runtimes[0][1]} entries on the largest`),
      bars({
        x: 34,
        y: 84,
        width: 752,
        labelWidth: 200,
        rows: runtimes.map(([label, value], index) => ({
          label,
          value,
          color: index === 0 ? C.lime : index === 1 ? C.blue : C.coral
        }))
      }).trimEnd(),
      (() => {
        const facts = [
          [`${data.length}`, 'entries'],
          [`${data.length + 1}`, 'sitemap URLs'],
          [`${taxonomyValues.size}`, 'taxonomy values'],
          [`${new Set(data.map((entry) => entry.reviewed)).size}`, 'review date']
        ];
        let out = '';
        facts.forEach(([value, label], index) => {
          const x = 34 + index * 190;
          out += `  <rect x="${x}" y="300" width="178" height="66" rx="10" fill="${C.surface}" stroke="${C.line}"/>
  <text x="${x + 89}" y="336" text-anchor="middle" fill="${C.lime}" font-size="24" font-weight="600">${esc(value)}</text>
  <text x="${x + 89}" y="356" text-anchor="middle" class="s">${esc(label)}</text>
`;
        });
        return out.trimEnd();
      })(),
      `  <text x="34" y="396" class="s">WebAssembly keeps its own runtime category instead of borrowing a language-specific label.</text>`
    ].join('\n')
  })
);

write(
  'filter-logic.svg',
  svg({
    width: 820,
    height: 414,
    title: 'How Language Atlas filters combine',
    desc: 'Choices inside a section widen results, sections narrow each other, NOT excludes.',
    body: (() => {
      let out = heading(34, 44, 'Three rules, one result set', 'every step is reflected in the shareable URL');
      const stages = [
        {
          y: 88,
          label: '1 · widen',
          chips: ['Static', 'Dynamic'],
          group: 'Typing',
          op: 'OR inside a section',
          result: `${data.filter((entry) => entry.typing.some((value) => value === 'Static' || value === 'Dynamic')).length}`,
          resultNote: 'languages',
          accent: C.lime
        },
        {
          y: 190,
          label: '2 · narrow',
          chips: ['JVM (Java)'],
          group: 'Runtime',
          op: 'AND across sections',
          result: `${jvm.length}`,
          resultNote: 'JVM languages',
          accent: C.blue
        },
        {
          y: 292,
          label: '3 · exclude',
          chips: ['NOT Object-oriented'],
          group: 'Paradigm',
          op: 'minus the excluded set',
          result: `${jvmNotOo.length}`,
          resultNote: jvmNotOo.map((entry) => entry.name).join(', ') || 'none left',
          accent: C.coral
        }
      ];
      stages.forEach((stage) => {
        let cursor = 34;
        out += `  <text x="${cursor}" y="${stage.y + 22}" class="s">${esc(stage.label)}</text>\n`;
        cursor += 84;
        const groupWidth = 210;
        out += `  <rect x="${cursor}" y="${stage.y}" width="${groupWidth}" height="52" rx="10" fill="${C.surface}" stroke="${C.line}"/>\n`;
        out += `  <text x="${cursor + 12}" y="${stage.y + 18}" class="s">${esc(stage.group)}</text>\n`;
        let chipX = cursor + 12;
        stage.chips.forEach((label) => {
          out += chip(chipX, stage.y + 24, label, C.surface2);
          chipX += label.length * 7.4 + 28;
        });
        cursor += groupWidth + 18;
        out += arrow(cursor, stage.y + 26, cursor + 74);
        cursor += 92;
        out += `  <text x="${cursor}" y="${stage.y + 22}" class="lbl" fill="${stage.accent}">${esc(stage.op)}</text>\n`;
        cursor += 176;
        out += arrow(cursor, stage.y + 26, cursor + 40);
        cursor += 58;
        out += `  <rect x="${cursor}" y="${stage.y + 2}" width="86" height="48" rx="10" fill="${C.surface}" stroke="${stage.accent}"/>\n`;
        out += `  <text x="${cursor + 43}" y="${stage.y + 26}" text-anchor="middle" fill="${stage.accent}" font-size="22" font-weight="600">${esc(stage.result)}</text>\n`;
        out += `  <text x="${cursor + 43}" y="${stage.y + 42}" text-anchor="middle" class="s">${esc(stage.resultNote.slice(0, 26))}</text>\n`;
      });
      out += `  <text x="34" y="392" class="s">Clear resets one group. Clear all resets the view. Counts on every option update as you go.</text>`;
      return out;
    })()
  })
);

write(
  'pipeline.svg',
  svg({
    width: 820,
    height: 214,
    title: 'Language Atlas maintenance pipeline',
    desc: 'From editing data.json to the Cloudflare Pages deployment gate.',
    body: (() => {
      let out = heading(34, 40, 'One dataset, five commands, one deploy gate', 'generated output is committed, so no build service is needed');
      const steps = [
        ['data.json', 'edit', C.lime],
        ['update-data', 'sources', C.lime],
        ['validate-data', 'schema', C.blue],
        ['generate-pages', 'pages · sw.js', C.blue],
        ['node --test', 'regression', C.coral],
        ['Pages deploy', 'cloudflare', C.lime]
      ];
      const width = 106;
      const gap = 22;
      let x = 34;
      steps.forEach(([title, sub, accent], index) => {
        out += box(x, 76, width, 62, title, sub, accent);
        if (index < steps.length - 1) out += arrow(x + width + 2, 107, x + width + gap - 4);
        x += width + gap;
      });
      out += `  <rect x="34" y="158" width="752" height="34" rx="10" fill="${C.surface}" stroke="${C.line}"/>
  <circle class="halo" cx="56" cy="175" r="4" fill="${C.lime}"/>
  <text x="70" y="180" class="s">Pull requests run the gate but do not deploy; only master publishes to Pages.</text>
`;
      return out;
    })()
  })
);

write(
  'entry-anatomy.svg',
  svg({
    width: 820,
    height: 372,
    title: 'Anatomy of a dataset entry',
    desc: 'Required fields, optional notes, and the provenance every entry must carry.',
    body: (() => {
      const sample = data.find((entry) => entry.notes) ?? data[0];
      let out = heading(34, 40, 'One entry, ten fields', `required fields are checked by tools/validate-data.mjs`);
      out += `  <rect x="34" y="66" width="400" height="286" rx="10" fill="${C.surface}" stroke="${C.line}"/>\n`;
      out += `  <text x="52" y="90" class="s mono">${esc(sample.name)} · dist/data.json</text>\n`;
      const rows = [
        ['name', `"${sample.name}"`, C.lime, 'required'],
        ['kind', `"${sample.kind}"`, C.lime, 'required'],
        ['paradigms', `[${sample.paradigms.length} values]`, C.lime, 'required'],
        ['typing', `[${sample.typing.length} values]`, C.lime, 'required'],
        ['execution', `[${sample.execution.length} value]`, C.lime, 'required'],
        ['platforms', `[${sample.platforms.length} values]`, C.lime, 'required'],
        ['runtimes', `[${sample.runtimes.length} value]`, C.lime, 'required'],
        ['url', 'https…', C.blue, 'required'],
        ['reviewed', `"${sample.reviewed}"`, C.blue, 'required'],
        ['sources', '[https…]', C.blue, 'required'],
        ['notes', '"caveat"', C.coral, 'optional']
      ];
      rows.forEach(([field, value, color, state], index) => {
        const y = 112 + index * 21;
        out += `  <text x="52" y="${y}" class="s mono" fill="${color}">${esc(field)}</text>\n`;
        out += `  <text x="170" y="${y}" class="s mono">${esc(value)}</text>\n`;
        out += `  <text x="368" y="${y}" class="s" text-anchor="end" fill="${state === 'optional' ? C.muted : C.lime}">${esc(state)}</text>\n`;
      });
      const notes = [
        ['Cite first-party sources', 'Official docs, standards, vendors'],
        ['Keep labels conservative', 'Label the core implementation'],
        ['Update the review date', 'Bump it whenever a label moves'],
        ['Explain caveats in notes', 'Shown on the detail page']
      ];
      notes.forEach(([title, detail], index) => {
        const y = 82 + index * 66;
        out += `  <rect x="462" y="${y}" width="324" height="52" rx="10" fill="${C.surface}" stroke="${C.line}"/>\n`;
        out += `  <text x="480" y="${y + 22}" class="lbl">${esc(title)}</text>\n`;
        out += `  <text x="480" y="${y + 40}" class="s">${esc(detail)}</text>\n`;
      });
      return out;
    })()
  })
);

write(
  'review-impact.svg',
  svg({
    width: 820,
    height: 322,
    title: 'August 2026 review impact',
    desc: 'Platform labels removed because they depended on separate toolchains.',
    body: [
      heading(34, 44, 'What the 2026-08-23 review changed', `${removals.languages} languages lost a platform label, ${caveatNotes} entries now carry a caveat note`),
      bars({
        x: 34,
        y: 96,
        width: 420,
        title: 'Labels removed',
        sub: 'each one had to earn its way back in',
        rows: removals.counts.map(([label, value]) => ({ label, value })),
        color: C.coral
      }).trimEnd(),
      (() => {
        const facts = [
          [`${caveatNotes}`, 'caveat notes'],
          [`${removalNotes}`, 'platform removals'],
          [`${caveatNotes - removalNotes}`, 'other caveats'],
          [`${data.length}`, 'entries re-reviewed']
        ];
        let out = '';
        facts.forEach(([value, label], index) => {
          const x = 496 + (index % 2) * 148;
          const y = 120 + Math.floor(index / 2) * 92;
          out += `  <rect x="${x}" y="${y}" width="132" height="76" rx="10" fill="${C.surface}" stroke="${C.line}"/>
  <text x="${x + 66}" y="${y + 40}" text-anchor="middle" fill="${C.coral}" font-size="24" font-weight="600">${esc(value)}</text>
  <text x="${x + 66}" y="${y + 60}" text-anchor="middle" class="s">${esc(label)}</text>
`;
        });
        return out.trimEnd();
      })(),
      `  <text x="34" y="296" class="s">Every removal is preserved as a note on the language page, so the decision is visible instead of silent.</text>`
    ].join('\n')
  })
);

write(
  'report-flow.svg',
  svg({
    width: 820,
    height: 196,
    title: 'Security report path',
    desc: 'Private report, triage, fix, then an agreed public note.',
    body: (() => {
      let out = heading(34, 40, 'Report privately, disclose together', 'never open a public issue with exploitation detail');
      const steps = [
        ['Private report', 'GitHub or DM', C.coral],
        ['Triage', 'best effort', C.blue],
        ['Fix and test', 'regression suite', C.lime],
        ['Public note', 'after the fix', C.lime]
      ];
      const width = 170;
      const gap = 24;
      let x = 34;
      steps.forEach(([title, sub, accent], index) => {
        out += box(x, 76, width, 62, title, sub, accent);
        if (index < steps.length - 1) out += arrow(x + width + 2, 107, x + width + gap - 4);
        x += width + gap;
      });
      return out;
    })()
  })
);

console.log(`Generated ${fs.readdirSync(outDir).length} documentation charts from ${data.length} dataset entries.`);
