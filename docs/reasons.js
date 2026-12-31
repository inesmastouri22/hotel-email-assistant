// Explains in plain words why the AI stopped, and what a person should do next.

const GROUPS = [
  { words: ["allerg", "doctor", "hospital", "ambulance", "injur", "hurt", "medic", "tablets", "insulin", "diabet", "wheelchair", "bed bugs", "asthma", "inhaler", "arzt", "krankenhaus", "verletz", "medikament", "tabletten", "zöliakie", "rollstuhl", "bettwanzen"],
    title: "This is about someone's health", why: "A wrong answer could hurt the guest, so the AI does not write one.", next: "Check the facts with the kitchen, housekeeping or the manager, then reply yourself." },
  { words: ["emergency", "notfall"],
    title: "This could be an emergency", why: "Someone may need help now. An automatic reply would lose time.", next: "Call or visit the guest now. Write the email later." },
  { words: ["lawyer", "legal", "anwalt"],
    title: "This is a legal matter", why: "Any sentence in the reply could be used later, so the AI does not write one.", next: "Pass it to the manager before anyone replies." },
  { words: ["police", "stolen", "fraud", "polizei", "gestohlen", "betrug"],
    title: "This could be a crime or fraud", why: "It needs checks that the AI cannot do.", next: "Pass it to the manager and check the payment or booking." },
  { words: ["passport", "reisepass", "personalausweis"],
    title: "This is about an identity document", why: "It must only go back to the right person, and guests often need it fast.", next: "Look for it now and check who is asking before you send it." },
];

const OTHER = {
  sensitive: { title: "This looks sensitive", why: "It reads like a health, safety, legal or fraud case.", next: "Read the whole email yourself before you reply." },
  language: { title: "The AI does not know this language", why: "It only learned English and German, so it would be guessing.", next: "Ask a colleague who speaks the language, or use a translator." },
  other: { title: "This is not from a guest", why: "It looks like an advert, a job request or a press question.", next: "Forward it to the right person, or delete it if it is spam." },
  unsure: { title: "The AI is not sure what this is", why: "No topic was a clear match, and a guess could send the wrong reply.", next: "Read the email and choose the topic yourself." },
};

export function explain(reason) {
  if (reason.code !== "words") return OTHER[reason.code];
  return GROUPS.find((g) => g.words.some((w) => reason.words.includes(w))) || OTHER.sensitive;
}

// Finds the full words to highlight, for example "allergic" for "allerg".
export function markedParts(text, reasons) {
  const stems = reasons.flatMap((r) => r.words || []);
  if (!stems.length) return [{ text, marked: false }];
  const pattern = new RegExp(`(\\p{L}*(?:${stems.join("|")})\\p{L}*)`, "giu");
  return text.split(pattern).map((part, i) => ({ text: part, marked: i % 2 === 1 }));
}

export const FIRST_REPLY = {
  en: "Dear guest,\n\nThank you for your message. We have received it, and a colleague will answer you personally.\n\nKind regards,\n[name], Reception",
  de: "Lieber Gast,\n\nvielen Dank für Ihre Nachricht. Wir haben sie erhalten, und eine Kollegin oder ein Kollege antwortet Ihnen persönlich.\n\nFreundliche Grüße\n[Name], Rezeption",
};
