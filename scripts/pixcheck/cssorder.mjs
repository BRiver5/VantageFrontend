/**
 * Перенос правил между CSS-файлами без изменения вида. Сравнивает каскад с веткой или коммитом:
 * 1) какие правила пропали и появились (при чистом переносе — ни одного);
 * 2) какие пары правил поменялись местами, хотя порядок между ними мог решать: один слой, равная
 *    специфичность, общее свойство с разными значениями и элемент, на который могут попасть оба.
 * Пара «вместе» — классы обоих правил встречаются рядом в коде, её надо разобрать. Остальные пары
 * показываются числом, а с ALL=1 — списком.
 *
 * Запуск: node scripts/pixcheck/cssorder.mjs [ветка или коммит, по умолчанию HEAD]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

const REF = process.argv[2] ?? "HEAD";
const git = (f) =>
  execFileSync("git", ["show", `${REF}:${f}`], {
    encoding: "utf8",
    maxBuffer: 1e9,
  });
const disk = (f) => fs.readFileSync(f, "utf8");

/** Запятые верхнего уровня: `:is(a, b)` не режется */
const split = (s) =>
  postcss.list.comma(s).map((x) => x.replace(/\s+/g, " ").trim());

/** [id, класс, тег]; у :is/:not/:has берётся самый сильный аргумент, у :where — ноль */
function specificity(sel) {
  const sum = [0, 0, 0];
  const add = (v) => v.forEach((n, i) => (sum[i] += n));
  let s = sel;
  for (let m; (m = /:(is|not|has|where)\(((?:[^()]|\([^()]*\))*)\)/.exec(s));) {
    if (m[1] !== "where")
      add(
        split(m[2])
          .map(specificity)
          .sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0],
      );
    s = s.slice(0, m.index) + s.slice(m.index + m[0].length);
  }
  const take = (re, i) => (s = s.replace(re, () => (sum[i]++, " ")));
  take(/\[[^\]]*\]/g, 1);
  take(/::[\w-]+(\([^)]*\))?/g, 2);
  take(/#[\w-]+/g, 0);
  take(/\.[\w-]+/g, 1);
  take(/:[\w-]+(\([^)]*\))?/g, 1);
  take(/(?<![\w-])[a-z][\w-]*/gi, 2);
  return sum;
}

/** Последняя часть селектора: сам элемент */
function subject(sel) {
  const last = sel
    .replace(/\([^()]*(\([^()]*\)[^()]*)*\)/g, "")
    .split(/[\s>+~]+/)
    .pop();
  return {
    classes: [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]),
    tag: /^[a-z][\w-]*/i.exec(last)?.[0] ?? "",
    pseudo: /::[\w-]+/.exec(last)?.[0] ?? "",
  };
}

function cascade(read) {
  const out = new Map();
  const seen = new Map();
  const index = read("src/index.css").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, file, layer = ""] of index.matchAll(
    /@import\s+'([^']+)'(?:\s+layer\((\w+)\))?/g,
  )) {
    postcss.parse(read(path.posix.join("src", file))).walkRules((rule) => {
      const at = [];
      for (let p = rule.parent; p.type === "atrule"; p = p.parent)
        at.unshift(`@${p.name} ${p.params}`);
      if (at.some((a) => a.includes("keyframes"))) return;
      const decls = rule.nodes.filter((n) => n.type === "decl");
      const body = decls
        .map(
          (d) =>
            `${d.prop}: ${d.value.replace(/\s+/g, " ")}${d.important ? " !important" : ""}`,
        )
        .join("; ");
      for (const sel of split(rule.selector)) {
        const base = [layer, at.join(" "), `${sel} { ${body} }`]
          .filter(Boolean)
          .join(" | ");
        const n = (seen.get(base) ?? 0) + 1;
        seen.set(base, n);
        out.set(n > 1 ? `${base} (${n})` : base, {
          layer,
          sel,
          decls,
          at: at.join(" "),
          where: `${file.replace("./styles/", "")}:${rule.source.start.line}`,
        });
      }
    });
  }
  return out;
}

const old = cascade(git);
const now = cascade(disk);
const gone = [...old.keys()].filter((k) => !now.has(k));
const come = [...now.keys()].filter((k) => !old.has(k));
for (const k of gone) console.log(`− ${old.get(k).where}  ${k.slice(0, 220)}`);
for (const k of come) console.log(`+ ${now.get(k).where}  ${k.slice(0, 220)}`);

// Перенесённые правила: всё, что не входит в самую длинную общую последовательность
const place = new Map([...old.keys()].map((k, i) => [k, i]));
const common = [...now.keys()].filter((k) => place.has(k));
const tails = [];
const prev = new Map();
for (const k of common) {
  const at = place.get(k);
  let lo = 0;
  let hi = tails.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (place.get(tails[mid]) < at) lo = mid + 1;
    else hi = mid;
  }
  prev.set(k, tails[lo - 1]);
  tails[lo] = k;
}
const still = new Set();
for (let k = tails.at(-1); k; k = prev.get(k)) still.add(k);
const moved = common.filter((k) => !still.has(k));

const walk = (d) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`],
    );
const strings = walk("src")
  .filter((f) => /\.tsx?$/.test(f))
  .flatMap((f) =>
    [
      ...disk(f).matchAll(
        /className=\{?(`[^`]*`|"[^"]*"|'[^']*')|'([^'\n]*)'|"([^"\n]*)"/g,
      ),
    ].map((m) => new Set(m[0].match(/[\w-]+/g))),
  );
const together = (a, b) =>
  a.some((x) => b.includes(x)) ||
  strings.some((s) => a.some((x) => s.has(x)) && b.some((x) => s.has(x)));
const clash = (a, b) =>
  a.decls.some((x) =>
    b.decls.some(
      (y) =>
        (x.prop === y.prop
          ? x.value !== y.value
          : x.prop.startsWith(`${y.prop}-`) ||
            y.prop.startsWith(`${x.prop}-`)) && !!x.important === !!y.important,
    ),
  );

const order = new Map(common.map((k, i) => [k, i]));
const info = new Map(
  common.map((k) => [
    k,
    {
      ...now.get(k),
      spec: specificity(now.get(k).sel).join(),
      subj: subject(now.get(k).sel),
    },
  ]),
);
const isMoved = new Set(moved);
let far = 0;
let close = 0;
for (const m of moved) {
  const a = info.get(m);
  for (const k of common) {
    if (k === m || (isMoved.has(k) && order.get(k) < order.get(m))) continue;
    if (place.get(m) < place.get(k) === order.get(m) < order.get(k)) continue;
    const b = info.get(k);
    if (
      a.layer !== b.layer ||
      a.spec !== b.spec ||
      a.subj.pseudo !== b.subj.pseudo
    )
      continue;
    if (a.subj.tag && b.subj.tag && a.subj.tag !== b.subj.tag) continue;
    if (!clash(a, b)) continue;
    // у кого нет своего класса (`.x svg`), тот может оказаться кем угодно
    const near =
      !a.subj.classes.length ||
      !b.subj.classes.length ||
      together(a.subj.classes, b.subj.classes);
    if (near) close++;
    else far++;
    if (near || process.env.ALL)
      console.log(
        `${near ? "вместе" : "врозь "}  ${a.where} ${a.sel}  ↔  ${b.where} ${b.sel}`,
      );
  }
}
console.log(
  `правил ${now.size}, пропало ${gone.length}, появилось ${come.length}, перенесено ${moved.length}; пар: вместе ${close}, врозь ${far}`,
);
