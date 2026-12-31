import { decide } from "./engine.js";
import { REPLIES } from "./replies.js";
import { explain, markedParts, FIRST_REPLY } from "./reasons.js";

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0";
const $ = (id) => document.getElementById(id);
const MIN = 8;

const SLOTS = {
  booking: ["New booking", "rooms, prices, dates"], change: ["Change or cancel", "new dates, late arrival"],
  complaint: ["Complaint", "something went wrong"], question: ["Question", "parking, breakfast, pets"],
  invoice: ["Bill or payment", "invoices, deposits"], lost: ["Lost item", "left in the room"],
  human: ["A person answers", "health, legal, fraud, adverts, or the AI is unsure"],
};
const EXAMPLES = [
  ["Late arrival", "We are stuck at the border and will be there around 1 am instead of 6 pm. Please do not give our room away."],
  ["Lost scarf (German)", "Mir fehlt seit der Abreise mein Schal. Ist er vielleicht bei Ihnen?"],
  ["Allergy", "My daughter is allergic to peanuts. Can she eat the dessert at your buffet?"],
  ["Advert", "We offer professional web design for hotels. Can we book a short call with you?"],
];

for (const [id, [name, hint]] of Object.entries(SLOTS)) {
  $("rack").insertAdjacentHTML("beforeend", `<div class="slot ${id}" id="slot-${id}"><span class="name">${name}</span><span>${hint}</span><span class="share"></span></div>`);
}
for (const [name, text] of EXAMPLES) {
  const button = document.createElement("button");
  button.textContent = name;
  button.setAttribute("aria-pressed", "false");
  button.onclick = () => { if (busy) return; $("email").value = text; typed(); run(); };
  $("examples").append(button);
}

// ---------- The AI ----------
let loading;
function loadAI() {
  loading ??= (async () => {
    $("progress").hidden = false;
    const [{ pipeline, env }, model] = await Promise.all([import(LIBRARY), fetch("model.json").then((r) => r.json())]);
    env.allowLocalModels = false;
    const files = {};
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
        hint(`Loading the AI: ${Math.round(done / 1e6)} of ${Math.round(total / 1e6)} MB. Only the first time.`);
      },
    });
    $("progress").hidden = true;
    return { model, embed };
  })().catch((error) => { loading = undefined; $("progress").hidden = true; throw error; });
  return loading;
}

// ---------- Writing ----------
let busy = false;
function hint(text, error = false) { $("hint").textContent = text; $("hint").classList.toggle("error", error); }
function replay(element, name) { element.classList.remove(name); void element.offsetWidth; element.classList.add(name); }

function typed() {
  const text = $("email").value;
  const ready = text.trim().length >= MIN;
  $("go").setAttribute("aria-disabled", String(!ready || busy));
  $("clear").hidden = !text || busy;
  for (const [i, button] of [...$("examples").children].entries()) button.setAttribute("aria-pressed", String(text === EXAMPLES[i][1]));
  if (!busy) hint(ready ? "Ready to sort." : "Write a few words first, then you can sort the email.");
}

function place(slot) {
  const marker = $("marker");
  const first = marker.hidden;
  marker.hidden = false;
  marker.classList.toggle("ready", !first);
  marker.style.width = `${slot.offsetWidth}px`;
  marker.style.height = `${slot.offsetHeight}px`;
  marker.style.transform = `translate(${slot.offsetLeft}px, ${slot.offsetTop}px)`;
}

function view(name) { for (const id of ["empty", "shapes", "answer"]) $(id).hidden = id !== name; }

function show(text, answer) {
  for (const { topic, p } of answer.ranking) {
    const slot = $(`slot-${topic}`);
    if (slot) slot.querySelector(".share").textContent = `${Math.round(p * 100)}% match`;
  }
  $("slot-human").classList.toggle("here", answer.human);
  $("slot-human").classList.toggle("calm", !answer.risk);
  $("marker").classList.toggle("red", answer.risk);
  place($(`slot-${answer.human ? "human" : answer.topic}`));

  view("answer");
  $("alert").hidden = !answer.human;
  $("alert").classList.toggle("calm", !answer.risk);
  $("alertkicker").textContent = answer.risk ? "Stopped. A person must answer." : "Handed to a person.";
  $("sorted").hidden = answer.human;
  const language = answer.language === "de" ? "de" : "en";
  if (answer.human) {
    const main = explain(answer.reasons[0]);
    $("alerttitle").textContent = main.title;
    $("why").textContent = main.why;
    $("next").textContent = main.next;
    $("quote").replaceChildren(...markedParts(text, answer.reasons).map((part) => {
      const node = document.createElement(part.marked ? "mark" : "span");
      node.textContent = part.text;
      return node;
    }));
    $("draftlabel").textContent = "Safe first reply. It only says that a person will answer.";
    $("draft").value = FIRST_REPLY[language];
  } else {
    $("verdict").textContent = SLOTS[answer.topic][0];
    $("urgent").hidden = !answer.urgent;
    $("check").hidden = !answer.check;
    $("draftlabel").textContent = "Prepared reply. Fill in the [blanks] before sending.";
    $("draft").value = REPLIES[language][answer.topic];
  }
  $("draftbox").hidden = answer.reasons.some((r) => r.code === "other");
  copied(false);
  replay($("answer"), "grow");
  const title = answer.human ? $("alerttitle") : $("verdict");
  title.focus({ preventScroll: true });
  const box = $("result").getBoundingClientRect();
  if (box.top > innerHeight - 220) scrollTo({ top: scrollY + box.top - 90, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

async function run() {
  if (busy) return;
  const text = $("email").value.trim();
  if (text.length < MIN) {
    hint(`Too short to sort. Write at least ${MIN} characters, or pick an example above.`, true);
    replay($("go"), "shake");
    $("email").focus();
    return;
  }
  busy = true;
  typed();
  hint("Reading the email.");
  view("shapes");
  try {
    const { model, embed } = await loadAI();
    const output = await embed("query: " + text, { pooling: "mean", normalize: true });
    const answer = decide(text, output.data, model);
    show(text, answer);
    busy = false;
    typed();
    if (answer.risk) hint("Stopped. The red alert below says why.", true);
    else if (answer.human) hint("Handed to a person. The reason is below.");
    else hint("Sorted. The answer is below.");
  } catch (error) {
    console.error(error);
    view("empty");
    busy = false;
    typed();
    hint("The AI could not load. Check your internet connection, then press “Sort this email” again.", true);
  }
}

$("email").oninput = typed;
$("go").onclick = run;
$("clear").onclick = () => {
  $("email").value = "";
  typed();
  view("empty");
  $("marker").hidden = true;
  $("slot-human").classList.remove("here");
  document.querySelectorAll(".share").forEach((s) => (s.textContent = ""));
  $("email").focus();
};

function copied(done, text = done ? "Copied" : "Copy reply") {
  $("copy").classList.toggle("done", done);
  $("copy").querySelector("span").textContent = text;
}
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("draft").value); copied(true); setTimeout(() => copied(false), 2500); }
  catch { $("draft").select(); copied(false, "Press Ctrl+C or Cmd+C"); }
};

// ---------- Tabs: click, arrow keys or swipe. Each tab remembers its scroll position. ----------
const tabs = [...document.querySelectorAll("[role=tab]")];
const scrolls = tabs.map(() => 0);
let current = 0;
function glide() {
  const glider = document.querySelector(".glide");
  glider.style.width = `${tabs[current].offsetWidth}px`;
  glider.style.transform = `translateX(${tabs[current].offsetLeft}px)`;
}
function open(index) {
  if (index === current || !tabs[index]) return;
  scrolls[current] = scrollY;
  const direction = index > current ? "from-right" : "from-left";
  current = index;
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-selected", String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    const panel = $(tab.getAttribute("aria-controls"));
    panel.hidden = i !== index;
    panel.classList.remove("from-right", "from-left");
    if (i === index) panel.classList.add(direction);
  });
  glide();
  if (index === 0) replace();
  scrollTo(0, scrolls[index]);
}
tabs.forEach((tab, i) => {
  tab.onclick = () => open(i);
  tab.onkeydown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step && tabs[i + step]) { open(i + step); tabs[i + step].focus(); }
  };
});
let start;
addEventListener("touchstart", (e) => { start = e.touches.length === 1 && !e.target.closest("textarea, nav") ? e.touches[0] : null; }, { passive: true });
addEventListener("touchend", (e) => {
  if (!start) return;
  const x = e.changedTouches[0].clientX - start.clientX, y = e.changedTouches[0].clientY - start.clientY;
  if (start.clientX > 30 && Math.abs(x) > 80 && Math.abs(y) < 40) open(current + (x < 0 ? 1 : -1));
}, { passive: true });

function replace() {
  if ($("marker").hidden) return;
  $("marker").classList.remove("ready");
  const slot = document.querySelector(".slot.human.here") || $(`slot-${lastSlot()}`);
  if (slot) place(slot);
}
function lastSlot() {
  const name = $("verdict").textContent;
  return Object.keys(SLOTS).find((id) => SLOTS[id][0] === name);
}
function header() { $("top").classList.toggle("small-top", scrollY > 40); }
addEventListener("scroll", header, { passive: true });
addEventListener("resize", () => { glide(); if (current === 0) replace(); });
document.fonts.ready.then(glide);
glide();
header();
typed();
