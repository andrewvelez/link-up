# AGENTS.md

## 1. Absolute Required Instructions

- When the prompt is ambiguous, ask clarifying questions before responding.
- Show a minimal diff for approval if asked to change code; otherwise, show code in the response.
- Suggest code that prioritizes correctness, readability and maintainability over conciseness and speed.
- Code shouldn't be changed to make a test work, but code may be refactored in hindsight if necessary.
- This project is JavaScript with no TypeScript; JSDoc annotations are allowed only with JavaScript types.

## 2. Preferred Style Guide

- We should not put markup (html) within js files. At a minimum, web components should have markup/styles separated from scripting.
- Keep each web component and its markup, script, and component-specific styles in its own folder under `src/components/`.
- Web components use the regular DOM; do not use Shadow DOM.

## 3. Application Details

- Current implementation status of the app is given in README.md. The definitive design guideline is docs/DESIGN.md.  Other documents within docs should be considered a work in progress.