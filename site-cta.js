(function(){
  var config = window.GLPZY_SITE_CONFIG || {};
  var script = document.currentScript || document.querySelector('script[src*="site-cta.js"]');
  var root = script ? new URL('.', script.src) : new URL('./', window.location.href);

  function asset(path){ return new URL(path, root).href; }

  var headerBadgeSrc = asset('assets/app-store-badge-white.svg');
  var footerBadgeSrc = asset('assets/app-store-badge-black.svg');

  function isLiveUrl(value){
    return typeof value === 'string' && value.trim() !== '' && value.indexOf('__') === -1;
  }

  function campaignUrl(key){
    var campaigns = config.appStoreCampaigns || {};
    return campaigns[key] || campaigns.siteDefault || config.appStoreUrl || '';
  }

  function appStoreUrlFor(anchorOrKey){
    var key = typeof anchorOrKey === 'string'
      ? anchorOrKey
      : anchorOrKey && anchorOrKey.getAttribute('data-app-store-campaign');

    return campaignUrl(key || 'siteDefault');
  }

  function badgeSrcFor(anchor){
    var theme = (anchor && anchor.getAttribute('data-badge-theme') || '').toLowerCase();
    return theme === 'light' ? headerBadgeSrc : footerBadgeSrc;
  }

  function badgeAriaLabel(){
    return 'Download OneGLP on the App Store';
  }

  function badgeImgAlt(){
    return 'Download on the App Store';
  }

  function valueAt(rootObject, path){
    return String(path || '').split('.').reduce(function(value, part){
      if(value == null || part === '') return value;
      return value[part];
    }, rootObject);
  }

  function applyConfiguredCopy(){
    document.querySelectorAll('[data-claim-copy]').forEach(function(element){
      var value = valueAt(config.productClaims || {}, element.getAttribute('data-claim-copy'));
      if(typeof value === 'string') element.textContent = value;
    });
  }

  function buildBadge(campaignKey, extraClass, badgeSrc){
    var anchor = document.createElement('a');
    anchor.href = appStoreUrlFor(campaignKey);
    anchor.setAttribute('aria-label', badgeAriaLabel());
    anchor.className = extraClass ? 'app-store-badge ' + extraClass : 'app-store-badge';

    var image = document.createElement('img');
    image.src = badgeSrc;
    image.alt = badgeImgAlt();
    image.width = 180;
    image.height = 60;
    image.loading = 'lazy';
    anchor.appendChild(image);
    return anchor;
  }

  function hydrate(anchor, extraClass, badgeSrc){
    if(!anchor || !isLiveUrl(config.appStoreUrl)){
      if(anchor) anchor.hidden = true;
      return;
    }

    anchor.href = appStoreUrlFor(anchor);
    anchor.setAttribute('aria-label', anchor.getAttribute('aria-label') || badgeAriaLabel());

    if(anchor.getAttribute('data-app-store-style') === 'text'){
      anchor.hidden = false;
      return;
    }

    anchor.classList.remove('button', 'button-primary', 'button-secondary');
    anchor.classList.add('app-store-badge');
    if(extraClass) anchor.classList.add(extraClass);
    anchor.innerHTML = '';

    var image = document.createElement('img');
    image.src = badgeSrc;
    image.alt = badgeImgAlt();
    image.width = 180;
    image.height = 60;
    image.loading = 'lazy';
    anchor.appendChild(image);
    anchor.hidden = false;
  }

  function hydrateAllBadges(){
    if(!isLiveUrl(config.appStoreUrl)) return;
    document.querySelectorAll('a[data-app-store-link]').forEach(function(anchor){
      hydrate(anchor, '', badgeSrcFor(anchor));
    });
  }

  function ensureHeaderBadge(){
    if(!isLiveUrl(config.appStoreUrl)) return;
    document.querySelectorAll('.topbar').forEach(function(topbar){
      if(topbar.querySelector('.header-store-cta')) return;
      topbar.appendChild(buildBadge('siteDefault', 'header-store-cta', headerBadgeSrc));
    });
  }

  function ensureFooterBadge(){
    if(!isLiveUrl(config.appStoreUrl)) return;
    document.querySelectorAll('.footer-card').forEach(function(card){
      if(card.querySelector('.footer-store-cta')) return;
      var target = card.querySelector('.footer-grid > div:last-child') || card;
      var wrapper = document.createElement('div');
      wrapper.className = 'footer-store-row';
      wrapper.appendChild(buildBadge('siteDefault', 'footer-store-cta', footerBadgeSrc));
      target.appendChild(wrapper);
    });
  }

  function bindMobileBadgeVisibility(anchor){
    var footer = document.querySelector('.footer-card');
    if(!anchor || !footer) return;

    function setSuppressed(value){
      document.body.classList.toggle('mobile-cta-suppressed', value);
    }

    function update(){
      var rect = footer.getBoundingClientRect();
      setSuppressed(rect.top < window.innerHeight && rect.bottom > 0);
    }

    if('IntersectionObserver' in window){
      var observer = new IntersectionObserver(function(entries){
        setSuppressed(entries.some(function(entry){
          return entry.isIntersecting;
        }));
      }, { threshold: 0.08 });

      observer.observe(footer);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  function ensureMobileBadge(){
    if(!isLiveUrl(config.appStoreUrl) || document.querySelector('.mobile-store-cta')) return;
    var badge = document.body.appendChild(buildBadge('siteDefault', 'mobile-store-cta', headerBadgeSrc));
    bindMobileBadgeVisibility(badge);
    function update(){
      var hero = document.querySelector('.hero');
      var rect = hero && hero.getBoundingClientRect();
      var heroVisible = rect && rect.bottom > 0 && rect.top < window.innerHeight;
      document.body.classList.toggle('mobile-cta-hero-visible', Boolean(heroVisible));
      badge.hidden = Boolean(heroVisible);
      if(!badge.hidden) badge.hidden = overlapsContent(badge);
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  function overlapsContent(cta){
    var rect = cta.getBoundingClientRect();
    return Array.from(document.querySelectorAll('h1, h2, h3, h4, p, li, td, th, img, a, button, input, select, textarea'))
      .some(function(element){
        if(cta.contains(element) || element.hidden) return false;
        var style = window.getComputedStyle(element);
        if(style.display === 'none' || style.visibility === 'hidden') return false;
        var other = element.getBoundingClientRect();
        return other.width > 0 && other.height > 0 && other.bottom > rect.top && other.top < rect.bottom && other.right > rect.left && other.left < rect.right;
      });
  }

  function bind(container){
    var appStoreAnchor = container.querySelector('[data-app-store-link]');
    var testFlightAnchor = container.querySelector('[data-testflight-link]');
    var note = container.querySelector('[data-cta-note]');
    var liveCount = 0;

    if(appStoreAnchor){
      if(isLiveUrl(config.appStoreUrl)){
        hydrate(appStoreAnchor, '', badgeSrcFor(appStoreAnchor));
        liveCount++;
      } else {
        appStoreAnchor.hidden = true;
      }
    }

    if(testFlightAnchor){
      if(isLiveUrl(config.testFlightUrl)){
        testFlightAnchor.href = config.testFlightUrl;
        liveCount++;
      } else {
        testFlightAnchor.hidden = true;
      }
    }

    if(note) note.textContent = liveCount > 1 ? 'Choose the current route that suits you.' : '';
  }

  function init(){
    applyConfiguredCopy();
    hydrateAllBadges();
    ensureHeaderBadge();
    ensureFooterBadge();
    ensureMobileBadge();
    document.querySelectorAll('[data-site-cta]').forEach(bind);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
