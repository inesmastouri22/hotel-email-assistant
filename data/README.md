# Data

All emails are **synthetic**. They were written for this project with AI help. No real guest wrote them.

| File | Emails | Used for |
|---|---|---|
| `train_emails.csv` | 72 | teaching the model and choosing its settings |
| `test_emails.csv` | 50 | the final test only |

Each file has English and German emails.

| Column | Meaning |
|---|---|
| `topic` | booking, change, complaint, question, invoice or lost. The test set also has `other` (adverts, job requests, press) |
| `urgent` | needs an answer in the next hours |
| `sensitive` | health, safety, legal, fraud or identity documents: a person must answer |
