# Data

All emails are **synthetic**. They were written for this project with AI help. No real guest wrote them.

| File | Emails | Used for |
|---|---|---|
| `train_emails.csv` | 234 | teaching the model and choosing its settings |
| `test_emails.csv` | 50 | the first test |
| `safety_test_emails.csv` | 50 | the second test: 20 sensitive and 30 ordinary emails |

Each file has English and German emails.

| Column | Meaning |
|---|---|
| `topic` | booking, change, complaint, question, invoice, lost or other. `other` means adverts, job requests and press |
| `urgent` | needs an answer in the next hours |
| `sensitive` | health, safety, legal, fraud or identity documents: a person must answer |
