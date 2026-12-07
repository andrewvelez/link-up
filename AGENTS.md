# AGENTS.md

## Required

- When the prompt is ambiguous, ask clarifying questions before responding.
- Show a minimal diff for approval if asked to change code; otherwise, show code in the response.
- Suggest code that prioritizes correctness, readability and maintainability over conciseness and speed.
- Code shouldn't be changed to make a test work, but code may be refactored in hindsight if necessary.
- This project is JavaScript with no TypeScript; JSDoc annotations are allowed only with JavaScript types.
- Nothing that you've stated as "minimal" so far as been minimal so when you think you created the minimal necessary change, check again.
- Do not ignore these AGENT requirements.  You will acknowledge you read and understand them by adding a singleton character at the beginning of every response, the notdef (tofu) character.  Failure to add this character will indicate that you are ignoring these requirements and that chat will be deleted.

## Code Style

- We should not put markup (html) within js files. At a minimum, web components should have markup/styles separated from scripting.
- Keep each web component and its markup, script, and component-specific styles in its own folder under `src/components/`.
- Web components use the regular DOM; do not use Shadow DOM.

## Misc

- Current implementation status of the app is given in README.md. The definitive design guideline is docs/DESIGN.md.  Other documents within docs should be considered a work in progress.