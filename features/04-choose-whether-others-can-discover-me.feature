# @author Andrew Velez

Feature: 4 — Choose whether others can discover me
  Scenario: Publish only what I permit
    When I opt into publication and choose what to share
    Then intended recipients receive only that summary
    And it does not grant access to my full profile

  Scenario: Show publication that is still pending
    Given my profile is published
    When I save an edit that has not been delivered
    Then the app shows it as saved and awaiting delivery

  Scenario: Withdraw my profile
    Given my profile is published
    When I stop publication and the withdrawal is delivered
    Then others no longer see me in discovery
    And an older update cannot make me visible again
