(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  /**
   * Returns true only for plain non-null objects.
   */
  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  /**
   * Safely converts any value to a trimmed display string.
   */
  function asText(value, fallback = "") {
    if (typeof value === "string") {
      return value.trim() || fallback;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    return fallback;
  }

  /**
   * Safely coerces a potential array to an array of plain objects.
   */
  function asObjectArray(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(isPlainObject);
  }

  /**
   * Validates photo src: allows safe relative paths (without protocol-relative //),
   * http(s) URLs, or raster base64 data URIs. Rejects javascript:, vbscript:,
   * data:text/html, data:image/svg+xml, etc.
   */
  function sanitizePhotoSrc(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return "";

    if (/^data:/i.test(trimmed)) {
      return /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(trimmed)
        ? trimmed
        : "";
    }

    if (trimmed.startsWith("//")) return "";

    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "https:" || parsed.protocol === "http:"
          ? parsed.href
          : "";
      } catch (_err) {
        return "";
      }
    }

    if (trimmed.includes("\\") || /^[^/]*:/.test(trimmed)) return "";
    return trimmed;
  }

  /**
   * Validates map URLs: strictly http:// or https://.
   */
  function sanitizeMapUrl(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed || !/^https?:/i.test(trimmed)) return "";
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:"
        ? parsed.href
        : "";
    } catch (_err) {
      return "";
    }
  }

  /**
   * Helper to create an HTML element with optional className and textContent.
   */
  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  /**
   * Builds a crisp inline SVG element for UI icons (never emojis).
   */
  function createSvgIcon(type) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (type === "camera") {
      svg.setAttribute("width", "36");
      svg.setAttribute("height", "36");
      svg.setAttribute("class", "photo-placeholder-icon");
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", "3");
      rect.setAttribute("y", "6");
      rect.setAttribute("width", "18");
      rect.setAttribute("height", "14");
      rect.setAttribute("rx", "3");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M8 6l1.5-2h5L16 6");
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "13");
      circle.setAttribute("r", "3.2");
      svg.append(rect, path, circle);
      return svg;
    }

    if (type === "external") {
      svg.setAttribute("width", "16");
      svg.setAttribute("height", "16");
      svg.setAttribute("class", "ui-icon");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M7 17L17 7M9 7h8v8");
      svg.append(path);
      return svg;
    }

    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("class", "ui-icon");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 1 1 13 0c0 5.2-6.5 11-6.5 11Z");
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "10");
    circle.setAttribute("r", "2.3");
    svg.append(path, circle);
    return svg;
  }

  /**
   * Resolves a dotted key path safely on an object.
   */
  function getPath(obj, path) {
    return path.split(".").reduce(function (acc, key) {
      return isPlainObject(acc) ? acc[key] : undefined;
    }, obj);
  }

  /**
   * Hydrates simple [data-bind] elements via textContent (never innerHTML).
   */
  function hydrateBoundText(data) {
    const boundNodes = document.querySelectorAll("[data-bind]");
    boundNodes.forEach(function (node) {
      const path = node.getAttribute("data-bind");
      if (!path) return;
      const raw = getPath(data, path);
      if (typeof raw === "string") {
        const cleaned = raw.trim();
        if (cleaned) {
          node.textContent = cleaned;
          node.hidden = false;
        } else if (
          path.endsWith(".landmark") ||
          path.endsWith(".parentsLine") ||
          path.endsWith(".contactNote") ||
          path.endsWith(".ceremonyTime") ||
          path.endsWith(".cakeCuttingTime")
        ) {
          node.textContent = "";
          node.hidden = true;
        }
      }
    });
  }

  /**
   * Renders optional map link or clean guest-facing message.
   */
  function renderMapSlot(slotKey, rawUrl, themeVariant) {
    const slot = document.querySelector('[data-map-slot="' + slotKey + '"]');
    if (!slot) return;
    slot.replaceChildren();

    const safeUrl = sanitizeMapUrl(rawUrl);
    if (safeUrl) {
      const anchor = createEl("a", "map-link-btn map-link-btn--" + themeVariant);
      anchor.href = safeUrl;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.append(createSvgIcon("pin"), createEl("span", "", "Open Directions"), createSvgIcon("external"));
      slot.append(anchor);
    } else {
      const pending = createEl("p", "map-pending-note", "Directions link to be shared");
      slot.append(pending);
    }
  }

  /**
   * Renders itinerary / activity lists safely.
   */
  function renderItineraryList(listId, items, blockSelector) {
    const list = document.getElementById(listId);
    const block = blockSelector ? document.querySelector(blockSelector) : null;
    if (!list) return;
    list.replaceChildren();

    const rows = asObjectArray(items);
    if (rows.length === 0) {
      if (block) block.hidden = true;
      return;
    }
    if (block) block.hidden = false;

    rows.forEach(function (item) {
      const li = createEl("li", "itinerary-item");
      const timeText = asText(item.time);
      const titleText = asText(item.title, "Celebration Moment");
      const detailText = asText(item.detail);

      if (timeText) {
        li.append(createEl("span", "itinerary-time", timeText));
      }
      li.append(createEl("h4", "itinerary-title", titleText));
      if (detailText) {
        li.append(createEl("p", "itinerary-detail", detailText));
      }
      list.append(li);
    });
  }

  /**
   * Renders baby girl's first-year milestone tiles.
   */
  function renderMilestones(items) {
    const grid = document.getElementById("birthday-milestones-grid");
    const block = document.querySelector('[data-block="birthday-milestones"]');
    if (!grid) return;
    grid.replaceChildren();

    const rows = asObjectArray(items);
    if (rows.length === 0) {
      if (block) block.hidden = true;
      return;
    }
    if (block) block.hidden = false;

    rows.forEach(function (item) {
      const tile = createEl("article", "milestone-tile");
      tile.append(
        createEl("p", "milestone-label", asText(item.label, "Milestone")),
        createEl("p", "milestone-value", asText(item.value, "Sweet memory"))
      );
      grid.append(tile);
    });
  }

  /**
   * Creates a styled placeholder frame (used when src is empty or fails to load).
   */
  function buildPhotoPlaceholder(titleText, subtitleText) {
    const placeholder = createEl("div", "photo-placeholder");
    placeholder.append(
      createSvgIcon("camera"),
      createEl("p", "photo-placeholder-title", titleText),
      createEl("p", "photo-placeholder-subtitle", subtitleText)
    );
    return placeholder;
  }

  /**
   * Renders photo gallery slots with safe URL checks & graceful onerror fallback.
   */
  function renderPhotoGallery(gridId, items, themeVariant, blockSelector) {
    const grid = document.getElementById(gridId);
    const block = blockSelector ? document.querySelector(blockSelector) : null;
    if (!grid) return;
    grid.replaceChildren();

    const rows = asObjectArray(items);
    if (rows.length === 0) {
      if (block) block.hidden = true;
      return;
    }
    if (block) block.hidden = false;

    rows.forEach(function (photo) {
      const figure = createEl("figure", "photo-card photo-card--" + themeVariant);
      const ratioClass = asText(photo.aspectRatio) === "3:4"
        ? "photo-frame--portrait"
        : "photo-frame--landscape";
      const frame = createEl("div", "photo-frame " + ratioClass);

      const altText = asText(
        photo.alt,
        themeVariant === "engagement" ? "Engagement Portrait Slot" : "Birthday Keepsake Slot"
      );
      const captionText = asText(photo.caption, "Celebration memory coming soon");
      const safeSrc = sanitizePhotoSrc(photo.src);

      if (safeSrc) {
        const img = createEl("img", "photo-img");
        img.src = safeSrc;
        img.alt = altText;
        img.loading = "lazy";
        img.addEventListener("error", function () {
          if (img.parentNode === frame) {
            frame.replaceChildren(buildPhotoPlaceholder(altText, captionText));
          }
        });
        frame.append(img);
      } else {
        frame.append(buildPhotoPlaceholder(altText, captionText));
      }

      figure.append(frame);
      if (captionText) {
        figure.append(createEl("figcaption", "photo-caption", captionText));
      }
      grid.append(figure);
    });
  }

  /**
   * Renders the unified chronological timeline with both color styling and text pills.
   */
  function renderSharedTimeline(items) {
    const list = document.getElementById("shared-timeline-list");
    const block = document.querySelector('[data-block="shared-timeline"]');
    if (!list) return;
    list.replaceChildren();

    const rows = asObjectArray(items);
    if (rows.length === 0) {
      if (block) block.hidden = true;
      return;
    }
    if (block) block.hidden = false;

    rows.forEach(function (item) {
      const rawOccasion = asText(item.occasion, "shared").toLowerCase();
      const occasion =
        rawOccasion === "engagement" || rawOccasion === "birthday"
          ? rawOccasion
          : "shared";

      const defaultLabel =
        occasion === "engagement"
          ? "Engagement"
          : occasion === "birthday"
            ? "1st Birthday"
            : "Together";
      const occasionLabel = asText(item.occasionLabel, defaultLabel);

      const li = createEl("li", "timeline-item timeline-item--" + occasion);
      const topRow = createEl("div", "timeline-item-top");
      const timeText = asText(item.time);
      if (timeText) {
        topRow.append(createEl("span", "timeline-time", timeText));
      }
      topRow.append(createEl("span", "occasion-pill occasion-pill--" + occasion, occasionLabel));

      li.append(topRow);
      li.append(createEl("h4", "timeline-title", asText(item.title, "Celebration Event")));

      const detailText = asText(item.detail);
      if (detailText) {
        li.append(createEl("p", "timeline-detail", detailText));
      }
      list.append(li);
    });
  }

  /**
   * Renders practical hospitality notes.
   */
  function renderPracticalNotes(items) {
    const list = document.getElementById("practical-notes-list");
    const block = document.querySelector('[data-block="practical-notes"]');
    if (!list) return;
    list.replaceChildren();

    const rows = asObjectArray(items);
    if (rows.length === 0) {
      if (block) block.hidden = true;
      return;
    }
    if (block) block.hidden = false;

    rows.forEach(function (note) {
      const wrapper = createEl("div", "practical-note-item");
      wrapper.append(
        createEl("dt", "practical-note-label", asText(note.label, "Note")),
        createEl("dd", "practical-note-value", asText(note.value, ""))
      );
      list.append(wrapper);
    });
  }

  /**
   * Dynamically syncs --header-height so anchored sections never tuck under sticky header.
   */
  function setupHeaderHeightSync() {
    const header = document.getElementById("site-header");
    if (!header) return;

    function syncHeight() {
      const rect = header.getBoundingClientRect();
      if (rect.height > 0) {
        document.documentElement.style.setProperty("--header-height", Math.ceil(rect.height) + "px");
      }
    }

    syncHeight();
    window.addEventListener("resize", syncHeight, { passive: true });
    window.addEventListener("load", syncHeight, { passive: true });

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(syncHeight);
      observer.observe(header);
    }
  }

  /**
   * Highlights the currently viewed celebration section in the sticky navigation bar.
   */
  function setupActiveNavTracking() {
    const navLinks = Array.from(document.querySelectorAll("[data-nav-target]"));
    if (navLinks.length === 0 || typeof IntersectionObserver !== "function") return;

    const sectionIds = ["engagement", "birthday", "details"];
    const sections = sectionIds
      .map(function (id) {
        return document.getElementById(id);
      })
      .filter(Boolean);

    function setActive(activeId) {
      navLinks.forEach(function (link) {
        const isMatch = link.getAttribute("data-nav-target") === activeId;
        link.classList.toggle("is-active", isMatch);
      });
    }

    navLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        const target = link.getAttribute("data-nav-target");
        if (target) setActive(target);
      });
    });

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-28% 0px -55% 0px",
        threshold: 0.01
      }
    );

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  /**
   * Entry point: validates window.INVITATION_DATA defensively and hydrates DOM.
   */
  function init() {
    setupHeaderHeightSync();
    setupActiveNavTracking();

    const notice = document.getElementById("data-fallback-notice");
    const rawData = window.INVITATION_DATA;

    if (!isPlainObject(rawData)) {
      if (notice) {
        notice.textContent =
          "Invitation details are currently being updated. Displaying default celebration preview.";
        notice.hidden = false;
      }
    }

    const source = isPlainObject(rawData) ? rawData : {};
    const meta = isPlainObject(source.meta) ? source.meta : {};
    const engagement = isPlainObject(source.engagement) ? source.engagement : {};
    const engagementVenue = isPlainObject(engagement.venue) ? engagement.venue : {};
    const birthday = isPlainObject(source.birthday) ? source.birthday : {};
    const birthdayVenue = isPlainObject(birthday.venue) ? birthday.venue : {};
    const sharedDetails = isPlainObject(source.sharedDetails) ? source.sharedDetails : {};
    const venueOverview = isPlainObject(sharedDetails.venueOverview)
      ? sharedDetails.venueOverview
      : {};
    const closing = isPlainObject(source.closing) ? source.closing : {};

    const safeData = {
      meta: meta,
      engagement: Object.assign({}, engagement, { venue: engagementVenue }),
      birthday: Object.assign({}, birthday, { venue: birthdayVenue }),
      sharedDetails: Object.assign({}, sharedDetails, { venueOverview: venueOverview }),
      closing: closing
    };

    const pageTitle = asText(meta.pageTitle);
    if (pageTitle) {
      document.title = pageTitle;
    }

    hydrateBoundText(safeData);

    renderMapSlot("engagement", engagementVenue.mapUrl, "engagement");
    renderMapSlot("birthday", birthdayVenue.mapUrl, "birthday");
    renderMapSlot("shared", venueOverview.mapUrl, "shared");

    renderItineraryList(
      "engagement-schedule-list",
      engagement.schedule,
      '[data-block="engagement-schedule"]'
    );
    renderPhotoGallery(
      "engagement-photos-grid",
      engagement.photos,
      "engagement",
      '[data-block="engagement-photos"]'
    );

    renderMilestones(birthday.milestones);
    renderItineraryList(
      "birthday-activities-list",
      birthday.activities,
      '[data-block="birthday-activities"]'
    );
    renderPhotoGallery(
      "birthday-photos-grid",
      birthday.photos,
      "birthday",
      '[data-block="birthday-photos"]'
    );

    renderSharedTimeline(sharedDetails.timeline);
    renderPracticalNotes(sharedDetails.practicalNotes);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
