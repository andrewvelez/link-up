<!--
+++
title = "Link-Up Cucumber Features"
author = "Andrew Velez"
description = "Catalogue of user-facing requirements expressed as Gherkin scenarios."
status = "draft"
type = "requirements"
derived_from = "DESIGN.md"
executable = false
+++
-->

# Link-Up Cucumber Features

## Notes

This catalogue describes the user-facing requirements in [DESIGN.md](DESIGN.md). One developer is building Link-Up with no fixed release date. Unless a scenario says otherwise, the user is signed in, has unlocked their local data, and has network access.

The product owner should verify the following on physical iOS and Android phones.
  - Confirm that encrypted data survives a reload.
  - Test Passport.js sign-in with the Bun server.
  - Choose a message transport and verify delivery between two phones.
  - Resolve GPS coordinates to a geocell and IP addresses to a city at near-zero cost.
  - Confirm that each record has an owner and a version and that late deliveries
    cannot restore deleted records.

## Features

```gherkin
Feature: 1 — Explore the public demo
  Scenario: Explore without signing in
    Given I have not signed in
    When I open "/"
    And I choose Explore
    Then I can browse synthetic profiles
    And the demo does not imply that real people are present

  Scenario: Choose how to view the demo
    Given I am browsing synthetic profiles
    When I choose Grid and select an available column count
    Then the grid uses that column count
    When I choose Map
    Then I see the illustrative map
```

```gherkin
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
```

```gherkin
Feature: 3 — Keep my profile on my device
  Scenario: Save and edit a private profile
    When I create a profile with a display name, bio and photo
    Then it is private and excluded from discovery
    When I edit it, save, and reload
    Then I see my edited text

  Scenario: Protect saved data
    When someone without my keys reads the stored data
    Then they cannot read my private profile or messages

  Scenario: Explain unavailable storage or keys
    Given my storage or keys are unavailable
    When I open the app
    Then I am told what is wrong and what recovery is possible
    And cached data is not presented as my saved data
```

```gherkin
Feature: 4 — Choose whether others can discover me
  Scenario: Publish only what I permit
    When I opt into publication and choose what to share
    Then intended recipients receive only that summary
    And it does not grant access to my full profile

  Scenario: Show publication that is still pending
    Given my profile is published
    When I save an edit that has not been delivered
    Then the app shows it as saved and awaiting delivery

  Scenario: Withdraw my profile
    Given my profile is published
    When I stop publication and the withdrawal is delivered
    Then others no longer see me in discovery
    And an older update cannot make me visible again
```

```gherkin
Feature: 5 — Control how precisely I am located
  Scenario: Start at city level before registering
    Given I have not registered
    When the app estimates my location from my IP address
    Then it places me no more precisely than my city

  Scenario: Be guided to use device location
    When I register
    Then I am gently invited to enable device location

  Scenario: Default to a geocell after registering
    Given I have enabled device location and chosen no other level
    When others discover my profile
    Then they learn my location only to the default geocell level
    And my exact coordinates are not shared

  Scenario: Choose city level
    When I choose city-level disclosure
    Then nothing shared afterwards reveals a smaller area

  Scenario: Device location is denied
    When I deny device location
    Then I am placed at city level
    And I can still use my profile and browse nearby

  Scenario: Location cannot be resolved
    When neither my geocell nor my city can be determined reliably
    Then my location is set to the determined city via the IP address.
```

```gherkin
Feature: 6 — See people nearby
  Scenario: Browse and open a nearby profile
    Given Alice has published a profile near me
    When I open nearby profiles
    Then I see Alice's photo and summary
    And I can open it

  Scenario: Nobody is nearby
    Given no visible profiles are in my area
    When I open nearby profiles
    Then I see an empty state

  Scenario: Discovery fails
    When nearby profiles cannot be loaded
    Then I see a failure state, not an empty one

  Scenario: Remove stale profiles
    Given Alice's published profile has expired
    When I open nearby profiles
    Then Alice is not shown
```

```gherkin
Feature: 7 — Share my profile photo
  Scenario: Share a photo only by choice
    Given I added a photo to my private profile
    When I publish without approving the photo
    Then recipients do not receive it
    When I approve a version of the photo for discovery
    Then recipients receive only that version
```

```gherkin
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
```

```gherkin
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
```

```gherkin
Feature: 10 — Block a person
  Scenario: Block Bob
    When I block Bob
    Then he is removed from my discovery results
    And he cannot send me messages or open my full profile
    And he remains blocked after I reload
```

```gherkin
Feature: 11 — Report abuse
  Scenario: Report with consented evidence
    When I report Bob
    Then only the evidence I approve is sent
    And I am told that the report was received

  Scenario: Report a message that was deleted
    Given Bob deleted an abusive message within the retention period
    When I report him
    Then I can include that message as evidence

  Scenario: Remove an abusive profile
    Given a moderator has removed Bob
    When my app next receives updates
    Then Bob is no longer shown and cannot message me
```

```gherkin
Feature: 12 — Delete my account
  Scenario: Delete
    When I confirm account deletion
    Then my profile and conversations are deleted from devices and servers
    And offline devices apply the deletion when they reconnect
    And I am told about anything the law requires to be kept
```

```gherkin
Feature: 13 — Minimal message notifications
  Scenario: Be told about a new message
    Given notifications are permitted and can be received
    When an unblocked person messages me
    Then I am told that I have a new message

  Scenario: Notifications cannot be used
    When notifications are denied or unsupported
    Then the app tells me which
```

```gherkin
Feature: 14 — Handle network loss
  Scenario: Sustained loss
    When sustained network loss is detected
    Then "The app is offline." covers the current page
    And interaction is blocked

  Scenario: Brief interruption
    When the connection returns before the loss counts as sustained
    Then no overlay is shown

  Scenario: Reconnection
    Given the offline overlay is shown
    When connectivity returns
    Then the overlay disappears
    And publication, discovery and conversations resume
```

```gherkin
Feature: 15 — Keep my data through updates
  Scenario Outline: Update the app
    Given I have a saved profile and conversations
    When an update <result>
    Then my data remains recoverable

    Examples:
      | result         |
      | completes      |
      | fails          |
      | is interrupted |
```

```gherkin
Feature: 16 — Search and broaden discovery
  Scenario: Search profile text
    When I search for text in a display name or bio
    Then matching visible profiles are shown
    And coverage and freshness are indicated

  Scenario: Sparse area
    Given my area has too few active profiles
    When I browse nearby
    Then discovery broadens without reducing anyone's location privacy

  Scenario: I move
    When I move to another discovery area
    Then nearby results reflect the new area
```

```gherkin
Feature: 17 — Share more when I choose
  Scenario: Precise location
    When I explicitly choose precise disclosure
    Then later sharing is no more precise than I permit
    When I return to the default level
    Then later sharing is no more precise than that level

  Scenario: Full profile by permission
    Given Alice has not permitted me to see her full profile
    When I open it
    Then her details are withheld

  Scenario: Owner cannot be reached
    Given Alice has permitted me
    And her device cannot be reached
    When I open her full profile
    Then it is shown as "unavailable"
```

```gherkin
Feature: 18 — End-to-end encrypted messages
  Scenario: Services cannot read messages
    When a service carries or stores my message
    Then it cannot read the content
```
