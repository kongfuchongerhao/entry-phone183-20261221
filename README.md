# Fastest Phone Normalizer

![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg) ![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/kongfuchongerhao/entry-phone183-20261221/rank.svg) ![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/kongfuchongerhao/entry-phone183-20261221/reward.svg)

Node 22 entry that normalizes messy international phone numbers to E.164 (or `INVALID`) under the competition's seven-step rule and 46-calling-code table. `main.ts` is a one-line import of `main.mjs`, which makes a single pass over the input bytes: digits are collected into a reused buffer, formatting noise is skipped, extension tails are validated and dropped, and answers are written into a preallocated output buffer — no per-line strings, regex, or allocations in the hot loop. It reads `/input/<id>.in` and writes `/output/<id>.out`, falling back to stdin/stdout when no input file is present.

```sh
printf '+1 (415) 555-2671\n0044 20 7946 0958\n555-0199\n' | node main.ts
# +14155552671
# +442079460958
# INVALID
```

ISC, see `LICENSE`.
