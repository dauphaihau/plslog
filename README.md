# plslog Workspace

Monorepo for the `plslog` package and local playgrounds.

## Structure

- `libs/plslog` - published `plslog` package
- `playground` - local examples and manual testing
- `docs` - supporting notes

## Package Docs

The package-level README lives at [libs/plslog/README.md](/Volumes/Local/dev/pj-personal/dev-tools/plslog/libs/plslog/README.md).

## Workspace Commands

From the repo root:

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

Run the React playground:

```bash
pnpm playground:react
```

## Release

Releases are automated with [release-it](https://github.com/release-it/release-it) and conventional-changelog.

### Preview (dry-run)

```bash
export GITHUB_TOKEN=your_token
pnpm release:preview
```

`release:preview` runs `release-it --dry-run` — it only simulates and prints what would happen. Nothing is written: no version bump, no git tag, no GitHub release, no npm publish.

### Publish

```bash
pnpm release
```

### Version bump rules

The version is determined automatically from commit messages:

| Commit type | Bump |
|---|---|
| `feat:` | minor |
| `fix:` | patch |
| `BREAKING CHANGE:` in commit body | major |

To override manually:

```bash
pnpm release -- --increment patch
pnpm release -- --increment minor
pnpm release -- --increment major
```
