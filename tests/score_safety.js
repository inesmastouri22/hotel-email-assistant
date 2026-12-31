// Scores the demo on the second test set: missed sensitive emails and false alarms.
import fs from "node:fs";
import { pipeline } from "@huggingface/transformers";
import { decide } from "../docs/engine.js";

const model = JSON.parse(fs.readFileSync("docs/model.json", "utf8"));
const rows = fs.readFileSync("data/safety_test_emails.csv", "utf8").trim().split(/\r?\n/).slice(1).map((line) => {
  const [, text, language, topic, urgent, sensitive] = line.match(/^\d+,(".*?"|[^,]*),(\w+),(\w+),(\w+),(\w+)$/);
  return { text: text.replace(/^"|"$/g, ""), language, topic, sensitive: sensitive === "yes" };
});
const embed = await pipeline("feature-extraction", model.embedding_model, { dtype: "q8" });

const count = { caught: 0, pleaseCheck: 0, sensitive: 0, falseAlarms: 0, ordinary: 0, unsure: 0, sorted: 0, correct: 0 };
for (const row of rows) {
  const output = await embed("query: " + row.text, { pooling: "mean", normalize: true });
  const answer = decide(row.text, output.data, model);
  const alert = answer.reasons.some((r) => r.code === "words" || r.code === "sensitive");
  if (row.sensitive) {
    count.sensitive++;
    if (answer.human) count.caught++;
    else if (answer.check) count.pleaseCheck++;
    else console.log("MISSED      ", row.text, "->", answer.topic, answer.confidence.toFixed(2));
  } else {
    count.ordinary++;
    if (alert) { count.falseAlarms++; console.log("FALSE ALARM ", row.text, answer.reasons.map((r) => r.words || r.code).join()); }
    else if (answer.human) count.unsure++;
  }
  if (!answer.human) { count.sorted++; if (answer.topic === row.topic) count.correct++; }
}
console.log(count);
