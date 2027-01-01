# @author Andrew Velez

Feature: 1 — Explore the public demo
  Scenario: Explore without signing in
    Given I have not signed in
    When I open "/"
    And I choose Explore
    Then I can browse synthetic profiles
    And the demo does not imply that real people are present

  Scenario: Choose how to view the demo
    Given I am browsing synthetic profiles
    When I choose Grid and select an available column count
    Then the grid uses that column count
    When I choose Map
    Then I see the illustrative map
