# Zustand Website

## Setup

Install the dependencies:

```bash
npm install
```

## Get started

Start the dev server:

```bash
npm run dev
```

Build the website for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Writing docs

Pages live in `docs/en/` and must read well both on the site and when browsed on GitHub:

- Write plain Markdown (`.md`). Don't use MDX imports, React components or `:::` containers in pages.
- For callouts, use GitHub alerts: `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`.
- Link to other pages with relative file paths, including the extension (`../middlewares/persist.md#version`).
- Don't write a table of contents. The site shows an "On this page" outline, and GitHub has an Outline button on every Markdown file.
- Set the sidebar order and labels in the folder's `_meta.json`, not in frontmatter.

### Code examples

- Add `title="src/store.ts"` to a fence to show the file name above the block.
- `{2-3}` after the language highlights lines 2–3 on the site.

CI runs lint, formatting and the build (which fails on dead links) for every pull request.
