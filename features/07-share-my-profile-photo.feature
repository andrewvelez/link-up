# @author Andrew Velez

Feature: 7 — Share my profile photo
  Scenario: Share a photo only by choice
    Given I added a photo to my private profile
    When I publish without approving the photo
    Then recipients do not receive it
    When I approve a version of the photo for discovery
    Then recipients receive only that version
