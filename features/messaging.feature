Feature: Exchange free private one-to-one text messages
  Scenario: Send and reopen a private conversation
    Given Alice and I are permitted to communicate
    When I send Alice a text message
    Then it belongs to our private one-to-one conversation
    And people or services carrying the message cannot read its private content
    And neither of us is charged for messaging
    When I reload and reopen the conversation
    Then I can see my saved history and delivery status
    And send and retry controls are available

  Scenario Outline: Retry a message that could not be delivered
    Given a message I sent could not be delivered and is saved on my device
    When <action>
    Then the same message is retried when delivery is possible
    And its delivery status does not claim success before delivery
    And retrying does not create a duplicate conversation entry

    Examples:
      | action                                       |
      | I use the retry control while online         |
      | connectivity returns                         |
      | I reload, unlock my saved data, and reconnect |

  Scenario: Receive messages without duplicates despite delivery delays
    Given Alice has sent me several text messages
    When they arrive late, repeatedly, or out of order
    Then each message is retained once in our conversation history

  Scenario: Remove a shared conversation
    Given that all conversations are paired
    When either of the pair of users requests **their** message to be deleted
    Then message deletion happens for both parties.
