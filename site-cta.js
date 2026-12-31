/* On a phone, the header shows only the button for that phone's own store.
   Every store link is plain HTML in the page; nothing here is needed for them to work. */
(function () {
  'use strict';
  var agent = navigator.userAgent || '';
  var platform = /android/i.test(agent) ? 'android' : /iphone|ipad|ipod/i.test(agent) ? 'ios' : '';
  if (platform) document.documentElement.setAttribute('data-platform', platform);
})();
