export type QuizTextBlock =
  | { kind: "prose" | "code"; text: string }
  | { kind: "list"; items: { marker: string; text: string }[] };

const listItem = /^([ㄱ-ㅎ][.)]|[•◦▪①-⑳]|(?:\d{1,2}[.)]|[-*])(?=\s))\s*(\S.*)$/u;
const koreanItem = /^[ㄱ-ㅎ][.)]/u;
// Recognize standalone examples from the older Linux question bank.
const commandLine =
  /^(?:[$#]\s*[\w(]|\S+@\S+:\S*[$#]\s|[d-][rwxStTs-]{9}\s|[\w.-]+(?::[^:\s]*){6}|[\w-]+\s+-\w)/u;

function formatParagraph(paragraph: string): QuizTextBlock[] {
  const blocks: QuizTextBlock[] = [];
  for (const rawLine of paragraph.split("\n")) {
    const previous = blocks.at(-1);
    const line = rawLine.trim();
    if (previous?.kind === "code") {
      previous.text += `\n${rawLine}`;
    } else if (commandLine.test(line) && !/[가-힣]/u.test(line)) {
      blocks.push({ kind: "code", text: rawLine });
    } else {
      // Some PDFs place several ㄱ/ㄴ statements on one physical line.
      const lines = koreanItem.test(line) ? line.split(/[ \t]+(?=[ㄱ-ㅎ][.)])/u) : [line];
      for (const itemLine of lines) {
        const item = listItem.exec(itemLine);
        const current = blocks.at(-1);
        if (item) {
          const entry = { marker: item[1]!, text: item[2]! };
          if (current?.kind === "list") current.items.push(entry);
          else blocks.push({ kind: "list", items: [entry] });
        } else if (current?.kind === "list") {
          current.items.at(-1)!.text += ` ${itemLine}`;
        } else if (current?.kind === "prose" && !/[?？]$/u.test(current.text)) {
          current.text += ` ${itemLine}`;
        } else if (itemLine) {
          blocks.push({ kind: "prose", text: itemLine });
        }
      }
    }
  }
  return blocks;
}

/** Reflow the display without changing source text used by grading and saved progress. */
export function formatQuizText(text: string): QuizTextBlock[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/^```[\w-]*[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm)
    .flatMap((chunk, index) =>
      index % 2 === 1
        ? [{ kind: "code" as const, text: chunk }]
        : chunk
            .trim()
            .split(/\n(?:[ \t]*\n)+/)
            .flatMap(formatParagraph),
    );
}
