# Workout Corrections & Recovery — Runbook

What the owner does outside the codebase. This pitch has no migration, no new environment variable, no new provider, and no Production step in this run.

## 1. Staging (done by the run)

- Feature PR into `staging` (see the PR for its number and commit).
- Web: the staging Vercel Preview, against `overload-dev`.
- iPhone: an over-the-air update on the Expo `staging` channel, published only if the staging-only token is configured; otherwise this is listed under §4 as an owner step.

## 2. Test accounts

Use fresh disposable `overload-dev` accounts (`npm run dev:test-account`), never your own or a modified QA account. Two are needed for the isolation checks. Their password files are in `~/.overload-dev/accounts/`.

## 3. Owner acceptance checks

Filled in at delivery (§3 below is the checklist the run hands over).

## 4. Production (later, not in this run)

A Production release follows the promotion workflow (`docs/pipeline/production-promotion-prompt.md`): a release branch from `main`, the approved commits only, a release PR, and the owner's merge. No migration is involved. The iPhone side needs an OTA to the `production` channel or a new build, both human steps, and a backward-compatibility check against installed builds 1.0.0 (2) to (4); every API change here is additive.
