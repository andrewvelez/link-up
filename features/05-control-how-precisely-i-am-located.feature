# @author Andrew Velez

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
