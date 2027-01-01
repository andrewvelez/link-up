# @author Andrew Velez

Feature: 10 — Block a person
  Scenario: Block Bob
    When I block Bob
    Then he is removed from my discovery results
    And he cannot send me messages or open my full profile
    And he remains blocked after I reload
