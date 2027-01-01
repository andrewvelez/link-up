# @author Andrew Velez

Feature: 12 — Delete my account
  Scenario: Delete
    When I confirm account deletion
    Then my profile and conversations are deleted from devices and servers
    And offline devices apply the deletion when they reconnect
    And I am told about anything the law requires to be kept
