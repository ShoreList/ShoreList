# Changelog fragments

Add one file per pull request: `changelog.d/<branch-or-pr>.md`.

Write the same release note that used to go at the top of `CHANGELOG.md`: what changed, the evidence, and the rollback. Do not edit `CHANGELOG.md` in the pull request, and do not edit the `VERSION` line in `sw.js`.

After the pull request merges, the changelog compile workflow copies every fragment into `CHANGELOG.md` and removes the fragment. To compile by hand: `node tools/compile-changelog.mjs`.
