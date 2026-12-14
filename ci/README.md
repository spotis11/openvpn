# ci templates

GitHub only accepts updates to `.github/workflows` from a token with the `workflow` scope.
The current environment token has `repo`, `gist` and `read:org` only, so the workflow
definitions live here and can be enabled with:

```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows
cp ci/ci.yml ci/release.yml .github/workflows/
git add .github/workflows && git commit -m 'ci: enable workflows' && git push
```n
