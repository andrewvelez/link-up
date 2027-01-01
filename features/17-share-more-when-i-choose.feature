# @author Andrew Velez

Feature: 17 — Share more when I choose
  Scenario: Precise location
    When I explicitly choose precise disclosure
    Then later sharing is no more precise than I permit
    When I return to the default level
    Then later sharing is no more precise than that level

  Scenario: Full profile by permission
    Given Alice has not permitted me to see her full profile
    When I open it
    Then her details are withheld

  Scenario: Owner cannot be reached
    Given Alice has permitted me
    And her device cannot be reached
    When I open her full profile
    Then it is shown as "unavailable"
