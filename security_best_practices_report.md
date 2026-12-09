# Breakaway security and bug audit

Scope: canonical local app source, hostile-input regression tests, dependency audit, optional service code and product/privacy review. No live penetration tests, production deployment, new native build or App Store changes. Findings below are scoped; this is not proof of complete security or legal compliance.

## Fixed

1. **Medium — malformed replay reports:** validation could throw before recovery. `src/replays/report.ts:25` now validates shapes before target comparison; hostile nested input and target status rejected. Five regressions added.
2. **Medium — incomplete local reset:** unloaded feature stores were absent from reset registry. `src/features/resetRegistry.ts:13` now clears an explicit inventory, with loaded store callbacks taking precedence. Photos are included.
3. **High dependency advisory chain:** overridden transitive `@grpc/grpc-js` to compatible 1.14.7. npm audit dropped from seven high alerts to zero; no Expo downgrade applied.

## Service findings

4. **High — gated service decoder:** `tools/replay_analysis/worker.py:15` rejects non-local media signatures, constrains decoder formats/protocols, and rejects external tracks. The coaching worker shares this boundary. These source fixes require separate deployment to affect hosted systems.
5. **Medium — preview pairing:** `tools/replay_analysis/server.py:132` now checks pairing before work.
6. **Medium — pairing retained after reset:** `src/coachAi/pairStore.ts:33` clears pairing on reset, fences pending saves, and surfaces persistence deletion failure.
7. **Reliability:** `tools/hosted_analysis/deploy.py:12` includes the missing target-tracking module.

Offline regression evidence: 21 replay tests, 16 hosted tests and 14 pair tests. No live exploit attempts performed.

## Open, not classified as proven violations

- Three moderate npm alerts remain, all deriving from minimatch in Expo fingerprint tooling. The proposed automatic remediation downgrades Expo; it was not applied. Native production exploitability was not demonstrated.
- Publicity/privacy permissions: asset manifests provide copyright attribution and licensing, but do not establish every depicted player's publicity permission. `assets/player-styles/LICENSE.md:35` acknowledges this. Review or replace the assets with commissioned footage before making endorsement claims. Creative Commons itself explains that privacy/publicity rights may require additional permission: https://creativecommons.org/licenses/by/4.0/ .
- Children and connected features: developer/hosted paths need a data-flow and policy review before enabling broadly, including third-party processing. No violation was concluded and prior age policy was not silently changed. FTC guidance: https://www.ftc.gov/business-guidance/privacy-security/childrens-privacy .
- The published privacy page was checked; production data deletion and deployed access rules were not penetration-tested. Source tests cannot certify remote retention or prove absence of legal risk.

## Verification

Focused tests and the canonical TypeScript/test/format checks are recorded in `work/security-check.log`. Duplicate sync copies remain untouched. No real private clips or attack traffic sent.

Final checks: canonical TypeScript PASS; full app tests PASS; formatting PASS. Service tests: 65 Python passed. Detailed counts: work/security-check.log. High dependency alerts reduced from 7 to 0; three moderate build-tool alerts remain.
