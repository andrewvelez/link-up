Feature: Block unwanted contact and report abuse
  Scenario: Block a person across the app
    When I block Bob
    Then Bob no longer appears in my discovery or search results
    And Bob cannot access my private profile details or send me messages
    And I receive no notifications for Bob's messages
    When I reload the app and reopen my account
    Then Bob is still blocked

  Scenario: Choose what evidence to share in an abuse report
    When I submit an abuse report
    Then the report includes only evidence I agreed to share
