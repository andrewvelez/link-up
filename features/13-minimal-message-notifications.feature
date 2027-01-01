# @author Andrew Velez

Feature: 13 — Minimal message notifications
  Scenario: Be told about a new message
    Given notifications are permitted and can be received
    When an unblocked person messages me
    Then I am told that I have a new message

  Scenario: Notifications cannot be used
    When notifications are denied or unsupported
    Then the app tells me which
