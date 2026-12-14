Feature: Keep control of my saved profile and conversations
  Scenario Outline: Save and edit my profile on this device
    Given <storage> is available in my browser
    When I create a profile with a display name and bio
    Then the profile is private and excluded from shared search
    When I edit the text, save, and reload the app
    Then I can open the same profile with the edited text
    And an older shared copy does not replace my saved edits

    Examples:
      | storage                                  |
      | the primary persistent storage           |
      | a supported fallback for primary storage |

  Scenario: Protect saved private data
    Given my profile and conversation history are saved on my device
    When someone without the required encryption keys tries to read that saved data
    Then they cannot read my private profile text or messages
    And does not present disposable cached data as a recovered owner record
