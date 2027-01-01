# @author Andrew Velez

Feature: 3 — Keep my profile on my device
  Scenario: Save and edit a private profile
    When I create a profile with a display name, bio and photo
    Then it is private and excluded from discovery
    When I edit it, save, and reload
    Then I see my edited text

  Scenario: Protect saved data
    When someone without my keys reads the stored data
    Then they cannot read my private profile or messages

  Scenario: Explain unavailable storage or keys
    Given my storage or keys are unavailable
    When I open the app
    Then I am told what is wrong and what recovery is possible
    And cached data is not presented as my saved data
