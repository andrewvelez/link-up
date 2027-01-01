# @author Andrew Velez

Feature: 11 — Report abuse
  Scenario: Report with consented evidence
    When I report Bob
    Then only the evidence I approve is sent
    And I am told that the report was received

  Scenario: Report a message that was deleted
    Given Bob deleted an abusive message within the retention period
    When I report him
    Then I can include that message as evidence

  Scenario: Remove an abusive profile
    Given a moderator has removed Bob
    When my app next receives updates
    Then Bob is no longer shown and cannot message me
