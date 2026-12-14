import { Given, When, Then } from '@cucumber/cucumber';

Given(/^notifications are (supported and permitted|denied by platform permission|unsupported on this platform)$/, function (availability) {
  return 'pending';
});

When('I check whether I can receive message notifications', function () {
  return 'pending';
});

Then(/^the app shows (that notifications are available|that permission is denied|that notifications are unsupported)$/, function (state) {
  return 'pending';
});

Given('notifications are permitted and the browser or PWA can receive them', function () {
  return 'pending';
});

Given('I have chosen what private content to show in notifications', function () {
  return 'pending';
});

When('I receive a message from someone I have not blocked', function () {
  return 'pending';
});

Then('the notification shows only the private content I allow', function () {
  return 'pending';
});
