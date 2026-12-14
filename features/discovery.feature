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
