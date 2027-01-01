# @author Andrew Velez

Feature: 15 — Keep my data through updates
  Scenario Outline: Update the app
    Given I have a saved profile and conversations
    When an update <result>
    Then my data remains recoverable

    Examples:
      | result         |
      | completes      |
      | fails          |
      | is interrupted |
