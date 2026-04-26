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

## Publish Package

The publishable package is `libs/plslog`.

```bash
cd libs/plslog
pnpm build
pnpm pub:dry
pnpm pub
```
