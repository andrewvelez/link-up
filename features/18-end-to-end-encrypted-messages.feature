# @author Andrew Velez

Feature: 18 — End-to-end encrypted messages
  Scenario: Services cannot read messages
    When a service carries or stores my message
    Then it cannot read the content
