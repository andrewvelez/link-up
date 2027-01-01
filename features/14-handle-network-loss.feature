# @author Andrew Velez

Feature: 14 — Handle network loss
  Scenario: Sustained loss
    When sustained network loss is detected
    Then "The app is offline." covers the current page
    And interaction is blocked

  Scenario: Brief interruption
    When the connection returns before the loss counts as sustained
    Then no overlay is shown

  Scenario: Reconnection
    Given the offline overlay is shown
    When connectivity returns
    Then the overlay disappears
    And publication, discovery and conversations resume
