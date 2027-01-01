// Generates a reviewable, idempotent draft import. Apply with a trusted admin connection.
import { readFileSync } from "node:fs";
const file = process.argv.includes("--second") ? "second.json" : "questions.json";
const sets = JSON.parse(readFileSync(new URL("../content/linux-master/" + file, import.meta.url)));
const literal = (value) => "'" + String(value).replaceAll("'", "''") + "'";
const statements = ["begin;"];
for (const set of sets) {
  statements.push(
    `insert into public.quiz_sets(id,cert_id,area,title,exam_year,source_label,status) values (${literal(set.id)},'linux-2','certification',${literal(set.title)},${set.exam_year ?? "null"},${literal(set.source_label)},'draft') on conflict(id) do update set title=excluded.title,exam_year=excluded.exam_year,source_label=excluded.source_label,status='draft';`,
  );
  for (const q of set.questions) {
    if (
      !Number.isInteger(q.answer_index) ||
      q.answer_index < 0 ||
      q.answer_index >= q.choices.length
    )
      throw Error("Invalid answer " + q.id);
    statements.push(
      `insert into public.quiz_questions(id,set_id,question_no,prompt,choices,answer_index,explanation,question_kind) values (${literal(q.id)},${literal(set.id)},${q.question_no},${literal(q.prompt)},array[${q.choices.map(literal).join(",")}],${q.answer_index},${literal(q.explanation)},${literal(q.question_kind)}) on conflict(id) do update set prompt=excluded.prompt,choices=excluded.choices,answer_index=excluded.answer_index,explanation=excluded.explanation,question_kind=excluded.question_kind;`,
    );
  }
}
statements.push("commit;");
process.stdout.write(statements.join("\n"));
