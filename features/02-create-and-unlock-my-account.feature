# @author Andrew Velez

Feature: 2 — Create and unlock my account
  Scenario: Create an anonymous adult account
    Given I am in the United States
    And I confirm that I am 18 or older
    When I sign up through a supported identity provider
    Then I can create my profile without showing my real identity to others

  Scenario: Refuse an underage signup
    When I state that I am under 18
    Then no account is created

  Scenario: Unlock my saved data
    Given I have an account on this device
    When I reopen the app and unlock it
    Then I can see my saved data

  Scenario: Keep private features behind sign-in
    Given I have not signed in
    When I try to publish a profile or send a message
    Then access is denied
