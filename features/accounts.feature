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
