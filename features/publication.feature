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
