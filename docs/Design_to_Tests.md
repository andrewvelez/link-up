# Design to Tests

## Preface: The format of a specification.

This design prose:

> Visitors can open the home page and see the login form.

Becomes a structured Markdown specification:

```markdown
## Requirement: SHELL-001 Login form visibility
The application SHALL display the login form
when a visitor opens the home page.

## Scenario: Visitor opens the home page
- **GIVEN** the application is running
- **WHEN** a visitor opens the home page
- **THEN** the login form becomes visible
```

## 1. Create one OpenSpec specification (SDD)

Turn one part of the design into a specification of observable behavior.

**Checklist**

- [ ] Review docs/DESIGN.md and check README.md for existing behavior.
- [ ] Select the behavior this specification will cover.
- [ ] Resolve questions that affect its requirements and record unresolved questions.
- [ ] Write observable SHALL requirements with stable IDs in an OpenSpec change.
- [ ] Include success, failure, and boundary scenarios.
- [ ] Reference relevant design constraints.
- [ ] Review coverage, contradictions and testability against the design.
- [ ] Run `bun run spec` and approve the specification before coding.

Command: `bun run spec`.

## 2. Create one behavior test (BDD)

Turn one approved specification scenario into an executable behavior test.

**Checklist**

- [ ] Select one approved scenario and express it as Given / When / Then.
- [ ] Describe observable outcomes rather than implementation details.
- [ ] Link the scenario to its requirement ID.
- [ ] Reuse existing Cucumber steps and add any missing steps to exercise the behavior.
- [ ] Use Playwright if this scenario requires a real browser.
- [ ] Run the relevant tests and confirm missing behavior fails for the expected reason.

Command: `bun run bdd`.

## 3. Create one unit test (TDD)

Use one failing behavior scenario to identify a piece of logic that needs a
unit test, then implement that logic through red, green and refactor.

**Checklist**

- [ ] Pick one failing behavior scenario.
- [ ] Identify the smallest piece of logic needed to support it.
- [ ] Write a focused unit test, including relevant edge cases.
- [ ] Red: confirm the new test fails for the expected reason.
- [ ] Green: implement the smallest correct change that passes.
- [ ] Refactor: improve the code while keeping tests passing.
- [ ] Rerun the originating behavior test to check whether more work is needed.

Command: `bun run unit`.

## Appendix: Create one browser acceptance test

Turn one specified browser scenario into an executable acceptance test.

**Checklist**

- [ ] Select one specified scenario that needs verification in a real browser.
- [ ] Add a test to the relevant `test/acceptance/*.acceptance.js` file, creating a file if needed.
- [ ] Include the requirement ID in the test name and reference its specification.
- [ ] Establish the scenario’s starting state independently of other tests.
- [ ] Navigate to the scenario’s starting page.
- [ ] Perform the scenario’s user actions, locating controls by role or label where possible.
- [ ] Assert observable outcomes using Playwright’s retrying assertions, such as `await expect(locator).toBeVisible()`.
- [ ] Run the tests and inspect failures; confirm missing behavior fails for the expected reason.

Command: `bun run acceptance` (builds the application and runs Playwright tests).
