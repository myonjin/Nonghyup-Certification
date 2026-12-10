// Reviewable, idempotent draft import. Run only with a trusted admin connection.
// Optional: --set=<uuid> imports just one subject; no other sets are touched.
import { readFileSync } from "node:fs";
import { z } from "zod";

const questionSchema = z.object({
  id: z.uuid(),
  question_no: z.number().int().positive(),
  prompt: z.string().trim().min(1),
  choices: z.array(z.string().trim().min(1)).length(5),
  answer_index: z.number().int().min(0).max(4),
  explanation: z.string().trim().min(50),
  question_kind: z.literal("multiple_choice"),
  source_id: z.string().min(1),
  source_page: z.number().int().positive(),
  original_no: z.number().int().min(1).max(100),
});
const setSchema = z.object({
  id: z.uuid(),
  cert_id: z.literal("credit-manager"),
  area: z.literal("certification"),
  title: z.string().min(1).max(120),
  exam_year: z.number().int(),
  source_label: z.string().min(1),
  questions: z.array(questionSchema).min(1).max(100),
});
const sets = z.array(setSchema).min(1).parse(
  JSON.parse(readFileSync(new URL("../content/credit-manager/questions.json", import.meta.url))),
);
const allIds = new Set();
for (const set of sets) {
  const numbers = new Set();
  for (const item of [set, ...set.questions]) {
    if (allIds.has(item.id)) throw Error("Duplicate ID: " + item.id);
    allIds.add(item.id);
  }
  for (const q of set.questions) {
    if (numbers.has(q.question_no)) throw Error("Duplicate question number in " + set.id);
    numbers.add(q.question_no);
  }
}
const argument = process.argv[2];
if (process.argv.length > 3 || (argument && !argument.startsWith("--set="))) {
  throw Error("Usage: node scripts/credit-study-sql.mjs [--set=<uuid>]");
}
const selectedId = argument?.slice(6);
const selected = selectedId ? sets.filter((set) => set.id === selectedId) : sets;
if (!selected.length) throw Error("Unknown set ID: " + selectedId);
const literal = (value) => "'" + String(value).replaceAll("'", "''") + "'";
const statements = ["begin;"];
for (const set of selected) {
  statements.push(
    `insert into public.quiz_sets(id,cert_id,area,title,exam_year,source_label,status) values (${literal(set.id)},${literal(set.cert_id)},${literal(set.area)},${literal(set.title)},${set.exam_year},${literal(set.source_label)},'draft') on conflict(id) do update set title=excluded.title,exam_year=excluded.exam_year,source_label=excluded.source_label,status='draft';`,
  );
  for (const q of set.questions) {
    statements.push(
      `insert into public.quiz_questions(id,set_id,question_no,prompt,choices,answer_index,explanation,question_kind) values (${literal(q.id)},${literal(set.id)},${q.question_no},${literal(q.prompt)},array[${q.choices.map(literal).join(",")}],${q.answer_index},${literal(q.explanation)},${literal(q.question_kind)}) on conflict(id) do update set prompt=excluded.prompt,choices=excluded.choices,answer_index=excluded.answer_index,explanation=excluded.explanation,question_kind=excluded.question_kind;`,
    );
  }
}
statements.push("commit;");
process.stdout.write(statements.join("\n"));
