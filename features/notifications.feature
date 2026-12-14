Feature: Manage message notifications
  Scenario Outline: Show whether notifications are available
    Given notifications are <availability>
    When I check whether I can receive message notifications
    Then the app shows <state>

    Examples:
      | availability                    | state                               |
      | supported and permitted          | that notifications are available    |
      | denied by platform permission    | that permission is denied           |
      | unsupported on this platform     | that notifications are unsupported  |

  Scenario: Control private content in notifications
    Given notifications are permitted and the browser or PWA can receive them
    And I have chosen what private content to show in notifications
    When I receive a message from someone I have not blocked
    Then the notification shows only the private content I allow
