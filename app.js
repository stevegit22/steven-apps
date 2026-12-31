(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function prefersReducedMotion() {
    return reduceMotionQuery.matches;
  }

  function readMotionFactor() {
    var value = parseFloat(getComputedStyle(root).getPropertyValue("--site-motion"));
    return isNaN(value) ? 1 : value;
  }

  /* ---------- Footer year ---------- */

  $$("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Scroll progress + project morph ---------- */

var scrollProgress = $(".scroll-progress");
var morphProjects = $$(".project");
var morphActive = false;

function clearMorphVars(el) {
  [
    "--vis-x",
    "--vis-rot",
    "--vis-tilt",
    "--vis-scale",
    "--vis-opacity",
    "--vis-radius-extra",
    "--copy-x",
    "--copy-opacity"
  ].forEach(function (name) {
    el.style.removeProperty(name);
  });
}

function updateMorph() {
  if (!morphProjects.length) return;

  var enabled =
    window.innerWidth > 980 &&
    !prefersReducedMotion() &&
    readMotionFactor() > 0;

  if (!enabled) {
    if (morphActive) {
      morphProjects.forEach(clearMorphVars);
      morphActive = false;
    }
    return;
  }

  morphActive = true;
  var vh = window.innerHeight || 1;

  morphProjects.forEach(function (project, index) {
    var rect = project.getBoundingClientRect();
    var progress = (vh - rect.top) / (vh * 0.64);
    progress = Math.min(1, Math.max(0, progress));
    var eased = 1 - Math.pow(1 - progress, 3);
    var away = 1 - eased;
    var dir = index % 2 === 0 ? 1 : -1;

    project.style.setProperty("--vis-x", (away * dir * 72).toFixed(1) + "px");
    project.style.setProperty("--vis-rot", (away * dir * 11).toFixed(2) + "deg");
    project.style.setProperty("--vis-tilt", (away * dir * 1.6).toFixed(2) + "deg");
    project.style.setProperty("--vis-scale", (0.86 + eased * 0.14).toFixed(3));
    project.style.setProperty("--vis-opacity", (0.35 + eased * 0.65).toFixed(3));
    project.style.setProperty("--vis-radius-extra", (away * 24).toFixed(1) + "px");
    project.style.setProperty("--copy-x", (away * dir * -48).toFixed(1) + "px");
    project.style.setProperty("--copy-opacity", (0.32 + eased * 0.68).toFixed(3));
  });
}

/* ---------- Header scroll state + scrollspy ---------- */

  var header = $(".site-header");
  var navLinks = $$(".desktop-nav a[href^='#']");
  var sections = navLinks
    .map(function (link) {
      return document.getElementById(link.getAttribute("href").slice(1));
    })
    .filter(Boolean);

  var scrollTicking = false;

  function updateOnScroll() {
    scrollTicking = false;

    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 12);
    }

    if (scrollProgress) {
      var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      scrollProgress.style.setProperty("--scroll-progress", ratio.toFixed(4));
    }

    updateMorph();

    var activeId = "";
    var marker = window.innerHeight * 0.38;
    var atBottom =
      window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 4;

    if (atBottom && sections.length) {
      activeId = sections[sections.length - 1].id;
    } else {
      sections.forEach(function (section) {
        if (section.getBoundingClientRect().top <= marker) {
          activeId = section.id;
        }
      });
    }

    navLinks.forEach(function (link) {
      var isCurrent = link.getAttribute("href") === "#" + activeId;
      link.classList.toggle("is-current", isCurrent);
      if (isCurrent) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function requestScrollUpdate() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  updateOnScroll();

  /* ---------- Mobile navigation ---------- */

  var menuToggle = $(".menu-toggle");
  var mobileMenu = $("#mobile-menu");

  function setMenu(open) {
    if (!menuToggle || !mobileMenu) return;

    mobileMenu.hidden = !open;
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    menuToggle.setAttribute(
      "aria-label",
      open ? "Close navigation menu" : "Open navigation menu"
    );
  }

  function isMenuOpen() {
    return !!(mobileMenu && !mobileMenu.hidden);
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      setMenu(!isMenuOpen());
    });

    $$("a", mobileMenu).forEach(function (link) {
      link.addEventListener("click", function () {
        setMenu(false);
      });
    });

    document.addEventListener("click", function (event) {
      if (!isMenuOpen()) return;
      if (event.target.closest("#mobile-menu") || event.target.closest(".menu-toggle")) {
        return;
      }
      setMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isMenuOpen()) {
        setMenu(false);
        menuToggle.focus();
      }
    });
  }

  /* ---------- Product deck tabs ---------- */

  var deckTabs = $$(".deck-tab");
  var deckSlides = $$(".deck-slide");
  var deckPanel = $("#deck-panel");
  var deckTitle = $("#deck-title");
  var deckIndex = $("#deck-index");
  var stageShell = $(".stage-shell");
  var deckProgress = $(".deck-progress");

  var currentTab = 0;
  var autoplayStopped = false;
  var autoplayTimer = null;
  var deckHovered = false;
  var deckFocused = false;
  var AUTOPLAY_DELAY = 5600;

  function slideIdForTab(tab) {
    return tab.id.replace(/^tab-/, "");
  }

  function activateTab(index, options) {
    if (!deckTabs.length) return;

    var opts = options || {};
    var count = deckTabs.length;
    var next = ((index % count) + count) % count;
    currentTab = next;

    deckTabs.forEach(function (tab, i) {
      var active = i === next;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });

    var activeTab = deckTabs[next];
    var activeSlideId = slideIdForTab(activeTab);

    deckSlides.forEach(function (slide) {
      var active = slide.getAttribute("data-slide") === activeSlideId;
      slide.hidden = !active;
      slide.classList.remove("is-active");
      if (active) {
        // Restart the entrance animation each time a slide becomes active.
        void slide.offsetWidth;
        slide.classList.add("is-active");
      }
    });

    if (deckPanel) {
      deckPanel.setAttribute("aria-labelledby", activeTab.id);
    }
    if (deckTitle && activeTab.dataset.name) {
      deckTitle.textContent = activeTab.dataset.name;
    }
    if (deckIndex) {
      deckIndex.textContent = String(next + 1).padStart(2, "0");
    }

    if (opts.focus) {
      activeTab.focus();
    }
    if (opts.user) {
      stopAutoplay();
    } else if (autoplayTimer !== null) {
      restartDeckProgress();
    }
  }

  function restartDeckProgress() {
    if (!deckProgress) return;
    deckProgress.classList.remove("is-running");
    void deckProgress.offsetWidth;
    deckProgress.classList.add("is-running");
  }

  function stopAutoplay() {
    autoplayStopped = true;
    if (autoplayTimer !== null) {
      window.clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
    if (deckProgress) {
      deckProgress.classList.remove("is-running");
    }
    if (stageShell) {
      stageShell.classList.remove("is-paused");
      stageShell.classList.add("is-stopped");
    }
  }

  function pauseDeck() {
    if (autoplayTimer !== null) {
      window.clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
    if (stageShell) {
      stageShell.classList.add("is-paused");
    }
  }

  function resumeDeck() {
    if (stageShell) {
      stageShell.classList.remove("is-paused");
    }
    if (!autoplayStopped && !document.hidden && !deckHovered && !deckFocused) {
      startAutoplay();
    }
  }

  function startAutoplay() {
    if (autoplayTimer !== null) {
      window.clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
    if (autoplayStopped || deckTabs.length < 2) {
      if (stageShell) stageShell.classList.add("is-stopped");
      return;
    }
    if (prefersReducedMotion() || readMotionFactor() <= 0) {
      if (stageShell) stageShell.classList.add("is-stopped");
      if (deckProgress) deckProgress.classList.remove("is-running");
      return;
    }

    if (stageShell) {
      stageShell.classList.remove("is-stopped");
    }
    restartDeckProgress();

    autoplayTimer = window.setInterval(function () {
      if (prefersReducedMotion() || readMotionFactor() <= 0) return;
      if (document.hidden || deckHovered || deckFocused) return;
      activateTab(currentTab + 1);
    }, AUTOPLAY_DELAY);
  }

  if (deckTabs.length) {
    deckTabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        activateTab(index, { user: true });
      });
    });

    var tablist = $(".deck-tabs");
    if (tablist) {
      tablist.addEventListener("keydown", function (event) {
        var key = event.key;
        var next = null;

        if (key === "ArrowRight" || key === "ArrowDown") {
          next = currentTab + 1;
        } else if (key === "ArrowLeft" || key === "ArrowUp") {
          next = currentTab - 1;
        } else if (key === "Home") {
          next = 0;
        } else if (key === "End") {
          next = deckTabs.length - 1;
        }

        if (next === null) return;
        event.preventDefault();
        activateTab(next, { focus: true, user: true });
      });
    }

    if (stageShell) {
      stageShell.addEventListener("pointerenter", function () {
        deckHovered = true;
        if (!autoplayStopped) pauseDeck();
      });
      stageShell.addEventListener("pointerleave", function () {
        deckHovered = false;
        resumeDeck();
      });
      stageShell.addEventListener("focusin", function () {
        deckFocused = true;
        if (!autoplayStopped) pauseDeck();
      });
      stageShell.addEventListener("focusout", function (event) {
        if (!stageShell.contains(event.relatedTarget)) {
          deckFocused = false;
          resumeDeck();
        }
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        pauseDeck();
      } else {
        resumeDeck();
      }
    });

    startAutoplay();
  }

  /* ---------- Scroll reveal ---------- */

  var revealEls = $$(".reveal");

  if (revealEls.length) {
    var revealAll = function () {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    };

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      revealAll();
    } else {
      var revealObserver = new IntersectionObserver(
        function (entries, observer) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
      );

      revealEls.forEach(function (el) {
        revealObserver.observe(el);
      });
    }
  }

  /* ---------- Hero pointer spotlight ---------- */

  var hero = $(".hero");
  var spotlight = $(".hero-spotlight");

  if (hero && spotlight && !prefersReducedMotion()) {
    var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    var spotlightFrame = null;
    var lastPointer = null;

    var paintSpotlight = function () {
      spotlightFrame = null;
      if (!lastPointer) return;
      var rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = ((lastPointer.clientX - rect.left) / rect.width) * 100;
      var y = ((lastPointer.clientY - rect.top) / rect.height) * 100;
      spotlight.style.setProperty("--mx", x.toFixed(2) + "%");
      spotlight.style.setProperty("--my", y.toFixed(2) + "%");
    };

    hero.addEventListener("pointermove", function (event) {
      if (!finePointer.matches) return;
      lastPointer = event;
      if (spotlightFrame === null) {
        spotlightFrame = window.requestAnimationFrame(paintSpotlight);
      }
    });

    hero.addEventListener("pointerleave", function () {
      lastPointer = null;
      spotlight.style.removeProperty("--mx");
      spotlight.style.removeProperty("--my");
    });
  }

  /* ---------- Pointer tilt + glare ---------- */

var tiltEls = $$("[data-tilt]");
var tiltPointer = window.matchMedia("(hover: hover) and (pointer: fine)");

if (tiltEls.length && tiltPointer.matches && !prefersReducedMotion()) {
  tiltEls.forEach(function (el) {
    var strength = parseFloat(el.getAttribute("data-tilt")) || 6;
    var tiltFrame = null;
    var lastTiltEvent = null;

    function resetTilt() {
      lastTiltEvent = null;
      el.classList.remove("is-tilting");
      el.style.removeProperty("--tilt-x");
      el.style.removeProperty("--tilt-y");
      el.style.removeProperty("--glare-x");
      el.style.removeProperty("--glare-y");
    }

    function paintTilt() {
      tiltFrame = null;
      if (!lastTiltEvent) return;
      if (prefersReducedMotion() || readMotionFactor() <= 0) {
        resetTilt();
        return;
      }
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = (lastTiltEvent.clientX - rect.left) / rect.width - 0.5;
      var py = (lastTiltEvent.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty("--tilt-y", (px * strength).toFixed(2) + "deg");
      el.style.setProperty("--tilt-x", (-py * strength).toFixed(2) + "deg");
      el.style.setProperty("--glare-x", ((px + 0.5) * 100).toFixed(1) + "%");
      el.style.setProperty("--glare-y", ((py + 0.5) * 100).toFixed(1) + "%");
    }

    el.addEventListener("pointermove", function (event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      if (prefersReducedMotion() || readMotionFactor() <= 0) return;
      el.classList.add("is-tilting");
      lastTiltEvent = event;
      if (tiltFrame === null) {
        tiltFrame = window.requestAnimationFrame(paintTilt);
      }
    });

    el.addEventListener("pointerleave", resetTilt);
  });
}

/* ---------- Copy email ---------- */

  var copyStatus = $("#copy-status");
  var copyResetTimer = null;

  function legacyCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-9999px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);

    var copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (err) {
      copied = false;
    }

    document.body.removeChild(area);
    return copied;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function setCopyStatus(message) {
    if (!copyStatus) return;
    copyStatus.textContent = message;
    if (copyResetTimer !== null) {
      window.clearTimeout(copyResetTimer);
    }
    copyResetTimer = window.setTimeout(function () {
      copyStatus.textContent = "";
      copyResetTimer = null;
    }, 3200);
  }

  $$("[data-copy-email]").forEach(function (button) {
    button.addEventListener("click", function () {
      var email = button.getAttribute("data-copy-email");
      if (!email) return;

      copyText(email).then(function (ok) {
        if (ok) {
          setCopyStatus("Email copied — talk soon.");
        } else {
          setCopyStatus("Copy failed — email me at " + email);
        }
      });
    });
  });

  if (reduceMotionQuery.addEventListener) {
    reduceMotionQuery.addEventListener("change", function () {
      requestScrollUpdate();
      if (
        !prefersReducedMotion() &&
        deckTabs.length &&
        !autoplayStopped &&
        autoplayTimer === null &&
        readMotionFactor() > 0
      ) {
        resumeDeck();
      }
    });
  }

  /* ---------- Responsive housekeeping ---------- */

  var resizeFrame = null;
  window.addEventListener("resize", function () {
    if (resizeFrame !== null) return;
    resizeFrame = window.requestAnimationFrame(function () {
      resizeFrame = null;
      if (window.innerWidth > 860) {
        setMenu(false);
      }
      updateOnScroll();
    });
  });
})();
