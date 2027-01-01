# @author Andrew Velez

Feature: 8 — Exchange free private text messages
  Scenario: Send a message
    Given Alice and I have not blocked each other
    When I open her summary and send a text message
    Then Alice receives it at no charge
    And it is protected in transit

  Scenario: Reopen a conversation
    Given I have exchanged messages with Alice
    When I reload and unlock
    Then I see the history and delivery status

  Scenario: Recipient is away
    Given Alice cannot be reached
    When I send her a message
    Then it is shown as not yet delivered
    And it is delivered once delivery becomes possible

  Scenario Outline: Retry without duplicates
    Given my message has not been delivered
    When <action>
    Then it is retried
    And each of us sees it once

    Examples:
      | action                 |
      | I choose retry         |
      | connectivity returns   |
      | I reload and reconnect |

  Scenario: Messages arrive late or out of order
    When Alice's messages arrive repeatedly or out of order
    Then each is kept once in a consistent order
