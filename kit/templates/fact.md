---
rule: One sentence that says what must be true.
owner: Name of the person who confirmed it
confirmed: 2026-01-31
review_by: 2026-07-31
applies: src/billing/**, src/invoice/**
words: late fee, penalty
code: PenaltyService.apply
proof: src/billing/penalty.spec.ts
expect: src/billing/limits.ts :: MAX_FEE\s*=\s*25
---
Why it is so, and an example with real values. A few lines.

Needed: rule, owner, confirmed, review_by, and "applies" (files) or "words" (words in a ticket).
Optional: "code" names that must exist, "proof" a test, "expect" a file and a pattern it must contain.
`verify` tests all of them. This example starts with _ and is ignored.
