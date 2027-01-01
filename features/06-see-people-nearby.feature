# @author Andrew Velez

Feature: 6 — See people nearby
  Scenario: Browse and open a nearby profile
    Given Alice has published a profile near me
    When I open nearby profiles
    Then I see Alice's photo and summary
    And I can open it

  Scenario: Nobody is nearby
    Given no visible profiles are in my area
    When I open nearby profiles
    Then I see an empty state

  Scenario: Discovery fails
    When nearby profiles cannot be loaded
    Then I see a failure state, not an empty one

  Scenario: Remove stale profiles
    Given Alice's published profile has expired
    When I open nearby profiles
    Then Alice is not shown
