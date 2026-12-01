# Default Page Specification

## Purpose

Verify the existing public entry page and its rendered login placeholder.
This smoke test does not verify authentication or account creation.

## Requirements

### Requirement: SHELL-001 Default page displays the login component

The application SHALL serve the default page at `/` with HTTP status 200 and
show the login form inside the `link-up-login` component in a real browser.
The form must be visible after its markup loads, not merely present as an empty
custom element. Disabled controls are permitted in the current placeholder.

#### Scenario: Default page loads with its login component

- **GIVEN** the built application host is running
- **WHEN** a visitor opens `/` in a fresh browser context
- **THEN** the page response has HTTP status 200
- **AND** the login form inside `link-up-login` becomes visible

## Verification

Implemented baseline. Executable acceptance test:
[test/acceptance/default-page.acceptance.js](../../../test/acceptance/default-page.acceptance.js).
Run `bun run acceptance`. The test does not fill, submit, or validate the form.
This baseline is not a completion claim for any beta-demo story.
