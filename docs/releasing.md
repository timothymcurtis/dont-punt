# Releasing a new version

dont-punt ships in three places from this one repo:

| Where | What people get | Updated by |
|---|---|---|
| GitHub plugin (`claude plugin marketplace add timothymcurtis/dont-punt`) | Skill plus hooks | Pushing to `main` |
| Claude directory | `directory/`: skill only, no hooks or scripts | Pushing to `main` (the portal's push webhook sends it to review) |
| Claude app upload and the release zip | `dont-punt.zip` with SKILL.md | Pushing a `v*` tag (the release workflow builds and attaches it) |

## Steps

1. Edit `skills/dont-punt/SKILL.md` (and `snippets/paste-in.md` if the short version changes; the README and INSTALL must contain it word for word).
2. If behavior changed, rerun the eval (see `evals/README.md`) and update the README numbers and `scripts/readme-art.mjs`, then `node scripts/readme-art.mjs`.
3. Bump the version in all four places: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `package.json`, and the assert in `tests/manifests.test.mjs`.
4. Rebuild the directory edition: `npm run directory`. A test fails if `directory/` drifts from the main skill or version.
5. `npm test` and `claude plugin validate .` and `claude plugin validate directory`.
6. Commit and push `main`. The directory portal picks up the push and sends the new version to review. With auto-publish on, a version that passes can go live without you clicking Publish.
7. Tag and push: `git tag -a vX.Y.Z -m "dont-punt vX.Y.Z"`, then `git push origin vX.Y.Z`. The release workflow runs the tests and attaches `dont-punt.zip`.

## Directory rules to keep in mind

Unverified publishers can't ship hooks, scripts, `package.json` or styled SVGs to the directory, so `directory/` only ever holds `.claude-plugin/plugin.json`, `.claude-plugin/icon.png`, `skills/dont-punt/SKILL.md`, `README.md` and `LICENSE`. `scripts/build-directory.mjs` writes the manifest, including the listing links and display name. The icon is set only on the first submission, so changing `assets/icon.png` later does not change the listing.

Submission page (needs Tim's Claude login): https://claude.ai/directory/manage/plugins/bac601af-a129-4372-9e78-eafb99ab6bfe
