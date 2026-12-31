// Checks that the web demo gives the same answers as the notebook on all test emails.
import fs from "node:fs";
import { pipeline } from "@huggingface/transformers";
import { decide } from "../docs/engine.js";

const model = JSON.parse(fs.readFileSync("docs/model.json", "utf8"));
const expected = JSON.parse(fs.readFileSync("tests/expected.json", "utf8"));
const embed = await pipeline("feature-extraction", model.embedding_model, { dtype: "q8" });

let failed = 0;
for (const row of expected) {
  const output = await embed("query: " + row.text, { pooling: "mean", normalize: true });
  const answer = decide(row.text, output.data, model);
  // Tiny rounding differences can flip an email that sits exactly on the confidence limit.
  const onTheLimit = Math.abs(answer.confidence - model.confidence_limit) < 0.01;
  if (onTheLimit) console.log("On the limit:", answer.confidence.toFixed(3), row.text);
  const same = answer.topic === row.topic && (answer.human === row.human || onTheLimit) && answer.urgent === row.urgent && answer.check === row.check && answer.language === row.language;
  if (!same) { failed++; console.log("Different:", row, answer.topic, answer.human, answer.urgent, answer.language, answer.confidence); }
}
console.log(`${expected.length - failed} of ${expected.length} emails give the same answer as the notebook`);
process.exit(failed ? 1 : 0);
