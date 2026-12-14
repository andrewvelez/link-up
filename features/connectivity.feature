Feature: Understand that network access is required
  Scenario Outline: Block interaction during sustained network loss
    Given the app's interface has previously been cached
    When sustained network loss is detected <time>
    Then the current page stays visible beneath a shading overlay
    And the overlay states "The app is offline."
    And all app interaction is blocked, including local search and conversations

    Examples:
      | time                     |
      | at startup               |
      | while I am using the app |

  Scenario: Tolerate a brief interruption
    Given I am using the app online
    When a connection interruption ends before it is considered sustained
    Then the blocking offline overlay is not shown

  Scenario: Resume after reconnection
    Given sustained network loss has blocked interaction
    When connectivity returns
    Then the overlay disappears and I can use the same page
    And profile online, nearby discovery, and conversations reconnect automatically
    And my saved profile and conversations are preserved
