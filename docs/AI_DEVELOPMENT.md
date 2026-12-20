# AI-assisted development log

## Evidence from this development session

| Task | Actual AI tool | Human verification |
|---|---|---|
| Convert idea into MERN architecture, roles and data models | ChatGPT/Codex | Review schemas and intended workflows |
| Implement domain policy and donation lifecycle | ChatGPT/Codex | Run policy tests, review safety assumptions |
| Implement JWT routes, conditional MongoDB updates, sponsorship transactions | ChatGPT/Codex | Run the integration test and inspect DB |
| Create React role dashboards and forms | ChatGPT/Codex | Start frontend and manually test each role |
| Design tests, Git milestones and deployment guide | ChatGPT/Codex | Verify test output, Git history and production build |

## Code0 in VS Code

I used CodeZero chat with OpenRouter for one design review covering three tasks. The prompt described the FoodBridge workflow and explicitly excluded file access, commands and direct edits.

| Task | Recommendation | How I checked it |
|---|---|---|
| Review withdrawal and replacement claims | Make acceptance conditional on status, NGO and request timestamp. | Compared the Express update filter with the suggestion and added a regression test where NGO B replaces NGO A before approval. |
| Review donation discovery | Match normalized city names exactly and show upcoming pickups first. | Checked Panvel versus New Panvel. The UI filters the latest 500 loaded records. Code0 recommended moving filters to MongoDB before pagination, which is deferred. |
| Identify deadline and city edge cases | Test case, spacing, missing values, equal deadlines and the exact cutoff. | Compared the suggested boundaries to the discovery suite and ran the tests. |

Code0 provided design feedback after the initial implementation. The model did not inspect local files, edit the repository or run the tests.
