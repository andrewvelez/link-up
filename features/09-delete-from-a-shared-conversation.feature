# @author Andrew Velez

Feature: 9 — Delete from a shared conversation
  Scenario Outline: Either participant deletes
    Given Alice and I share a conversation
    When either of us deletes <item>
    Then it is removed for both of us
    And a late or repeated delivery does not restore it

    Examples:
      | item              |
      | a message         |
      | the conversation  |

  Scenario: The other person is offline
    Given Alice is offline
    When I delete a message
    Then it is removed from her device when she reconnects
