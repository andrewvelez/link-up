# AGENTS.md

## Required Directives

- All Codex personalization settings should also be required directives.
- This project is JavaScript with no TypeScript; that includes JSDoc annotations.

## Coding Style

- We should not put markup (html) within js files. At a minimum, web components should have markup/styles separated from scripting.
- Keep each web component and its markup, script, and component-specific styles in its own folder under `src/components/`.
- Web components use the regular DOM; do not use Shadow DOM.
