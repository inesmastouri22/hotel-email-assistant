# Hotel email assistant

AI that sorts hotel guest emails in English and German, prepares a reply, and **knows when to ask a human**.

### [Try it with your own text](https://inesmastouri22.github.io/hotel-email-assistant/)

It runs in your browser. Your text never leaves your device, and there is no API key and no cost per email.

![The demo stops at an email about an allergy: a red alert says why, and what a person should do now](results/demo.png)

## Results

Tested on 50 synthetic emails that the model did not learn from:

| | |
|---|---|
| Sorted by the AI alone | 33 of 50 |
| Correct among those | **32 of 33** |
| Sensitive emails sent to a human (health, legal, fraud) | 7 of 7 |
| Adverts and job requests sent to a human | 6 of 6 |

### Is a language model better?

![Accuracy: embeddings and classifier 91%, small LLM 66%, word counting 64%](results/method_comparison.png)

Not a small one. A 1.5B-parameter LLM was less accurate and invented hotel rules. Asked "May we bring our cat?", it answered "Of course you can!" without knowing the hotel. So the demo uses a small classifier and prepared replies with blanks for a person to fill in.

The comparison has a limit: the classifier learned from 151 emails and the LLM saw 7 examples. A large cloud LLM was not tested.

### Where it failed

> "Der Aufzug steckt fest und meine Mutter ist noch drin!"
> (The lift is stuck and my mother is still inside!)

The AI marked it urgent, but filed it under **lost items** with 80% confidence and did not ask a human. High confidence is not the same as being right.

## How it works

1. An embedding model (`multilingual-e5-small`) turns the email into 384 numbers that describe its meaning.
2. A small classifier picks the topic and checks if the email is urgent or sensitive.
3. The email goes to a human if the AI is unsure, the topic is sensitive, a safety word appears, or it is not a guest email.
4. Otherwise the AI suggests a prepared reply in the right language.

The confidence limit was chosen with the training emails only, not with the test emails.

## Run it yourself

```bash
pip install -r requirements.txt
jupyter notebook notebooks/hotel_email_assistant.ipynb
```

The notebook explains every step in short cells. The LLM part downloads about 3 GB.

To check that the web demo matches the notebook:

```bash
npm install
npm test
```

## Limits

- The emails are synthetic and were written with AI help. Real emails are longer and messier.
- The same author made the emails, labels and safety words, so the safety result is probably too optimistic.
- After a first run sent too many emails to a human, more training emails were added. The test emails were never used for training.
- It only knows English and German.
- Before real use, it needs a test on real, anonymised emails with hotel staff.

## Files

| Folder | Content |
|---|---|
| `data` | training and test emails |
| `notebooks` | the full experiment, step by step |
| `docs` | the web demo |
| `results` | chart, screenshot and all test predictions |
| `tests` | check that demo and notebook agree |

Built by [Ines Mastouri](https://github.com/inesmastouri22) with help from an AI coding assistant.
