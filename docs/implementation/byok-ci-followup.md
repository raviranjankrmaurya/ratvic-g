# CI workflow and BYOK verification fixes

- CI now runs for pushes to feature branches and pull requests targeting any branch, including stacked PR bases.
- BYOK credential status constraint now accepts ACTIVE, the state written after a successful live provider verification.
- No existing production migration is modified after merge; this is still a draft PR branch. If V20 has already been applied in any environment, a forward-only migration is required before deployment.
