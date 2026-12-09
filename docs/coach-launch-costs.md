# Coach launch preparation and cost estimate

Prepared November 24, 2026. This is a proposed configuration, not permission to
activate billing. Public hosted Coach remains disabled. No paid inference has
been run for this preparation, so reply quality, latency and real token usage
still need a small, separately authorized evaluation.

## User experience and initial audience

An eligible player opens Coach and sends a question. The app connects to the
hosted service automatically; no laptop pairing or ChatGPT subscription is
required. Provider credentials stay on the server. Sharing saved training is
optional and off by default. Built-in plans, drills and guidance remain
available when cloud Coach cannot answer.

The initial prepared hosted path accepts adults only. Unknown age, under-13 and
13–17 profiles use built-in guidance until the additional consent, privacy and
safety work is complete. This is our conservative launch policy, not a claim
that every jurisdiction has the same consent requirements. The age band is
self-declared; it is not verified age or proof of parental authorization.

OpenAI requires additional safeguards for minors and zero data retention before
processing personal data of children under 13 or the applicable digital-consent
age. Do not enable youth cloud access merely by changing a client flag.
[Under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance).

## Proposed spending controls

- Five dispatched attempts per saved anonymous identity per UTC day. Failed or
  uncertain dispatched attempts still use a slot; a cached retry of the same
  request does not. This is a ceiling, not five guaranteed successful replies.
- A server-enforced shared reservation envelope of **$1 per UTC day and $20 per
  UTC calendar month**, at the reviewed model rates. These are proposed defaults
  only; activating spending still requires a configured server key and approval.
- Existing peer, global-call and token limits also apply. Global capacity can
  run out before an individual uses five attempts. These starter limits suit a
  small beta; they do not support unlimited public usage.
- Anonymous identity limits are not verified per-person limits. Resetting or
  reinstalling can change identity; the shared global envelope still limits
  spend through this adapter.

Before dispatch, the ledger reserves the conservatively bounded prompt cost
plus all 1,800 allowed output tokens, including reasoning. Concurrent requests
must reserve atomically. Reservations are not refunded after uncertainty, so
the system can stop earlier than actual billing would require. Month counters
must survive the entire calendar month. Expired cached replies return an error
while the 48-hour request tombstone exists; they do not trigger another
generation. Idempotency is not guaranteed after that tombstone is deleted.

The envelope covers this Coach adapter's model-token charges at the reviewed
prices. It does **not** cover hosting, Firestore, video analysis, other API keys,
manual requests or future price changes. It is not an OpenAI account-wide bill
cap. Changing the model, rates, caching tier, tools or prompt/output limits
requires reviewing the reservation calculation before enabling dispatch.

## Token-cost scenarios

Prepared model: `gpt-6-luna`, standard processing, low reasoning effort, no
paid tools. Reviewed prices: **$0.10 per million input tokens and $0.50 per million
output tokens**. Calculations assume uncached input, with no cache-write,
regional-processing or other surcharges. Output includes hidden reasoning as
well as visible text.
[Official model and pricing](https://developers.openai.com/api/docs/models/gpt-6-luna).

Formula: `(input_tokens × 0.10 + total_output_tokens × 0.50) / 1,000,000` dollars.
The ledger rounds each complete reservation up to the next microdollar using
integer arithmetic, so fractional rates cannot be rounded down accidentally.

These are illustrative usage scenarios, not measured averages or forecasts.

| Tokens per request                                  | Cost per request | 100 daily users, 1 request/day, 30 days | 100 daily users, 5 requests/day, 30 days |
| --------------------------------------------------- | ---------------: | --------------------------------------: | ---------------------------------------: |
| 2,000 input + 500 total output                      |         $0.00045 |                                   $1.35 |                                    $6.75 |
| 2,000 input + 1,000 total output                    |         $0.00070 |                                   $2.10 |                                   $10.50 |
| 6,000 input + 1,800 total output                    |         $0.00150 |                                   $4.50 |                                   $22.50 |
| Maximum admitted bound: 32,768 input + 1,800 output |       $0.0041768 |                                  $12.53 |                                   $62.65 |

The population scenarios show demand **without** the starter caps. With the
proposed $20 monthly reservation envelope, requests stop once the remaining
envelope cannot cover the next reservation. At the maximum admitted prompt,
$1 covers 239 complete reservations/day and $20 covers 4,788/month, before other
limits. The existing 60-request daily global ceiling is stricter than that
daily money allowance, so it remains a separate small-beta capacity limit.
Smaller prompts reserve less; actual API cost may be lower than the
reserved amount. A 500-output-token scenario does not mean the generation cap
should be lowered to 500: truncated reasoning or JSON could waste an attempt.

## Before activation

1. Review the adult-only beta policy, anonymous-identity abuse limits and desired
   budget. Finish the appropriate consent/safety work before expanding ages.
2. Configure a dedicated server-side OpenAI project credential, confirm model
   access and prices, and review hosting costs. Never embed it in Expo config.
3. Run an explicitly approved, small paid evaluation using generic test cases:
   ordinary soccer questions, unsafe requests, invalid/truncated replies,
   timeouts and retries. Measure total tokens, latency and cost per useful reply.
4. Verify deployed authentication, durable atomic quotas, month rollover and
   provider disclosures. Turn on the server and client flags only after the
   reviewed configuration passes. Keep a server kill switch available.

The BioMed-style subscription connector remains a separate private-development
option. It is not the funding mechanism for all Breakaway users.
