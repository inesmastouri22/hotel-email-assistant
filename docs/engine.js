// Turns an email into a decision. Used by the web page and by the test.

const GERMAN = ["der", "die", "das", "und", "ist", "ich", "wir", "nicht", "sie", "bitte", "haben", "ein", "eine", "einen", "mein", "meine", "unser", "unsere", "bei", "für", "im", "mit", "guten", "können", "kann", "gibt", "es", "wie", "noch", "auf", "dürfen", "hier"];
const ENGLISH = ["the", "and", "is", "i", "we", "not", "you", "please", "have", "a", "an", "my", "our", "for", "in", "with", "hello", "can", "do", "how", "there", "it", "on", "to", "of", "your", "are", "was", "what", "still"];

export function detectLanguage(text) {
  const words = text.toLowerCase().match(/\p{L}+/gu) || [];
  const german = words.filter((w) => GERMAN.includes(w)).length;
  const english = words.filter((w) => ENGLISH.includes(w)).length;
  const best = Math.max(german, english);
  if (best === 0 || best / words.length < 0.15) return "unknown";
  return german > english ? "de" : "en";
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function softmax(scores) {
  const top = Math.max(...scores);
  const powers = scores.map((s) => Math.exp(s - top));
  const total = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / total);
}

// vector: the 384 numbers from the embedding model. model: docs/model.json
export function decide(text, vector, model) {
  const scores = model.topic_weights.map((w, i) => dot(w, vector) + model.topic_bias[i]);
  const ranking = softmax(scores)
    .map((p, i) => ({ topic: model.topics[i], p }))
    .sort((a, b) => b.p - a.p);

  const language = detectLanguage(text);
  const urgent = dot(model.urgent_weights, vector) + model.urgent_bias > 0;
  const sensitiveScore = 1 / (1 + Math.exp(-(dot(model.sensitive_weights, vector) + model.sensitive_bias)));
  const sensitiveByAI = sensitiveScore >= model.sensitive_limit;
  const words = model.safety_words.filter((w) => text.toLowerCase().includes(w));

  const reasons = [];
  if (words.length) reasons.push({ code: "words", words });
  else if (sensitiveByAI) reasons.push({ code: "sensitive" });
  if (language === "unknown") reasons.push({ code: "language" });
  if (ranking[0].topic === "other") reasons.push({ code: "other" });
  if (ranking[0].p < model.confidence_limit) reasons.push({ code: "unsure" });

  const human = reasons.length > 0;
  const risk = words.length > 0 || sensitiveByAI; // red alert
  const check = !human && sensitiveScore >= model.check_limit; // softer note
  return { topic: ranking[0].topic, confidence: ranking[0].p, ranking, language, urgent, reasons, human, risk, check };
}
