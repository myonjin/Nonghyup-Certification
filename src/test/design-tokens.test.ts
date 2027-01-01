import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderErrorPage } from "@/lib/error-page";

/*
 * 디자인 토큰(src/styles.css)과, 화면이 토큰만 쓰는지를 검사한다. 규칙은 docs/design-rules.md에 있다.
 * 색을 바꿨을 때 글자가 흐려 안 보이거나 다크 모드에서만 깨지는 일을 화면을 열어 보지 않고도 잡으려는 것이다.
 */
const SRC = path.resolve(__dirname, "..");
const read = (file: string) => readFileSync(path.join(SRC, file), "utf8");
const css = read("styles.css");

type Vars = Record<string, string>;

/** 시작 문자열 뒤에 처음 나오는 `:root { … }`의 변수들 */
function rootVars(from: string): Vars {
  const at = css.indexOf(from);
  if (at < 0) throw new Error(`styles.css에 ${from} 가 없어요`);
  const open = css.indexOf("{", css.indexOf(":root", at));
  const body = css.slice(open + 1, css.indexOf("}", open)).replace(/\/\*[\s\S]*?\*\//g, "");
  const entries = [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)];
  return Object.fromEntries(entries.map((m) => [m[1]!, m[2]!.trim()]));
}
const light = rootVars("\n:root {");
const darkOnly = rootVars("@media (prefers-color-scheme: dark) {");
const dark = { ...light, ...darkOnly };
const lightMore = { ...light, ...rootVars("@media (prefers-contrast: more) {") };
const darkMore = {
  ...dark,
  ...rootVars("@media (prefers-contrast: more) and (prefers-color-scheme: dark) {"),
};

/** oklch(…), rgb(…), #rrggbb를 화면에 실제로 나오는 0~255 값으로 바꾼다 */
function toRgb(color: string): [number, number, number] {
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    const n = parseInt(color.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const numbers = (color.match(/[\d.]+/g) ?? []).map(Number);
  const [a = 0, b = 0, c = 0] = numbers;
  if (color.startsWith("rgb(")) return [a, b, c];
  if (!color.startsWith("oklch(")) throw new Error(`읽을 수 없는 색이에요: ${color}`);
  const x = b * Math.cos((c * Math.PI) / 180);
  const y = b * Math.sin((c * Math.PI) / 180);
  const l = (a + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (a - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (a - 0.0894841775 * x - 1.291485548 * y) ** 3;
  const channel = (linear: number) => {
    const v = Math.min(1, Math.max(0, linear));
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  };
  return [
    channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}
/** 같은 색인지. OKLCH는 소수 셋째 자리까지만 적어서 1~2만큼 어긋날 수 있다 */
const sameColor = (a: string, b: string) => {
  const other = toRgb(b);
  return toRgb(a).every((v, i) => Math.abs(v - other[i]!) <= 2);
};

/** WCAG 대비 (1~21) */
function contrast(a: string, b: string): number {
  const luminance = (color: string) => {
    const [r, g, bl] = toRgb(color).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const on = (text: string, surfaces: string[]) =>
  surfaces.map((surface): [string, string] => [text, surface]);
/** [글자, 바탕]. 화면에서 실제로 겹쳐 쓰는 짝 */
const PAIRS: [string, string][] = [
  ...on("foreground", [
    "background",
    "card",
    "muted",
    "track",
    "raised",
    "secondary",
    "accent",
    "brand-gold-soft",
  ]),
  ...on("muted-foreground", ["background", "card", "muted", "track", "secondary", "accent"]),
  ...on("primary", ["background", "card", "muted", "secondary"]),
  ...on("secondary-foreground", ["secondary", "card"]),
  ...on("accent-foreground", ["accent", "card"]),
  ...on("brand-green-ink", ["background", "card", "muted", "accent"]),
  ...on("destructive", ["background", "card", "muted", "destructive-weak"]),
  ...on("brand-gold-ink", ["brand-gold-soft", "card"]),
  ...on("on-gold", ["brand-gold"]),
  ...on("on-kakao", ["kakao"]),
  ...on("hero-foreground", ["hero", "hero-fill", "trail-sky"]),
  ...on("hero-sub", ["hero", "hero-fill", "trail-sky", "trail-far"]),
  ...on("on-fill", ["primary-fill", "destructive-fill"]),
  // 달력: 일정이 있는 날의 바탕 위에 놓이는 일요일·토요일·평일 숫자
  ...["muted-foreground", "secondary-foreground", "foreground"].flatMap((day) =>
    on(day, ["accent", "brand-gold-soft", "secondary"]),
  ),
];

describe("글자와 바탕의 대비", () => {
  const modes = {
    라이트: light,
    다크: dark,
    "라이트 + 대비 증가": lightMore,
    "다크 + 대비 증가": darkMore,
  };
  it.each(Object.entries(modes))("%s: 4.5:1 이상", (_name, vars) => {
    const low = PAIRS.map(([text, surface]) => ({
      pair: `${text} / ${surface}`,
      ratio: contrast(vars[text]!, vars[surface]!),
    })).filter(({ ratio }) => ratio < 4.5);
    expect(low).toEqual([]);
  });

  it("대비 증가를 켜면 보조 글자와 선이 더 진해진다", () => {
    for (const [base, more] of [
      [light, lightMore],
      [dark, darkMore],
    ] as const) {
      for (const name of ["muted-foreground", "faint", "border", "input"]) {
        expect(contrast(more[name]!, more["card"]!), name).toBeGreaterThan(
          contrast(base[name]!, base["card"]!),
        );
      }
    }
  });
});

describe("토큰 정의", () => {
  it("브랜드 색을 뺀 모든 색은 다크 모드 값이 따로 있다", () => {
    const missing = Object.keys(light).filter(
      (name) => /^(oklch|rgb)\(/.test(light[name]!) && !darkOnly[name],
    );
    expect(missing).toEqual(["brand-green", "brand-blue", "brand-gold"]);
  });

  it("글자는 11px보다 작아지지 않고, 아이폰 글자 크기 설정을 따라 커진다", () => {
    const sizes = [
      ...css.matchAll(/--text-([\w]+): (clamp\((\d+)px, calc\([^)]+\)\), \d+px\)|[^;]+);/g),
    ];
    const scaled = sizes.filter((m) => m[1] !== "tab");
    expect(scaled.length).toBeGreaterThan(8);
    expect(scaled.filter((m) => !(Number(m[3]) >= 11)).map((m) => m[1])).toEqual([]);
  });

  it("CSS를 못 쓰는 곳(브라우저 위쪽 띠, 홈 화면 앱, 서버 오류 화면)의 색도 토큰과 같다", () => {
    const manifest = JSON.parse(read("../public/manifest.webmanifest")) as Vars;
    expect(sameColor(manifest["background_color"]!, light["background"]!)).toBe(true);
    expect(sameColor(manifest["theme_color"]!, light["background"]!)).toBe(true);
    const root = read("routes/__root.tsx");
    const errorPage = [...renderErrorPage().matchAll(/:root \{([^}]+)\}/g)].map((m) => m[1]!);
    expect(errorPage).toHaveLength(2);
    [light, dark].forEach((vars, i) => {
      const scheme = i === 0 ? "light" : "dark";
      const band = new RegExp(`scheme: ${scheme}\\)" content="(#[0-9a-f]{6})"`).exec(root)?.[1];
      expect(sameColor(band ?? "", vars["background"]!), `${scheme} 위쪽 띠`).toBe(true);
      const colors = [...errorPage[i]!.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)];
      expect(colors).toHaveLength(5);
      for (const [, name, hex] of colors)
        expect(sameColor(hex!, vars[name!]!), `${scheme} --${name}`).toBe(true);
    });
  });

  it("OKLCH 옆에 적어 둔 hex가 실제 색과 같다", () => {
    const notes = [...css.matchAll(/--([\w-]+): (oklch\([^)]+\)); \/\* (#[0-9A-F]{6}) \*\//g)];
    expect(notes.length).toBeGreaterThan(50);
    expect(notes.filter((m) => !sameColor(m[2]!, m[3]!)).map((m) => m[0])).toEqual([]);
  });
});

describe("화면은 토큰만 쓴다", () => {
  // CSS 변수를 못 쓰는 두 곳은 색을 직접 적는다 (바로 위에서 토큰과 같은지 검사한다).
  // components/ui는 받은 그대로 두는 부품이라 화면에 쓰는 button, sonner만 본다.
  const ALLOWED = ["routes/__root.tsx", "lib/error-page.ts"];
  const files = (readdirSync(SRC, { recursive: true }) as string[])
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => /\.tsx?$/.test(file) && !file.startsWith("test/") && !ALLOWED.includes(file))
    .filter((file) => !/^components\/ui\/(?!button\.|sonner\.)/.test(file));
  // 주석은 빼고 본다 (줄 번호가 밀리지 않게 줄바꿈은 남긴다)
  const code = (file: string) =>
    read(file)
      .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
      .replace(/(^|\s)\/\/.*$/gm, "");
  const find = (pattern: RegExp) =>
    files.flatMap((file) =>
      code(file)
        .split("\n")
        .flatMap((line, i) => (pattern.test(line) ? [`${file}:${i + 1}`] : [])),
    );

  it("색을 #hex로 직접 적지 않는다", () => {
    expect(find(/["'`[(:\s]#[0-9a-fA-F]{3,8}\b/)).toEqual([]);
  });
  it("Tailwind의 기본 색(bg-white, text-gray-500 …)을 쓰지 않는다", () => {
    expect(
      find(
        /\b(?:bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/,
      ),
    ).toEqual([]);
  });
  it("글자 크기를 px나 rem으로 직접 적지 않는다", () => {
    expect(find(/\btext-\[[\d.]+(?:px|rem)\]|fontSize:\s*["'`]?\d/)).toEqual([]);
  });
});
