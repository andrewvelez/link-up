# @author Andrew Velez

Feature: 16 — Search and broaden discovery
  Scenario: Search profile text
    When I search for text in a display name or bio
    Then matching visible profiles are shown
    And coverage and freshness are indicated

  Scenario: Sparse area
    Given my area has too few active profiles
    When I browse nearby
    Then discovery broadens without reducing anyone's location privacy

  Scenario: I move
    When I move to another discovery area
    Then nearby results reflect the new area
