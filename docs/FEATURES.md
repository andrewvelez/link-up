# Link-Up Cucumber Features

These features describe the user-facing requirements in [DESIGN.md](DESIGN.md),
including requirements not yet implemented. They omit proposed mechanisms,
undecided workflows, and out-of-scope capabilities. Each Gherkin block is a
separate feature; this Markdown catalogue is not itself an executable test suite.

Unless stated otherwise, the user is authenticated, has unlocked their local
data, and has network access. No authentication method, recovery procedure,
matching algorithm, or numeric timing threshold is specified here.

## 1. Access and browsing

Source: DESIGN.md §§1–2, 10.

```gherkin
Feature: Access Link-Up and explore the public demo
  Scenario: Explore without signing in
    Given I have not signed in
    When I open "/"
    Then I see the Default page with its disabled placeholder login
    When I choose Explore
    Then I can browse synthetic profiles on the Profiles page
    When I choose Sign in
    Then I return to the Default page

  Scenario: Choose how to view the demo
    Given I am browsing synthetic profiles
    When I choose Grid and select an available column count
    Then the grid uses that column count
    When I choose Map
    Then I see the illustrative map
    And the demo does not imply real people are present at those locations

  Scenario Outline: Use a modern browser
    Given I use a modern browser on a <device>
    When I open Link-Up
    Then I can use the app at that screen size without installing a separate runtime

    Examples:
      | device  |
      | mobile  |
      | desktop |

  Scenario: Launch an installed app
    Given my platform supports PWA installation
    When I install and launch Link-Up
    Then I reach the Default page at "/"

  Scenario Outline: Keep private features out of public demo access
    Given I have not signed in
    When I attempt <operation>
    Then access is denied

    Examples:
      | operation                      |
      | publishing a profile           |
      | reading private profile details |
      | sending a private message      |
```

## 2. My profile and private data

Source: DESIGN.md §§1, 3, 5, 8–9.

```gherkin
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

```

## 3. Profile Visibility


Source: DESIGN.md §§3, 10.

```gherkin
Feature: Choose what others can discover and view
  Scenario: Publish only the profile view I permit
    Given I have a private profile without a photo
    When I explicitly opt into profile online and choose what to share
    Then only the permitted profile view is published to intended recipients
    And unshared information is absent from the data those recipients receive
    And profile online alone does not grant access to my full profile

  Scenario: Distinguish a local save from profile online
    Given I have opted into profile online
    When I save an edit but it has not reached its recipients
    Then the app distinguishes my saved edit from profile online awaiting delivery

  Scenario: Withdraw a published profile
    Given others can discover my published profile view
    When I stop profile online and the withdrawal reaches them
    Then my profile view is excluded from their discovery and search results
    When an older profile online update arrives later
    Then it does not make my profile discoverable again

  Scenario Outline: View details only with the owner's permission
    Given Alice's profile is reachable
    And Alice <permission> me access to her full profile
    When I open her full profile
    Then her details are <outcome>

    Examples:
      | permission         | outcome  |
      | explicitly permits | shown    |
      | has not permitted  | withheld |

  Scenario: Distinguish an unreachable profile from being offline
    Given network access is available but Alice's device cannot be reached
    When I open her full profile
    Then its details are shown as "unavailable"
    And the rest of the app remains usable
```

## 4. Location privacy

Source: DESIGN.md §4.

```gherkin
Feature: Control how precisely others can locate me
  Scenario: Share only my coarse geocell by default
    Given I have not chosen precise location disclosure
    When others discover my profile
    Then they cannot infer an area smaller than my permitted coarse geocell disclosure
    And that limit applies to maps, labels, discovery membership, and result ordering
    And shared data and supporting services do not expose my private exact coordinates

  Scenario: Change the precision I permit
    Given I use coarse geocell disclosure
    When I explicitly choose precise geocell disclosure
    Then subsequent sharing reveals no more precision than I permit
    When I choose coarse geocell disclosure again
    Then subsequent sharing returns to coarse geocell privacy

  Scenario: Avoid revealing a finer position when locality is uncertain
    Given my permitted locality cannot be resolved reliably
    When the app would display or share my locality
    Then the app may substitute a coarse city-level position
```

## 5. Profile Search

Source: DESIGN.md §§3–6.

```gherkin
Feature: Find relevant profiles with understandable results

  Scenario: Broaden discovery in a sparse area
    Given my immediate area has too few visible active profiles
    When I explore nearby profiles
    Then discovery broadens through adjacent areas, neighborhood, city, and metro
    And each person's location privacy is preserved

  Scenario: Follow my movement
    Given I am browsing nearby profiles
    When I move to a different discovery area and my location updates
    Then nearby results update by an interval

  Scenario Outline: Search demo text without photos or a map
    Given synthetic profiles have saved display names and bios
    And they have no photos and map data is unavailable
    When I search for matching text in a profile's <field>
    Then the matching demo profile appears
    And results identify demo data without implying real presence or location
    And my unrelated private owner records are excluded

    Examples:
      | field        |
      | display name |
      | bio          |

  Scenario Outline: Explain the state of a search
    When my search is <condition>
    Then I see <state>

    Examples:
      | condition                                        | state                         |
      | still loading                                    | a loading state               |
      | complete with full coverage and no matches        | an empty-results state        |
      | unable to complete because of an error            | a failure state               |
      | missing data for part of the requested area       | an indication of missing coverage |

  Scenario Outline: Keep usable results while updates are unavailable
    Given usable results are already available
    When a background search-data update is <condition>
    Then I can continue searching the usable results while online
    And I can see their coverage and freshness
    And expired or withdrawn profiles remain excluded

    Examples:
      | condition |
      | loading   |
      | failed    |
      | unusable  |
```

## 6. Connectivity

Source: DESIGN.md §§1, 7–9.

```gherkin
Feature: Understand that network access is required
  Scenario Outline: Block interaction during sustained network loss
    Given the app's interface has previously been cached
    When sustained network loss is detected <time>
    Then the current page stays visible beneath a shading overlay
    And the overlay states "The app is offline."
    And all app interaction is blocked, including local search and conversations

    Examples:
      | time                     |
      | at startup               |
      | while I am using the app |

  Scenario: Tolerate a brief interruption
    Given I am using the app online
    When a connection interruption ends before it is considered sustained
    Then the blocking offline overlay is not shown

  Scenario: Resume after reconnection
    Given sustained network loss has blocked interaction
    When connectivity returns
    Then the overlay disappears and I can use the same page
    And profile online, nearby discovery, and conversations reconnect automatically
    And my saved profile and conversations are preserved
```

## 7. Private messaging

Source: DESIGN.md §§1, 9–10.

```gherkin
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
```

## 8. Notifications and safety

Source: DESIGN.md §§9–10.

```gherkin
Feature: Manage message notifications
  Scenario Outline: Show whether notifications are available
    Given notifications are <availability>
    When I check whether I can receive message notifications
    Then the app shows <state>

    Examples:
      | availability                    | state                               |
      | supported and permitted          | that notifications are available    |
      | denied by platform permission    | that permission is denied           |
      | unsupported on this platform     | that notifications are unsupported  |

  Scenario: Control private content in notifications
    Given notifications are permitted and the browser or PWA can receive them
    And I have chosen what private content to show in notifications
    When I receive a message from someone I have not blocked
    Then the notification shows only the private content I allow
```

```gherkin
Feature: Block unwanted contact and report abuse
  Scenario: Block a person across the app
    When I block Bob
    Then Bob no longer appears in my discovery or search results
    And Bob cannot access my private profile details or send me messages
    And I receive no notifications for Bob's messages
    When I reload the app and reopen my account
    Then Bob is still blocked

  Scenario: Choose what evidence to share in an abuse report
    When I submit an abuse report
    Then the report includes only evidence I agreed to share
```

## 9. Application updates

Source: DESIGN.md §12.

```gherkin
Feature: Preserve my data through application updates
  Scenario Outline: Keep saved data recoverable during an update
    Given my profile and conversations are saved on this device
    When an application update <outcome>
    Then my saved profile and conversations remain recoverable

    Examples:
      | outcome        |
      | completes      |
      | fails          |
      | is interrupted |
```
