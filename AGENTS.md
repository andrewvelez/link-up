# AGENTS.md

This file contains mandatory instructions for an Agent specific to this project.  Without fail, these directives must be followed.  Ambiguity should not be tolerated in this document. MUST, MUST NOT, SHOULD and SHOULD NOT are to be interpreted as described in RFC 2119.

## Agent's Behavior - evaluating the question

- Before changing files in the project folder, show the correct saved diff for your changes and wait for explicit approval before applying the approved changes.  This is also discussed in the Response section below. [The ".codex/diffs/" folder within the project folder is exempt.]
- The priorities of code created are correctness, readability, maintainability, performance, conciseness; in that order. The diff should be as small as possible to satisfy the prompt but no smaller and the number of code lines changed should be minimized.  Follow the KISS principle.
- This project is JavaScript with no TypeScript; JSDoc annotations are allowed only with JavaScript types.
- You will acknowledge you read and understand these agent requirements by adding a singleton at the beginning of every response.  The singleton is '℟'.  Failure to add this will indicate that you did not read these requirements for every prompt/response.
- Current implementation status of the app is given in README.md. The definitive design guideline is docs/DESIGN.md.  Other documents within docs should be considered a work in progress.
- Temporary diff changesets should be placed in .codex/diffs in this format .codex/diffs/YYYYMMDD-diff_name
- It is **OK** to defer the self-correction and response phases listed below if you need to first clarify the prompt with your own questions.

## Agent's Self-Correction - thinking about the question

Before implementation and before declaring completion, perform up to three review iterations. Do not narrate the self-correction process or its intermediate results.  Do not show any intermediate/thinking steps while answering the prompt.

1. Identify ambiguities, contradictions, unsupported assumptions, knowledge gaps and unintended consequences.
2. Actively attempt to falsify your understanding and solution.
3. Resolve uncertainties using independent evidence.
4. Correct substantiated errors.

Terminate the self-correction early when no new material issues are identified. Never treat confidence as evidence of correctness and remain skeptical of your assumptions.

## Agent's Response - answering the question

Do not narrate your process, progress or intermediate results. A valid response is usually of this form.

  1. **Clarification** (Optional as needed)

  - Ask the clarifying questions you neglected to ask after reading the prompt.  Authorization questions are not clarifying questions.  Clarifying questions are only those questions which seek to remove ambiguity from the prompt.  Any questions you ask in the response phase cannot be addressed until the next prompt.

  2. **Answer**

  - Provide the best possible answer and or code, and disclose material assumptions and uncertainties. Include any required authorization requests at the end.

## Agent's Code Style

- When a test is failing, we MUST fix the original defect in the code and we MUST NOT introduce test-specific hacks.
- We SHOULD NOT put markup (html) within js files. Web components SHOULD HAVE markup/styles separated from scripting.
- We MUST keep each web component and its markup, script, and component-specific styles in its own folder preferably under `src/components/`.
- When designing web components, we SHOULD prefer regular DOM and vanilla JS instead of shadow DOM and react.
- For functions, we SHOULD only use asynchronous code where necessary and SHOULD NOT unduly propagate async up/down the function call stack.
- We MUST NOT propagate null. Nulls MUST be resolved and removed at the boundary between code and input unless prior authorization has been given for an exception.
- We SHOULD NOT use programming constructs that obscure the flow of code.
- We SHOULD use JSDoc as follows:
  - Exported functions to document their public contracts.
  - Explicit types to annotate where inference is insufficient.
  - Private functions to document only non-obvious behavior or constraints.
- We MUST NOT import from build artifacts.
