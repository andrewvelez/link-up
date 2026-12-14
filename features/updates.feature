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
