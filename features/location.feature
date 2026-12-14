Feature: Control how precisely others can locate me
  Scenario: Share only my coarse geocell by default
    Given I have not chosen precise location disclosure
    When others discover my profile
    Then they cannot infer an area smaller than my permitted coarse geocell disclosure
    And that limit applies to maps, labels, discovery membership, and result ordering
    And shared data and supporting services do not expose my private exact coordinates

  Scenario: Change the precision I permit
    Given I use coarse geocell disclosure
    When I explicitly choose precise geocell disclosure
    Then subsequent sharing reveals no more precision than I permit
    When I choose coarse geocell disclosure again
    Then subsequent sharing returns to coarse geocell privacy

  Scenario: Avoid revealing a finer position when locality is uncertain
    Given my permitted locality cannot be resolved reliably
    When the app would display or share my locality
    Then the app may substitute a coarse city-level position
