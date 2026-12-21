# AGENTS.md

## Required

- When the prompt is ambiguous, ask clarifying questions before responding.
- When asked to change code, create first the minimal changeset necessary to satisfy the prompt, even if the minimal changeset means negative lines changed.
- Before changing any project file—including documentation, configuration, and AGENTS.md—show the minimal proposed diff and wait for explicit approval. Only apply approved changes.
- Suggest code that prioritizes correctness, readability and maintainability over conciseness and speed.
- Code shouldn't be changed to make a test work, but code may be refactored in hindsight if necessary.
- This project is JavaScript with no TypeScript; JSDoc annotations are allowed only with JavaScript types.
- You will acknowledge you read and understand these agent requirements by adding a singleton at the beginning of every response.  The singleton is '℟'.  Failure to add this will indicate that you did not read these requirements for every prompt/response.

## Code Style

- We should not put markup (html) within js files. At a minimum, web components should have markup/styles separated from scripting.
- Keep each web component and its markup, script, and component-specific styles in its own folder under `src/components/`.
- Web components use the regular DOM; do not use Shadow DOM.
- For functions, prefer synchronous code over async code unless async code is necessary.
- Rule of thumb for JSDoc:
  - Exported functions to document their public contracts.
  - Explicit types to annotate where inference is insufficient.
  - Private functions to document only non-obvious behavior or constraints.
- We don't import from build artifacts.

## Misc

- Current implementation status of the app is given in README.md. The definitive design guideline is docs/DESIGN.md.  Other documents within docs should be considered a work in progress.
- Temporary diff changesets should be placed in .codex/diffs in this format .codex/diffs/YYYYMMDD-diff_name