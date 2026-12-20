# Testing checklist

## Unit tests (executed)

14 policy tests, 5 donation discovery tests, 7 notification tests, 9 reward tests, 5 photo tests, 5 pickup verification tests and 6 Express API tests with stubbed database models passed. One MongoDB integration test was skipped. The React production build succeeded after the installed dependencies were made available. No claim is made of full browser or live API/database testing.

## Integration test (pending)

Run npm install, npm test, then configure MONGODB_TEST_URI with a dedicated test server permitting isolated database creation and deletion. Run npm test again. Use MongoDB Atlas or a replica set; the distribution transaction requires it.

## Manual QA (pending)

| Scenario | Expected |
| --- | --- |
| NGO city filter | Panvel excludes New Panvel. Reset restores all cities. |
| Earliest pickup first | Upcoming uncollected listings appear before collected or past listings. |
| Request a listing as NGO | Donor bell shows an unread request within 30 seconds |
| Decline and request again | Original NGO receives the decision and can open the listing while available |
| Accept within 15 minutes of pickup | Both participants see a reminder until collection or cutoff |
| Read an item and refresh | Its read state persists only for that account |
| Distribute with funding | Donor receives one simulated credit alert with the correct amount |
| Two matching food batches from the same donor | Second distribution succeeds with reward pending and no budget debit |
| Deny a flagged reward with a reason | Donor sees the decision, admin sees the reason and no funds move |
| Approve twice | Single ledger entry, second attempt returns 409 |
| Concurrent payouts near daily limit | Combined new credits stay within the remaining allowance |
| Donor adds JPEG or WebP | Preview appears, remove clears selection, saved photo opens on the card |
| NGO submits inspection image | Assigned NGO and admin can view evidence, donor and sponsor cannot |
| Invalid or oversized photo | Visible validation error, user can select another photo |
| Live Cloudinary configuration | Test with a sample image and confirm authenticated upload and retrieval before launch |
| Accept, show code and collect | Only owning donor sees code. Assigned NGO needs a valid code plus complete inspection. |
| Five incorrect codes, then replacement | Old code locked. Donor can replace it before pickup cutoff. |
| Replay after collection | HTTP 409 and no second pickup |
| Reject at inspection | No pickup code required |
| Duplicate registration | 409 error; readable message |
| Bad password | 401; readable message |
| Donor before admin approval | Server refuses listing (403) |
| Donor requests own food | No button; API 403 |
| Valid listing | Available, correct role visibility |
| Invalid/non-numeric quantity | Rejected |
| Expired consumption deadline | Rejected; current listing expires |
| Missing, past, equal or later pickup cutoff | Listing rejected |
| Pickup cutoff passes before collection | Expired; request/accept/collect blocked |
| Pickup cutoff passes after collection | Distribution still permitted before consumption cutoff |
| NGO requests | Requested; one active request |
| Donor declines | Available again |
| NGO withdraws pending request | Available again and pickup address hidden |
| Donor accepts an old request after another NGO requests | 409 and the replacement request remains pending |
| Unassigned NGO tries collecting | 403 |
| Invalid inspection/temperature | Error; no status change |
| Approved physical check | Collected |
| Distribution without final check | Rejected |
| Successful distribution with budget | Distributed; one correct reward and fund decrement |
| Retry distribution | 409; no duplicate reward |
| Distribution without funds | Distributed; reward ₹0 |
| Donor edits after request | 409 |
| Cancel or reject | Reason stored and visible |
| Sponsor creates invalid amount | 400 |
| Refresh after expiry/session expiry | Updated data or sign-in |
| Desktop/mobile widths | Controls readable, keyboard-accessible |
| Production build | React assets served by Express and health route responds |

Document execution dates and results when running above; do not label pending tests as passed.
