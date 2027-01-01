import { useState } from "react";
import { BookOpen, ChevronDown, ExternalLink, Search } from "lucide-react";
import { chapters } from "../../content/linux-master/first-guide";

export function LinuxFirstGuide() {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = (text: string) => text.toLowerCase().includes(term);
  const results = chapters.flatMap((chapter, index) => {
    const all = matches(chapter.title) || matches(chapter.intro);
    const sections = chapter.sections.flatMap(({ title, rows }) => {
      const found =
        all || matches(title)
          ? rows
          : rows.filter(([label, body]) => matches(label) || matches(body));
      return found.length ? [{ title, rows: found }] : [];
    });
    return sections.length || matches(chapter.tip) ? [{ ...chapter, index, sections }] : [];
  });
  return (
    <details className="group/guide rounded-2xl bg-card">
      <summary className="press-row flex min-h-14 list-none items-center gap-3 rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <BookOpen aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <span className="flex-1 font-extrabold">핵심 개념 읽기</span>
        <span className="text-sm text-muted-foreground">5개 단원</span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 text-faint group-open/guide:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      <div className="border-t px-4 pt-2 pb-1">
        <div className="flex flex-wrap items-center justify-between text-sm">
          <span className="text-muted-foreground">Rocky Linux 9 기준</span>
          <a
            className="press inline-flex min-h-11 items-center gap-1 font-bold text-primary"
            target="_blank"
            rel="noopener noreferrer"
            href="/quiz/linux-2/first-guide.pdf"
          >
            원본 PDF 열기 <ExternalLink className="size-4" aria-hidden="true" />
            <span className="sr-only">새 창</span>
          </a>
        </div>
        <label className="mb-2 flex min-h-12 items-center gap-2 rounded-xl bg-secondary px-3 focus-within:ring-2 focus-within:ring-primary">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            aria-label="핵심 개념 검색"
            placeholder="개념이나 명령어 검색"
            className="min-w-0 flex-1 bg-transparent text-base outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <p role="status" className="text-sm text-muted-foreground">
          {term &&
            (results.length
              ? `${results.length}개 단원에서 찾았어요`
              : "검색 결과가 없어요. 다른 단어로 찾아보세요.")}
        </p>
        {results.map(({ title, intro, sections, tip, index }) => (
          <details
            key={index + ":" + term}
            open={!!term}
            className="group/chapter border-t first-of-type:border-t-0"
          >
            <summary className="press-row flex min-h-14 list-none items-center gap-2 py-2 text-15 font-bold [&::-webkit-details-marker]:hidden">
              <span className="text-primary tabular-nums">0{index + 1}</span>
              <span className="min-w-0 flex-1">{title}</span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 shrink-0 text-faint group-open/chapter:rotate-180"
              />
            </summary>
            <div className="space-y-5 pb-5 text-15 leading-relaxed wrap-anywhere">
              {!term || matches(intro) ? <p className="text-muted-foreground">{intro}</p> : null}
              {sections.map((section) => (
                <section key={section.title}>
                  <h3 className="rounded-lg bg-secondary px-3 py-2 font-extrabold">
                    {section.title}
                  </h3>
                  <dl className="divide-y">
                    {section.rows.map(([label, body]) => (
                      <div key={label} className="space-y-1 py-3">
                        <dt className="font-bold">{label}</dt>
                        <dd>{body}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {tip && matches(tip) && (
                <p className="rounded-xl bg-accent p-3 text-accent-foreground">
                  <b>학습 포인트</b> {tip}
                </p>
              )}
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}
