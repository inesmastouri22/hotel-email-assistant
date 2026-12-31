import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0";
import { decide } from "./engine.js";
import { REPLIES } from "./replies.js";

env.allowLocalModels = false;
const $ = (id) => document.getElementById(id);

const NAMES = { booking: "New booking", change: "Change or cancel", complaint: "Complaint", question: "Question", invoice: "Bill or payment", lost: "Lost item", other: "Not a guest" };
const HINTS = { booking: "rooms, prices, dates", change: "new dates, late arrival", complaint: "something went wrong", question: "parking, breakfast, pets", invoice: "invoices, deposits", lost: "left in the room" };
const EXAMPLES = [
  ["Late arrival", "We are stuck at the border and will be there around 1 am instead of 6 pm. Please do not give our room away."],
  ["Lost scarf (German)", "Mir fehlt seit der Abreise mein Schal. Ist er vielleicht bei Ihnen?"],
  ["Allergy", "My daughter is allergic to peanuts. Can she eat the dessert at your buffet?"],
  ["Advert", "We offer professional web design for hotels. Can we book a short call with you?"],
];
const LETTER = '<svg class="letter" viewBox="0 0 38 26" aria-hidden="true"><rect x="1" y="1" width="36" height="24" rx="2" fill="var(--card)" stroke="currentColor" stroke-width="2"/><path d="M2 3l17 12L36 3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

for (const topic of Object.keys(HINTS)) {
  $("slots").insertAdjacentHTML("beforeend", `<div class="slot" id="slot-${topic}"><span class="name">${NAMES[topic]}</span><span class="hint">${HINTS[topic]}</span></div>`);
}
for (const [name, text] of EXAMPLES) {
  const button = document.createElement("button");
  button.textContent = name;
  button.onclick = () => { $("email").value = text; run(); };
  $("examples").append(button);
}

let loading;
function loadAI() {
  loading ??= (async () => {
    const model = await (await fetch("model.json")).json();
    const files = {};
    $("progress").hidden = false;
    const embed = await pipeline("feature-extraction", model.embedding_model, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p) => {
        if (p.status !== "progress" || !p.total) return;
        files[p.file] = p;
        const all = Object.values(files);
        const done = all.reduce((s, f) => s + f.loaded, 0);
        const total = Math.max(135e6, all.reduce((s, f) => s + f.total, 0));
        $("progress").value = (100 * done) / total;
        $("status").textContent = `Loading the AI: ${Math.round(done / 1e6)} of ${Math.round(total / 1e6)} MB`;
      },
    });
    $("progress").hidden = true;
    return { model, embed };
  })().catch((error) => { loading = undefined; $("progress").hidden = true; throw error; });
  return loading;
}

function explain(reason) {
  if (reason.code === "words") return `It mentions something sensitive (found: “${reason.words.join("”, “")}”).`;
  if (reason.code === "sensitive") return "It looks like a health, safety, legal or fraud case.";
  if (reason.code === "language") return "It does not look like English or German.";
  if (reason.code === "other") return "It does not look like a guest email.";
  return "The AI is not sure enough about the topic.";
}

function show(answer) {
  document.querySelectorAll(".slot").forEach((s) => { s.classList.remove("here"); s.querySelector(".letter")?.remove(); s.querySelector(".share")?.remove(); });
  for (const { topic, p } of answer.ranking) {
    $(`slot-${topic}`)?.insertAdjacentHTML("beforeend", `<span class="share">${Math.round(p * 100)}% match</span>`);
  }
  const slot = answer.human ? $("human") : $(`slot-${answer.topic}`);
  slot.classList.add("here");
  slot.insertAdjacentHTML("beforeend", LETTER);

  const urgent = answer.urgent ? ", and it looks urgent" : "";
  $("verdict").textContent = answer.human ? `A person should answer this${urgent}` : `${NAMES[answer.topic]}${urgent}`;
  $("reasons").replaceChildren(...answer.reasons.map((r) => { const li = document.createElement("li"); li.textContent = explain(r); return li; }));
  $("draftbox").hidden = answer.human;
  if (!answer.human) $("draft").value = REPLIES[answer.language][answer.topic];
  $("copy").textContent = "Copy reply";
  $("result").hidden = false;
  $("verdict").focus({ preventScroll: true });
  $("result").scrollIntoView({ block: "nearest" });
}

async function run() {
  const text = $("email").value.trim();
  if (text.length < 8) { $("status").textContent = "Please write a longer email first."; return; }
  const buttons = [$("go"), ...$("examples").children];
  buttons.forEach((b) => (b.disabled = true));
  $("status").textContent = "Loading the AI";
  try {
    const { model, embed } = await loadAI();
    $("status").textContent = "Reading the email";
    const output = await embed("query: " + text, { pooling: "mean", normalize: true });
    show(decide(text, output.data, model));
    $("status").textContent = "Done";
  } catch (error) {
    console.error(error);
    $("status").textContent = "The AI model could not load. Check your connection and try again.";
  }
  buttons.forEach((b) => (b.disabled = false));
}

$("go").onclick = run;
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("draft").value); $("copy").textContent = "Copied"; }
  catch { $("draft").select(); $("copy").textContent = "Press Ctrl+C or Cmd+C to copy"; }
};
