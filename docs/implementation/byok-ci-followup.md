# CI workflow and BYOK verification fixes

CI now runs for feature-branch pushes and pull requests targeting any branch, including stacked PR bases. BYOK status constraint accepts ACTIVE, which is persisted only after successful provider verification. If V20 was already applied to an environment, deploy a forward-only migration before rollout.
