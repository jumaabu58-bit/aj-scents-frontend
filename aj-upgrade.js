/* AJ Scents & More — New Year 2027 storefront upgrades
   Quick View modal · smart search / chips / price ranges · Saved (wishlist) ·
   cart WhatsApp checkout + delivery/pickup · New Year featured strip · mobile bar.
   Additive layer: wraps existing functions, never edits product data. */
(function () {
  "use strict";
  if (window.__ajuLoaded) return;
  window.__ajuLoaded = true;

  var WA = (typeof WA_NUMBER !== "undefined") ? WA_NUMBER : "256705127282";
  var FALLBACK = (typeof FALLBACK_IMG !== "undefined") ? FALLBACK_IMG : "";
  var SAVED_KEY = "aj_saved_v1";
  var FULFIL_KEY = "aj_fulfil_v1";
  var savedOnly = false;
  var priceRange = "all";
  var ladiesStyle = "all";
  var fulfil = "delivery";
  try { fulfil = localStorage.getItem(FULFIL_KEY) === "pickup" ? "pickup" : "delivery"; } catch (e) {}

  function $(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === "function") ? escapeHtml(s) : String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(t) { if (typeof showToast === "function") showToast(t); }
  function allProducts() { try { return Array.isArray(products) ? products : []; } catch (e) { return []; } }
  function findP(id) { return allProducts().find(function (p) { return String(p.id) === String(id); }); }
  function imgOf(p) { return (typeof mainImage === "function") ? mainImage(p) : ((p.images && p.images[0]) || FALLBACK); }
  function priced(p) { return (typeof hasListedPrice === "function") ? hasListedPrice(p) : (Number(p && p.price) > 0); }
  function priceText(p) {
    if (!p) return "";
    if (p.category === "energy") return "Pre-Order Price: UGX " + Number(p.preorderPrice || p.price).toLocaleString();
    if (p.category === "electronics") return p.preorderPrice ? ("Pre-Order Price: UGX " + Number(p.preorderPrice).toLocaleString()) : "Coming Soon";
    return (typeof formatPrice === "function") ? formatPrice(p) : (priced(p) ? "UGX " + Number(p.price).toLocaleString() : "Ask on WhatsApp");
  }
  function skuOf(p) { return "AJ-" + p.id; }
  function catLabel(cat) {
    try { var m = CATEGORY_META.find(function (c) { return c.id === cat; }); if (m) return m.label; } catch (e) {}
    return cat || "";
  }
  function needsSize(p) { try { return SIZE_CATS.indexOf(p.category) >= 0; } catch (e) { return false; } }
  function sizeList(p) { try { return SIZE_OPTIONS[p.category] || ["S", "M", "L", "XL"]; } catch (e) { return ["S", "M", "L", "XL"]; } }
  function isReserve(p) { return p && (p.category === "electronics" || p.category === "energy"); }
  function waUrl(text) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(text); }
  /* ================= Product sharing ================= */
  var SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>';
  var shareFiles = new Map(), shareBusy = false;
  var SHARE_ORIGIN = "https://ajscentsug.pages.dev/";

  function productLink(p) {
    var suffix = "p/" + encodeURIComponent(p.id) + ".html";
    if (location.hostname === "ajscentsug.pages.dev") return location.origin + location.pathname.replace(/[^/]*$/, "") + suffix;
    return SHARE_ORIGIN + suffix;
  }
  function shareMarkup(p, variant) {
    var label = esc("Share " + p.name);
    var detailed = variant === "detail" || variant === "inline" || variant === "card" || variant === "spot";
    return '<button type="button" class="aju-share aju-share-' + variant + '" data-share-id="' + esc(p.id) + '" title="' + label + '" aria-label="' + label + '">' + SHARE_SVG + (detailed ? "<span>Share</span>" : "") + "</button>";
  }
  function addCardShare(card, p, variant) {
    if (!card || !p || card.querySelector(".aju-share")) return;
    if (!variant || variant === "card" || variant === "spot") {
      var row = '<div class="aju-share-row">' + shareMarkup(p, variant || "card") + '</div>';
      var view = card.querySelector(".view-btn");
      var info = card.querySelector(".product-info");
      if (view && variant !== "spot") view.insertAdjacentHTML("afterend", row);
      else if (info && variant !== "spot") info.insertAdjacentHTML("beforeend", row);
      else card.insertAdjacentHTML("beforeend", row);
      return;
    }
    card.insertAdjacentHTML("beforeend", shareMarkup(p, variant));
  }
  function addSpotlight(rail, card, p, kind) {
    var wrap = document.createElement("div");
    wrap.className = "aju-share-wrap aju-share-wrap-" + kind;
    wrap.appendChild(card);
    card = wrap;
    addCardShare(card, p, "spot");
    rail.appendChild(wrap);
  }
  function canShareFiles() {
    return typeof navigator.share === "function" && typeof navigator.canShare === "function" && typeof File !== "undefined" && typeof fetch === "function";
  }
  function shareImageSources(p) {
    var src = String(imgOf(p) || "");
    var github = "https://jumaabu58-bit.github.io/aj-scents-frontend/";
    var rel = null, out = [];
    if (src.indexOf(github) === 0) rel = src.slice(github.length);
    else if (src.indexOf(SHARE_ORIGIN) === 0) rel = src.slice(SHARE_ORIGIN.length);
    else if (src && !/^(https?:|data:|blob:|\/\/)/i.test(src)) rel = src.replace(/^\.?\//, "");
    if (rel !== null) {
      if (location.hostname === "ajscentsug.pages.dev" || location.hostname === "localhost" || location.hostname === "127.0.0.1") {
        out.push(new URL(rel, location.origin + location.pathname.replace(/[^/]*$/, "")).href);
      }
      out.push(SHARE_ORIGIN + rel);
    }
    if (src) out.push(src);
    return out.filter(function (u, i) { return out.indexOf(u) === i; });
  }
  function getShareFile(p) {
    var key = String(p.id) + "|" + String(imgOf(p));
    if (shareFiles.has(key)) return shareFiles.get(key);
    var entry = { file: null, promise: null };
    var sources = shareImageSources(p);
    var slug = String(p.name || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "product";
    entry.promise = (async function () {
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = setTimeout(function () { if (controller) controller.abort(); }, 4000);
      var work = (async function () {
        for (var i = 0; i < sources.length; i++) {
          try {
            var res = await fetch(sources[i], controller ? { mode: "cors", signal: controller.signal } : { mode: "cors" });
            if (!res.ok) continue;
            var blob = await res.blob();
            if (!blob.size || (blob.type && blob.type.indexOf("image/") !== 0)) continue;
            var type = blob.type || "image/jpeg";
            var ext = type === "image/png" ? ".png" : type === "image/webp" ? ".webp" : ".jpg";
            entry.file = new File([blob], slug + ext, { type: type });
            return entry.file;
          } catch (e) {
            if (controller && controller.signal.aborted) break;
          }
        }
        return null;
      })();
      var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 4200); });
      try {
        var file = await Promise.race([work, timeout]);
        if (!file) shareFiles.delete(key);
        return file;
      } finally { clearTimeout(timer); }
    })();
    shareFiles.set(key, entry);
    while (shareFiles.size > 6) shareFiles.delete(shareFiles.keys().next().value);
    return entry;
  }
  function copyShareText(text) {
    function legacyCopy() {
      var active = document.activeElement;
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0;font-size:16px;";
      document.body.appendChild(ta);
      var ok = false;
      try {
        ta.focus({ preventScroll: true });
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        ok = document.execCommand("copy");
      } catch (e) {}
      ta.remove();
      if (active && active.focus) { try { active.focus({ preventScroll: true }); } catch (e) {} }
      if (ok) toast("Product link copied!");
      else if (window.prompt) window.prompt("Copy this product link:", text);
      return ok;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        return navigator.clipboard.writeText(text).then(function () { toast("Product link copied!"); }, legacyCopy);
      } catch (e) { return Promise.resolve(legacyCopy()); }
    }
    return Promise.resolve(legacyCopy());
  }
  function isAbort(e) { return e && e.name === "AbortError"; }

  async function shareProduct(p, copyOnly) {
    if (!p || shareBusy) return;
    shareBusy = true;
    var url = productLink(p);
    var caption = p.name + " — " + priceText(p) + "\nView & order on AJ Scents & More:\n" + url;
    var payload = { title: p.name + " — AJ Scents & More", text: caption, url: url };
    try {
      if (copyOnly || typeof navigator.share !== "function") {
        await copyShareText(copyOnly ? url : caption);
        return;
      }
      if (canShareFiles()) {
        var entry = getShareFile(p);
        var file = entry.file || await entry.promise;
        if (file) {
          var supported = false;
          try { supported = navigator.canShare({ files: [file] }); } catch (e) {}
          if (supported) {
            try {
              await navigator.share({ files: [file], title: payload.title, text: caption });
              return;
            } catch (e) {
              if (isAbort(e)) return;
            }
          }
        }
      }
      try {
        await navigator.share(payload);
      } catch (e) {
        if (!isAbort(e)) await copyShareText(caption);
      }
    } finally {
      shareBusy = false;
    }
  }

  document.addEventListener("click", function (e) {
    var target = e.target;
    var b = target && target.closest ? target.closest(".aju-share, #aju-qv-share, #pd-share") : null;
    if (!b) {
      var copy = target && target.closest ? target.closest("#pd-copy-link") : null;
      if (copy && typeof currentProduct !== "undefined" && currentProduct) {
        e.preventDefault(); e.stopImmediatePropagation();
        shareProduct(currentProduct, true);
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    var p = b.id === "aju-qv-share" ? qvProduct :
      b.id === "pd-share" ? (typeof currentProduct !== "undefined" ? currentProduct : null) :
      findP(b.getAttribute("data-share-id"));
    if (p) shareProduct(p);
  }, true);

  function prefetchShare(e) {
    if (!canShareFiles()) return;
    var t = e.target;
    var b = t && t.closest ? t.closest(".aju-share, #aju-qv-share, #pd-share") : null;
    if (!b) return;
    var p = b.id === "aju-qv-share" ? qvProduct :
      b.id === "pd-share" ? (typeof currentProduct !== "undefined" ? currentProduct : null) :
      findP(b.getAttribute("data-share-id"));
    if (p) getShareFile(p);
  }
  document.addEventListener("pointerover", prefetchShare, { passive: true });
  document.addEventListener("pointerdown", prefetchShare, { passive: true });
  document.addEventListener("focusin", prefetchShare);

  function ugx(n) { return "UGX " + Number(n || 0).toLocaleString(); }

  /* ================= Saved / wishlist ================= */
  var saved = [];
  try { saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]").map(String); } catch (e) { saved = []; }
  function persistSaved() { try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch (e) {} }
  function isSaved(id) { return saved.indexOf(String(id)) >= 0; }
  function toggleSaved(id, btn) {
    id = String(id);
    var i = saved.indexOf(id);
    var p = findP(id);
    if (i >= 0) { saved.splice(i, 1); toast((p ? p.name : "Item") + " removed from Saved"); }
    else { saved.unshift(id); toast((p ? p.name : "Item") + " saved ♥"); }
    persistSaved();
    syncSavedUI(btn && i < 0);
  }
  var HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.4 0 5.6 3.3 4.3 6.8C19.5 15.9 12 20.5 12 20.5z"/></svg>';

  function decorateCards(root) {
    (root || document).querySelectorAll(".product-card").forEach(function (card) {
      var img = card.querySelector("img");
      if (img && !img.complete) {
        img.classList.add("aju-loading");
        img.addEventListener("load", function () { img.classList.remove("aju-loading"); }, { once: true });
        img.addEventListener("error", function () { img.classList.remove("aju-loading"); }, { once: true });
      }
      var shareControl = card.querySelector(".view-btn, .add-to-cart");
      var shareId = shareControl ? shareControl.getAttribute("data-id") : (card.getAttribute("data-electronics-id") || card.getAttribute("data-energy-id"));
      var shareItem = shareId ? findP(shareId) : null;
      if (shareItem) addCardShare(card, shareItem, "card");
      if (card.querySelector(".aju-heart")) { paintHeart(card.querySelector(".aju-heart")); return; }
      var vb = card.querySelector(".view-btn, .add-to-cart");
      var id = vb ? vb.getAttribute("data-id") : (card.getAttribute("data-electronics-id") || card.getAttribute("data-energy-id"));
      if (!id) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "aju-heart";
      b.setAttribute("data-saved-id", id);
      b.innerHTML = HEART_SVG;
      b.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        toggleSaved(id, b);
      });
      card.appendChild(b);
      paintHeart(b);
    });
    (root || document).querySelectorAll(".lux-slide").forEach(function (slide) {
      var p = findP(slide.getAttribute("data-id"));
      if (p && !slide.querySelector(".aju-share")) addCardShare(slide.querySelector(".lux-frame"), p, "hero");
    });
  }
  function paintHeart(b) {
    var on = isSaved(b.getAttribute("data-saved-id"));
    b.classList.toggle("saved", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    var p = findP(b.getAttribute("data-saved-id"));
    b.setAttribute("aria-label", (on ? "Remove from Saved: " : "Save: ") + (p ? p.name : "item"));
    b.title = on ? "Saved" : "Save for later";
  }
  function syncSavedUI(pulse) {
    document.querySelectorAll(".aju-heart").forEach(function (b) { paintHeart(b); if (pulse) { b.classList.remove("pulse"); } });
    var n = savedProducts().length;
    document.querySelectorAll(".aju-saved-count, .aju-bn-saved").forEach(function (el) { el.textContent = n; el.classList.toggle("show", n > 0); });
    var chip = document.querySelector(".aju-saved-chip .aju-n");
    if (chip) chip.textContent = n;
    var qvs = document.querySelector(".aju-qv-save");
    if (qvs && qvProduct) paintQvSave(qvs);
    if ($("aju-saved-drawer") && $("aju-saved-drawer").classList.contains("open")) renderSavedDrawer();
    if (savedOnly && typeof renderCatalog === "function" && $("catalog-section") && $("catalog-section").style.display === "block") renderCatalog();
  }
  function savedProducts() {
    return saved.map(findP).filter(Boolean);
  }

  function ensureSavedDrawer() {
    if ($("aju-saved-drawer")) return;
    var bd = document.createElement("div");
    bd.className = "aju-backdrop"; bd.id = "aju-saved-backdrop";
    bd.addEventListener("click", closeSaved);
    var d = document.createElement("aside");
    d.className = "aju-drawer"; d.id = "aju-saved-drawer";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Saved items"); d.setAttribute("aria-hidden", "true");
    d.innerHTML = '<div class="aju-drawer-head"><h2>Saved Items</h2><button type="button" class="aju-drawer-close" aria-label="Close saved items">&times;</button></div>' +
      '<div class="aju-drawer-body" id="aju-saved-body"></div>' +
      '<div class="aju-drawer-foot">' +
        '<button type="button" class="aju-btn wa" id="aju-saved-wa"><i class="fab fa-whatsapp"></i> Send my Saved list on WhatsApp</button>' +
        '<button type="button" class="aju-btn outline" id="aju-saved-view">View Saved in catalogue</button>' +
      '</div>';
    document.body.appendChild(bd); document.body.appendChild(d);
    d.querySelector(".aju-drawer-close").addEventListener("click", closeSaved);
    $("aju-saved-wa").addEventListener("click", function () {
      var list = savedProducts();
      if (!list.length) { toast("Your Saved list is empty"); return; }
      window.open(waUrl(savedMessage(list)), "_blank");
    });
    $("aju-saved-view").addEventListener("click", function () { closeSaved(); showSavedInCatalog(); });
  }
  function savedMessage(list) {
    var lines = ["Hello AJ Scents & More,", "", "*My Saved Items (" + list.length + ")*", ""];
    var total = 0, unpriced = false;
    list.forEach(function (p, i) {
      var pr = priced(p) && !isReserve(p) ? ugx(p.price) : priceText(p);
      if (priced(p) && !isReserve(p)) total += Number(p.price); else unpriced = true;
      lines.push((i + 1) + ". " + p.name + " (" + skuOf(p) + ") — " + pr);
    });
    lines.push("", "*Estimated total: " + ugx(total) + (unpriced ? " + items priced on WhatsApp" : "") + "*");
    lines.push("", "Please confirm availability, sizes and delivery.");
    return lines.join("\n");
  }
  function openSaved() {
    ensureSavedDrawer();
    if (typeof closeCart === "function" && $("cart-sidebar") && $("cart-sidebar").classList.contains("open")) closeCart();
    renderSavedDrawer();
    $("aju-saved-backdrop").classList.add("show");
    $("aju-saved-drawer").classList.add("open");
    $("aju-saved-drawer").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeSaved() {
    var d = $("aju-saved-drawer"); if (!d) return;
    d.classList.remove("open"); d.setAttribute("aria-hidden", "true");
    $("aju-saved-backdrop").classList.remove("show");
    if (!qvOpen()) document.body.style.overflow = "";
  }
  function renderSavedDrawer() {
    var body = $("aju-saved-body"); if (!body) return;
    var list = savedProducts();
    if (!list.length) {
      body.innerHTML = '<div class="aju-empty">' + HEART_SVG + '<p>Nothing saved yet.</p><p style="font-size:.84rem;margin-top:6px">Tap the heart on any product to shortlist it here.</p></div>';
      $("aju-saved-wa").disabled = true;
      return;
    }
    $("aju-saved-wa").disabled = false;
    body.innerHTML = "";
    list.forEach(function (p) {
      var row = document.createElement("div");
      row.className = "aju-saved-item";
      row.innerHTML = '<img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">' +
        '<div><h4>' + esc(p.name) + '</h4><div class="aju-meta">' + esc(catLabel(p.category)) + ' · ' + skuOf(p) + '</div>' +
        '<div class="aju-price">' + esc(priceText(p)) + '</div>' +
        '<div class="aju-item-actions">' +
          (isReserve(p) ? '' : '<button type="button" data-act="add">Add to bag</button>') +
          '<button type="button" class="wa" data-act="wa">WhatsApp</button>' +
          '<button type="button" data-act="rm">Remove</button>' +
           shareMarkup(p, "inline") +
        '</div></div>';
      row.querySelector("img").onerror = function () { this.onerror = null; if (FALLBACK) this.src = FALLBACK; };
      row.querySelector("img").addEventListener("click", function () { closeSaved(); openQuickView(p.id); });
      row.querySelector("h4").addEventListener("click", function () { closeSaved(); openQuickView(p.id); });
      row.querySelectorAll("[data-act]").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = b.getAttribute("data-act");
          if (a === "rm") toggleSaved(p.id);
          else if (a === "wa") window.open(waUrl(singleMessage(p, "")), "_blank");
          else if (a === "add") {
            if (needsSize(p)) { closeSaved(); openQuickView(p.id); toast("Please select a size for this item."); }
            else if (typeof addToCart === "function") addToCart(p.id);
          }
        });
      });
      body.appendChild(row);
    });
  }
  function showSavedInCatalog() {
    savedOnly = true;
    if (typeof openCatalog === "function") openCatalog("all");
    renderToolbar();
  }

  /* ================= Quick View modal ================= */
  var qvProduct = null, qvImages = [], qvIndex = 0, qvSize = "", qvPushed = false, qvReturnFocus = null;
  function qvOpen() { var q = $("aju-qv"); return !!(q && q.classList.contains("open")); }

  function ensureQV() {
    if ($("aju-qv")) return;
    var q = document.createElement("div");
    q.className = "aju-qv"; q.id = "aju-qv";
    q.setAttribute("role", "dialog"); q.setAttribute("aria-modal", "true"); q.setAttribute("aria-labelledby", "aju-qv-name");
    q.innerHTML =
      '<div class="aju-qv-panel">' +
        '<button type="button" class="aju-qv-close" aria-label="Close quick view">&times;</button>' +
        '<div class="aju-qv-gallery">' +
          '<div class="aju-qv-stage" id="aju-qv-stage">' +
            '<img id="aju-qv-img" src="" alt="">' +
            '<button type="button" class="aju-qv-nav aju-qv-prev" aria-label="Previous photo">&#8249;</button>' +
            '<button type="button" class="aju-qv-nav aju-qv-next" aria-label="Next photo">&#8250;</button>' +
            '<span class="aju-qv-hint">Tap photo to zoom</span>' +
          '</div>' +
          '<div class="aju-qv-thumbs" id="aju-qv-thumbs"></div>' +
        '</div>' +
        '<div class="aju-qv-info">' +
          '<div class="aju-qv-cat" id="aju-qv-cat"></div>' +
          '<h2 id="aju-qv-name"></h2>' +
          '<div class="aju-qv-price" id="aju-qv-price"></div>' +
          '<div class="aju-qv-sku" id="aju-qv-sku"></div>' +
          '<button type="button" class="aju-share-detail" id="aju-qv-share" title="Share this product">' + SHARE_SVG + '<span>Share</span></button>' +
          '<p class="aju-qv-desc" id="aju-qv-desc"></p>' +
          '<div class="aju-qv-sizes" id="aju-qv-sizes" style="display:none"><div class="aju-size-label"><span>Select size *</span><em id="aju-qv-sizehint"></em></div><div class="aju-size-grid" id="aju-qv-sizegrid"></div><div class="aju-size-error">Please select a size.</div></div>' +
          '<div class="aju-qv-actions">' +
            '<button type="button" class="aju-btn" id="aju-qv-add"><i class="fas fa-shopping-bag"></i> Add to Cart</button>' +
            '<button type="button" class="aju-btn wa" id="aju-qv-wa"><i class="fab fa-whatsapp"></i> Order on WhatsApp</button>' +
          '</div>' +
          '<div class="aju-qv-links">' +
            '<button type="button" class="aju-qv-save" id="aju-qv-save">' + HEART_SVG.replace("<svg", '<svg style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2"') + '<span>Save</span></button>' +
            '<button type="button" id="aju-qv-copy">Copy product link</button>' +
            '<a href="#" id="aju-qv-full">Open full product page</a>' +
          '</div>' +
          '<div class="aju-qv-perks"><span><i class="fas fa-truck"></i> Kampala same-day delivery</span><span><i class="fas fa-store"></i> Bombo Road pickup</span><span><i class="fas fa-mobile-screen"></i> MoMo / Airtel Money / COD</span></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(q);
    q.addEventListener("click", function (e) { if (e.target === q) closeQuickView(); });
    q.querySelector(".aju-qv-close").addEventListener("click", closeQuickView);
    var stage = $("aju-qv-stage");
    stage.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".aju-qv-nav")) return;
      stage.classList.toggle("zoomed");
    });
    stage.addEventListener("mousemove", function (e) {
      if (!stage.classList.contains("zoomed")) return;
      var r = stage.getBoundingClientRect();
      var img = $("aju-qv-img");
      img.style.transformOrigin = (((e.clientX - r.left) / r.width) * 100) + "% " + (((e.clientY - r.top) / r.height) * 100) + "%";
    });
    q.querySelector(".aju-qv-prev").addEventListener("click", function () { showQvImage(qvIndex - 1); });
    q.querySelector(".aju-qv-next").addEventListener("click", function () { showQvImage(qvIndex + 1); });
    $("aju-qv-add").addEventListener("click", function () {
      if (!qvProduct) return;
      if (needsSize(qvProduct) && !qvSize) { $("aju-qv-sizes").classList.add("invalid"); toast("Please select a size."); return; }
      if (typeof addToCart === "function") addToCart(qvProduct.id, qvSize || undefined);
    });
    $("aju-qv-wa").addEventListener("click", function () {
      if (!qvProduct) return;
      if (needsSize(qvProduct) && !qvSize) { $("aju-qv-sizes").classList.add("invalid"); toast("Please select a size."); return; }
      window.open(waUrl(singleMessage(qvProduct, qvSize)), "_blank");
    });
    $("aju-qv-save").addEventListener("click", function () { if (qvProduct) toggleSaved(qvProduct.id); });
    $("aju-qv-copy").addEventListener("click", function () {
      if (qvProduct) shareProduct(qvProduct, true);
    });
    $("aju-qv-full").addEventListener("click", function (e) {
      e.preventDefault();
      if (!qvProduct) return;
      var id = qvProduct.id;
      closeQuickView(true);
      if (originalOpenProduct) originalOpenProduct(id);
    });
    document.addEventListener("keydown", function (e) {
      if (!qvOpen()) return;
      if (e.key === "Escape") closeQuickView();
      else if (e.key === "ArrowRight") showQvImage(qvIndex + 1);
      else if (e.key === "ArrowLeft") showQvImage(qvIndex - 1);
    });
  }
  function paintQvSave(b) {
    var on = qvProduct && isSaved(qvProduct.id);
    b.classList.toggle("saved", !!on);
    b.querySelector("span").textContent = on ? "Saved" : "Save";
    var svg = b.querySelector("svg path");
    if (svg) svg.style.fill = on ? "currentColor" : "none";
  }
  function singleMessage(p, size) {
    if (isReserve(p)) {
      try {
        if (p.category === "energy" && typeof energyWaLink === "function") return decodeURIComponent(energyWaLink(p).split("?text=")[1]);
        if (p.category === "electronics" && typeof electronicsWaLink === "function") return decodeURIComponent(electronicsWaLink(p).split("?text=")[1]);
      } catch (e) {}
    }
    var lines = ["Hello AJ Scents & More,", "", "I want to order:", "*" + p.name + "*", "SKU: " + skuOf(p), "Category: " + catLabel(p.category), "Price: " + priceText(p)];
    if (size) lines.push("Size: " + size);
    lines.push("", "Product link: " + productLink(p));
    return lines.join("\n");
  }
  function showQvImage(i) {
    if (!qvImages.length) return;
    qvIndex = (i + qvImages.length) % qvImages.length;
    var img = $("aju-qv-img");
    $("aju-qv-stage").classList.remove("zoomed");
    img.style.transformOrigin = "";
    img.src = qvImages[qvIndex];
    img.onerror = function () { this.onerror = null; if (FALLBACK) this.src = FALLBACK; };
    $("aju-qv-thumbs").querySelectorAll("button").forEach(function (b, k) { b.classList.toggle("active", k === qvIndex); });
  }
  function openQuickView(id, opts) {
    opts = opts || {};
    var p = findP(id);
    if (!p) return false;
    ensureQV();
    qvReturnFocus = document.activeElement;
    qvProduct = p; qvSize = "";
    try { currentProduct = p; } catch (e) {}
    if (typeof pushRecent === "function") { try { pushRecent(p.id); } catch (e) {} }
    qvImages = (p.images && p.images.length ? p.images.slice() : [FALLBACK]);
    var multi = qvImages.length > 1;
    document.querySelector(".aju-qv-prev").style.display = multi ? "" : "none";
    document.querySelector(".aju-qv-next").style.display = multi ? "" : "none";
    var th = $("aju-qv-thumbs");
    th.innerHTML = "";
    th.style.display = multi ? "flex" : "none";
    if (multi) qvImages.forEach(function (src, k) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", "Photo " + (k + 1));
      b.innerHTML = '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async">';
      b.querySelector("img").onerror = function () { b.style.display = "none"; };
      b.addEventListener("click", function () { showQvImage(k); });
      th.appendChild(b);
    });
    showQvImage(0);
    $("aju-qv-img").alt = p.name;
    $("aju-qv-cat").textContent = catLabel(p.category);
    $("aju-qv-name").textContent = p.name;
    $("aju-qv-price").textContent = p.category === "energy"
      ? ("Pre-Order Price: UGX " + Number(p.preorderPrice || p.price).toLocaleString() + " · 25% Deposit: UGX " + Number(p.deposit).toLocaleString())
      : priceText(p);
    $("aju-qv-sku").textContent = "SKU " + skuOf(p) + (p.sizes ? " · " + p.sizes : "");
    $("aju-qv-desc").textContent = p.description || (p.name + " from AJ Scents & More. Kampala delivery and Bombo Road pickup available." + (needsSize(p) ? " Choose your size, then add to cart or order on WhatsApp." : ""));
    var sz = $("aju-qv-sizes");
    sz.classList.remove("invalid");
    if (needsSize(p)) {
      sz.style.display = "block";
      $("aju-qv-sizehint").textContent = p.sizes || "";
      var grid = $("aju-qv-sizegrid");
      grid.innerHTML = "";
      sizeList(p).forEach(function (s) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "aju-size"; b.textContent = s;
        b.addEventListener("click", function () {
          qvSize = s;
          grid.querySelectorAll(".aju-size").forEach(function (x) { x.classList.toggle("active", x === b); });
          sz.classList.remove("invalid");
        });
        grid.appendChild(b);
      });
    } else sz.style.display = "none";
    $("aju-qv-add").style.display = isReserve(p) ? "none" : "";
    document.querySelector(".aju-qv-actions").style.gridTemplateColumns = isReserve(p) ? "1fr" : "";
    $("aju-qv-wa").innerHTML = '<i class="fab fa-whatsapp"></i> ' + (isReserve(p) ? "Reserve on WhatsApp" : "Order on WhatsApp");
    $("aju-qv-share").setAttribute("aria-label", "Share " + p.name);
    $("aju-qv-share").title = "Share " + p.name;
    if (canShareFiles()) getShareFile(p);
    if (!opts.fromRoute) pendingShareLink = null;
    paintQvSave($("aju-qv-save"));
    $("aju-qv").classList.add("open");
    document.body.style.overflow = "hidden";
    if (!opts.fromRoute && location.hash !== "#product-" + p.id) { history.pushState({ ajuQv: true }, "", "#product-" + p.id); qvPushed = true; }
    document.title = p.name + " | AJ Scents & More";
    setTimeout(function () { var c = document.querySelector(".aju-qv-close"); if (c) c.focus({ preventScroll: true }); }, 30);
    return true;
  }
  /* ================= Shared product deep links ================= */
  function sharedQueryId() {
    try { return new URLSearchParams(location.search).get("product"); } catch (e) { return null; }
  }
  var pendingShareLink = sharedQueryId();

  function clearSharedQuery() {
    pendingShareLink = null;
    if (sharedQueryId() === null) return;
    try {
      var url = new URL(location.href);
      url.searchParams.delete("product");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    } catch (e) {}
  }
  function openSharedQuery() {
    if (!pendingShareLink) return false;
    if (sharedQueryId() !== pendingShareLink) { pendingShareLink = null; return false; }
    if (location.hash) return false;
    var p = findP(pendingShareLink);
    if (!p) return false;
    pendingShareLink = null;
    return openQuickView(p.id, { fromRoute: true });
  }

  function closeQuickView(silent) {
    var q = $("aju-qv"); if (!q) return;
    q.classList.remove("open");
    document.body.style.overflow = "";
    if (sharedQueryId() !== null) clearSharedQuery();
    if (location.hash.indexOf("#product-") === 0) {
      if (qvPushed) { qvPushed = false; history.back(); }
      else history.replaceState(null, "", location.pathname + location.search + (document.body.classList.contains("catalog-mode") ? "#catalog" : ""));
    }
    document.title = "AJ Scents & More | Premium Lifestyle";
    try { currentProduct = null; } catch (e) {}
    if (qvReturnFocus && qvReturnFocus.focus) { try { qvReturnFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ================= Filtering: price ranges, saved-only, SKU search ================= */
  var RANGES = [
    { id: "all", label: "All prices" },
    { id: "u100", label: "Under 100k" },
    { id: "100-200", label: "100k – 200k" },
    { id: "l100-120", label: "UGX 100k–120k" },
    { id: "l120-150", label: "UGX 120k–150k" },
    { id: "l150-180", label: "UGX 150k–180k" },
    { id: "200plus", label: "200k+" }
  ];
  function rangeMatch(p, r) {
    if (r === "all") return true;
    if (!priced(p)) return false;
    var n = Number(p.price);
    if (r === "u100") return n < 100000;
    if (r === "100-200") return n >= 100000 && n <= 200000;
    if (r === "l100-120") return n >= 100000 && n <= 120000;
    if (r === "l120-150") return n >= 120000 && n <= 150000;
    if (r === "l150-180") return n >= 150000 && n <= 180000;
    if (r === "200plus") return n > 200000;
    return true;
  }

  /* ================= Catalogue toolbar ================= */
  function ensureToolbar() {
    var cat = $("catalog-section");
    if (!cat || $("aju-toolbar")) return;
    var tb = document.createElement("div");
    tb.className = "aju-toolbar"; tb.id = "aju-toolbar";
    tb.innerHTML =
      '<div class="aju-search"><i class="fas fa-search aju-search-ico" aria-hidden="true"></i>' +
        '<input type="search" id="aju-search-input" placeholder="Search name, brand, category or SKU" autocomplete="off" aria-label="Search products">' +
        '<button type="button" class="aju-search-clear" id="aju-search-clear" aria-label="Clear search">&times;</button></div>' +
      '<div class="aju-row"><span class="aju-row-label">Category</span><div class="aju-chips" id="aju-cat-chips" role="group" aria-label="Filter by category"></div></div>' +
      '<div class="aju-row"><span class="aju-row-label">Price</span><div class="aju-chips" id="aju-price-chips" role="group" aria-label="Filter by price"></div></div>' +
      '<div class="aju-row ladies-style-row"><span class="aju-row-label">Ladies style</span><div class="aju-chips" id="aju-style-chips" role="group" aria-label="Filter ladies styles"></div></div>' +
      '<div class="aju-summary"><span id="aju-count" aria-live="polite"></span><div class="aju-saved-actions" id="aju-saved-actions">' +
        '<button type="button" class="aju-btn wa" id="aju-saved-wa-inline"><i class="fab fa-whatsapp"></i> Send Saved list on WhatsApp</button></div>' +
        '<button type="button" class="aju-reset" id="aju-reset">Reset filters</button></div>';
    var anchor = $("categories");
    if (anchor && anchor.parentNode === cat) cat.insertBefore(tb, anchor); else cat.appendChild(tb);
    if ($("filters")) $("filters").classList.add("aju-hidden-native");
    if ($("price-filters")) $("price-filters").classList.add("aju-hidden-native");
    var inp = $("aju-search-input"), timer = null;
    inp.addEventListener("input", function () {
      clearTimeout(timer);
      var v = inp.value;
      timer = setTimeout(function () { applySearch(v); }, 180);
    });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); applySearch(inp.value); } });
    $("aju-search-clear").addEventListener("click", function () { inp.value = ""; applySearch(""); inp.focus(); });
    $("aju-reset").addEventListener("click", function () {
      priceRange = "all"; savedOnly = false; currentPrice = "all"; ladiesStyle = "all";
      inp.value = ""; searchQuery = "";
      var g = $("global-search"); if (g) g.value = "";
      openCatalog("all");
    });
    $("aju-saved-wa-inline").addEventListener("click", function () {
      var list = savedProducts();
      if (!list.length) { toast("Your Saved list is empty"); return; }
      window.open(waUrl(savedMessage(list)), "_blank");
    });
  }
  function applySearch(v) {
    searchQuery = (v || "").trim();
    var g = $("global-search"); if (g && g.value !== v) g.value = v;
    if (!document.body.classList.contains("catalog-mode")) openCatalog("all");
    else renderCatalog();
  }
  function chip(label, n, active, onClick, extra) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "aju-chip" + (extra ? " " + extra : "") + (active ? " active" : "");
    b.setAttribute("aria-pressed", active ? "true" : "false");
    b.innerHTML = esc(label) + (typeof n === "number" ? ' <span class="aju-n">' + n + "</span>" : "");
    b.addEventListener("click", onClick);
    return b;
  }
  function renderToolbar() {
    ensureToolbar();
    if (!$("aju-toolbar")) return;
    var list = allProducts();
    var counts = {};
    list.forEach(function (p) { counts[p.category] = (counts[p.category] || 0) + 1; });
    var cc = $("aju-cat-chips");
    cc.innerHTML = "";
    var savedN = savedProducts().length;
    cc.appendChild(chip("♥ Saved", savedN, savedOnly, function () { savedOnly = !savedOnly; renderCatalog(); }, "aju-saved-chip"));
    cc.appendChild(chip("All", list.length, !savedOnly && currentFilter === "all", function () { savedOnly = false; openCatalog("all"); }));
    try {
      CATEGORY_META.forEach(function (c) {
        var n = counts[c.id] || 0;
        if (!n) return;
        cc.appendChild(chip(c.label, n, !savedOnly && currentFilter === c.id, function () { savedOnly = false; openCatalog(c.id); }));
      });
    } catch (e) {}
    var pc = $("aju-price-chips");
    pc.innerHTML = "";
    var base = list.filter(function (p) { return currentFilter === "all" || p.category === currentFilter; });
    RANGES.forEach(function (r) {
      var n = base.filter(function (p) { return rangeMatch(p, r.id); }).length;
      pc.appendChild(chip(r.label, n, priceRange === r.id && currentPrice === "all", function () {
        priceRange = r.id; currentPrice = "all"; renderCatalog();
      }));
    });
    // Keep the existing exact-price chips (UGX 100k / 150k / 170k / 250k) available.
    try {
      PRICE_FILTERS.forEach(function (pf) {
        if (pf.id === "all") return;
        var val = parseInt(String(pf.id).slice(6), 10);
        var n = base.filter(function (p) { return priced(p) && Number(p.price) === val; }).length;
        if (!n && currentPrice !== pf.id) return;
        pc.appendChild(chip(pf.label, n, currentPrice === pf.id, function () {
          currentPrice = (currentPrice === pf.id) ? "all" : pf.id; priceRange = "all"; renderCatalog();
        }));
      });
    } catch (e) {}
    var sc = $("aju-style-chips");
    if (sc) {
      sc.innerHTML = "";
      var styles = [
        { id: "all", label: "All ladies" },
        { id: "dresses", label: "Dresses" },
        { id: "evening", label: "Evening & Satin" },
        { id: "sets", label: "Two-Piece Sets" },
        { id: "trousers", label: "Trousers & Shorts" },
        { id: "suits", label: "Blazers & Suits" }
      ];
      var ladies = list.filter(function (p) { return p.new2027; });
      styles.forEach(function (st) {
        var n = st.id === "all" ? ladies.length : ladies.filter(function (p) { return p.style === st.id; }).length;
        sc.appendChild(chip(st.label, n, ladiesStyle === st.id, function () {
          ladiesStyle = st.id;
          savedOnly = false;
          if (typeof openCatalog === "function") openCatalog("all");
          else renderCatalog();
        }, "ladies-style-chip"));
      });
    }
    var inp = $("aju-search-input");
    if (inp && document.activeElement !== inp && inp.value !== (searchQuery || "")) inp.value = searchQuery || "";
    $("aju-search-clear").classList.toggle("show", !!searchQuery);
    var shown = 0;
    try { shown = getFilteredProducts().length; } catch (e) {}
    var bits = [];
    if (savedOnly) bits.push("Saved items");
    if (searchQuery) bits.push('"' + searchQuery + '"');
    $("aju-count").innerHTML = "<strong>" + shown + "</strong> product" + (shown === 1 ? "" : "s") + (bits.length ? " · " + esc(bits.join(" · ")) : "");
    $("aju-saved-actions").classList.toggle("show", savedOnly && shown > 0);
    var active = cc.querySelector(".aju-chip.active");
    if (active && active.scrollIntoView) { try { active.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {} }
  }

  /* ================= Cart drawer upgrades ================= */
  function cartMessage() {
    var lines = ["Hello AJ Scents & More,", "", "*New Order (from my bag)*", "", "*Items:*"];
    var total = 0, unpriced = false;
    cart.forEach(function (item, i) {
      var ok = priced(item);
      var lt = ok ? Number(item.price) * item.quantity : 0;
      if (ok) total += lt; else unpriced = true;
      lines.push((i + 1) + ". " + item.name + " (AJ-" + item.id + ")" + (item.size ? " · Size " + item.size : "") + " x " + item.quantity + " = " + (ok ? ugx(lt) : "Ask on WhatsApp"));
    });
    lines.push("", "*Subtotal: " + (unpriced && total === 0 ? "Ask on WhatsApp" : ugx(total) + (unpriced ? " + items priced on WhatsApp" : "")) + "*");
    if (fulfil === "pickup") lines.push("*Fulfilment:* Bombo Road pickup (Free)");
    else lines.push("*Fulfilment:* Delivery — please confirm my delivery zone and fee");
    lines.push("", "Please confirm availability and my order.");
    return lines.join("\n");
  }
  function decorateCartShares() {
    if (typeof cart === "undefined" || !Array.isArray(cart)) return;
    document.querySelectorAll("#cart-items .cart-item").forEach(function (row, i) {
      var item = cart[i];
      var p = item && findP(item.id);
      var actions = row.querySelector(".qty-row");
      if (p && actions && !row.querySelector(".aju-share")) actions.insertAdjacentHTML("beforeend", shareMarkup(p, "inline"));
    });
  }
  function upgradeCart() {
    var footer = document.querySelector("#cart-sidebar .cart-footer");
    if (!footer || $("aju-fulfil")) return;
    var box = document.createElement("div");
    box.className = "aju-fulfil"; box.id = "aju-fulfil";
    box.innerHTML = '<div class="aju-fulfil-label">How would you like to receive it?</div><div class="aju-seg" role="group" aria-label="Delivery or pickup">' +
      '<button type="button" data-fulfil="delivery"><span><i class="fas fa-truck"></i> Delivery</span><small>Kampala &amp; upcountry</small></button>' +
      '<button type="button" data-fulfil="pickup"><span><i class="fas fa-store"></i> Bombo Road Pickup</span><small>Free</small></button></div>';
    var wa = document.createElement("button");
    wa.type = "button"; wa.className = "aju-cart-wa"; wa.id = "aju-cart-wa";
    wa.innerHTML = '<i class="fab fa-whatsapp"></i> Order on WhatsApp now';
    var savedLink = document.createElement("button");
    savedLink.type = "button"; savedLink.className = "aju-cart-saved-link";
    savedLink.innerHTML = '<i class="far fa-heart"></i> View my Saved items';
    footer.insertBefore(box, footer.firstChild);
    var checkoutBtn = $("checkout-btn");
    footer.insertBefore(wa, checkoutBtn);
    footer.appendChild(savedLink);
    box.querySelectorAll("[data-fulfil]").forEach(function (b) {
      b.addEventListener("click", function () {
        fulfil = b.getAttribute("data-fulfil");
        try { localStorage.setItem(FULFIL_KEY, fulfil); } catch (e) {}
        paintFulfil();
        if (fulfil === "pickup") { try { if (typeof setDeliveryZone === "function") { selectedZone = "pickup"; } var zs = $("delivery-zone"); if (zs) { zs.value = "pickup"; zs.dispatchEvent(new Event("change")); } } catch (e) {} }
      });
    });
    paintFulfil();
    wa.addEventListener("click", function () {
      if (!cart.length) { toast("Your bag is empty"); return; }
      window.open(waUrl(cartMessage()), "_blank");
    });
    savedLink.addEventListener("click", function () { openSaved(); });
  }
  function paintFulfil() {
    document.querySelectorAll("#aju-fulfil [data-fulfil]").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-fulfil") === fulfil); });
    var wa = $("aju-cart-wa");
    if (wa) { try { wa.disabled = !cart.length; } catch (e) {} }
  }

  /* ================= New Year 2027 featured strip ================= */
  var NY_PICKS = [
    { cat: "shoes", ids: [10432, 10423, 10422] },
    { cat: "watches", ids: [10424] },
    { cat: "suits" }, { cat: "perfume" }, { cat: "shirts" }, { cat: "trousers" },
    { cat: "bags" }, { cat: "sandals" }, { cat: "glasses" }, { cat: "belts" }, { cat: "kids" }
  ];
  function nyProducts() {
    var out = [], seen = {};
    var list = allProducts();
    NY_PICKS.forEach(function (pick) {
      var found = [];
      if (pick.ids) pick.ids.forEach(function (id) { var p = list.find(function (x) { return x.id === id; }); if (p) found.push(p); });
      if (!found.length) {
        var p = list.find(function (x) { return x.category === pick.cat && !isReserve(x); });
        if (!p && typeof luxPick === "function") { try { p = luxPick(pick.cat); } catch (e) {} }
        if (p) found.push(p);
      }
      found.forEach(function (p) { var k = String(p.id); if (!seen[k]) { seen[k] = 1; out.push(p); } });
    });
    return out.slice(0, 12);
  }
  function ensureNY() {
    if ($("aju-ny")) return;
    var lp = $("landing-page"); if (!lp) return;
    var sec = document.createElement("section");
    sec.className = "aju-ny"; sec.id = "aju-ny"; sec.setAttribute("aria-label", "New Year 2027 featured picks");
    sec.innerHTML = '<div class="aju-ny-inner"><div class="aju-ny-head"><div>' +
      '<span class="aju-ny-eyebrow">New Year 2027 · House Collection</span>' +
      '<h2>Start 2027 in style</h2>' +
      '<p>Fresh-season picks from the house — sneakers, watches, suits, scents and more. Tap any piece for a quick view, or save your favourites.</p>' +
      '</div><div class="aju-ny-actions">' +
      '<button type="button" class="aju-ny-btn primary" id="aju-ny-all">Shop the collection →</button>' +
      '<a class="aju-ny-btn" target="_blank" rel="noopener" href="' + waUrl("Hello AJ Scents & More, Happy New Year 2027! I would like to see your New Year picks.") + '"><i class="fab fa-whatsapp"></i> Chat on WhatsApp</a>' +
      '</div></div><div class="aju-ny-rail" id="aju-ny-rail"></div></div>';
    var anchor = lp.querySelector(".see-all-below") || lp.querySelector("#lux-hero");
    if (anchor && anchor.nextSibling) lp.insertBefore(sec, anchor.nextSibling); else lp.appendChild(sec);
    $("aju-ny-all").addEventListener("click", function () { savedOnly = false; openCatalog("all"); });
    var rail = $("aju-ny-rail");
    for (var i = 0; i < 5; i++) { var s = document.createElement("div"); s.className = "aju-ny-skel"; rail.appendChild(s); }
  }
  function renderNY() {
    ensureNY(); ensureLadiesSpot();
    var rail = $("aju-ny-rail"); if (!rail) return;
    var picks = nyProducts();
    if (!picks.length) return;
    rail.innerHTML = "";
    picks.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "aju-ny-card";
      b.innerHTML = '<img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">' +
        '<div class="aju-ny-meta"><div class="aju-ny-cat">' + esc(catLabel(p.category)) + '</div><h3>' + esc(p.name) + '</h3><div class="aju-ny-price">' + esc(priceText(p)) + '</div></div>';
      b.querySelector("img").onerror = function () { this.onerror = null; if (FALLBACK) this.src = FALLBACK; };
      b.addEventListener("click", function () { openQuickView(p.id); });
      addSpotlight(rail, b, p, "ny");
    });
  }


  /* ================= 2027 Ladies Collection spotlight ================= */
  function ensureLadiesSpot() {
    if ($("ladies-spot")) return;
    var ny = $("aju-ny");
    var lp = $("landing-page") || document.body;
    var sec = document.createElement("section");
    sec.id = "ladies-spot";
    sec.className = "ladies-spot";
    sec.setAttribute("aria-label", "2027 New Arrivals Ladies Collection");
    sec.innerHTML =
      '<div class="ladies-ribbon" aria-hidden="true"><div class="ladies-ribbon-track">' +
      '<span>2027 New Arrivals</span><span>Ladies Collection · 164 looks</span><span>Vibram FiveFingers</span><span>UGX 100,000 – 180,000</span>' +
      '<span>2027 New Arrivals</span><span>Ladies Collection · 164 looks</span><span>Vibram FiveFingers</span><span>UGX 100,000 – 180,000</span>' +
      '</div></div>' +
      '<div class="ladies-spot-inner">' +
        '<div class="ladies-spot-head">' +
          '<span class="ladies-spot-eyebrow">2027 New Arrivals</span>' +
          '<h2>Ladies Collection</h2>' +
          '<p>164 new ladies looks — dresses, satin evenings, two-piece sets, wide-leg trousers, shorts and blazer suits — plus the new Vibram FiveFingers.</p>' +
          '<div class="ladies-spot-actions">' +
            '<button type="button" class="ladies-spot-btn primary" id="ladies-spot-all">Shop ladies 2027</button>' +
            '<button type="button" class="ladies-spot-btn" id="ladies-spot-vibram">See Vibram FiveFingers</button>' +
            '<a class="ladies-spot-btn wa" target="_blank" rel="noopener" href="' + waUrl("Hello AJ Scents & More, I would like to order from the 2027 Ladies Collection.") + '"><i class="fab fa-whatsapp"></i> Order on WhatsApp</a>' +
          '</div>' +
        '</div>' +
        '<div class="ladies-spot-rail" id="ladies-spot-rail"></div>' +
      '</div>';
    if (ny && ny.parentNode) ny.parentNode.insertBefore(sec, ny.nextSibling);
    else lp.appendChild(sec);
    $("ladies-spot-all").addEventListener("click", function () {
      ladiesStyle = "all"; savedOnly = false; openCatalog("dresses");
    });
    $("ladies-spot-vibram").addEventListener("click", function () {
      ladiesStyle = "all"; savedOnly = false; openCatalog("shoes");
    });
  }
  function renderLadiesSpot() {
    ensureLadiesSpot();
    var rail = $("ladies-spot-rail");
    if (!rail) return;
    var list = allProducts();
    var picks = [];
    var want = [11046, 11001, 11035, 11087, 11040, 11021, 11112, 10433];
    // ids are assigned in listing order, not photo number. Pick by photo path and vibram.
    function byPhoto(file) {
      return list.find(function (p) { return (p.images || []).some(function (src) { return String(src).indexOf(file) >= 0; }); });
    }
    ["dress-46.jpg", "dress-01.jpg", "dress-35.jpg", "dress-87.jpg", "dress-48.jpg", "dress-141.jpg", "dress-21.jpg", "dress-112.jpg"].forEach(function (f) {
      var p = byPhoto(f); if (p) picks.push(p);
    });
    var vib = list.find(function (p) { return p.id === 10433; }) || list.find(function (p) { return /Vibram FiveFingers/.test(p.name || ""); });
    if (vib) picks.push(vib);
    if (!picks.length) return;
    rail.innerHTML = "";
    picks.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ladies-spot-card";
      b.innerHTML = '<span class="ladies-badge">' + (p.new2027 ? "New 2027" : "Vibram") + '</span>' +
        '<img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">' +
        '<span class="ladies-spot-meta"><strong>' + esc(p.name) + '</strong><em>' + esc(priceText(p)) + '</em></span>';
      b.querySelector("img").onerror = function () { this.onerror = null; if (FALLBACK) this.src = FALLBACK; };
      b.addEventListener("click", function () { if (typeof openQuickView === "function") openQuickView(p.id); else openProduct(p.id); });
      addSpotlight(rail, b, p, "ladies");
    });
  }

  /* ================= Header + mobile bottom bar ================= */
  function upgradeHeader() {
    var hr = document.querySelector("header .header-right");
    if (!hr || $("aju-saved-icon")) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "aju-saved-icon"; b.id = "aju-saved-icon"; b.setAttribute("aria-label", "Open Saved items");
    b.innerHTML = '<i class="far fa-heart"></i><span class="aju-saved-count">0</span>';
    b.addEventListener("click", openSaved);
    var cartIcon = $("cart-icon");
    if (cartIcon) hr.insertBefore(b, cartIcon); else hr.appendChild(b);
  }
  var BN = {
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10.5V20h11V10.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    saved: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.4 0 5.6 3.3 4.3 6.8C19.5 15.9 12 20.5 12 20.5z"/></svg>',
    cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.5 19z"/><path d="M9 9.5c.3 2.5 3 5.2 5.5 5.5l1-1.3 2 .9-.4 1.6c-3.6.6-8.4-3.6-8.6-7.3l1.6-.4z"/></svg>'
  };
  function upgradeBottomNav() {
    var nav = $("mobile-bottom-nav"); if (!nav || nav.classList.contains("aju-five")) return;
    nav.classList.add("aju-five");
    nav.innerHTML =
      '<button type="button" data-aju-bn="home" class="active" aria-label="Home">' + BN.home + '<span>Home</span></button>' +
      '<button type="button" data-aju-bn="search" aria-label="Search">' + BN.search + '<span>Search</span></button>' +
      '<button type="button" data-aju-bn="saved" aria-label="Saved items">' + BN.saved + '<span class="aju-bn-badge aju-bn-saved">0</span><span>Saved</span></button>' +
      '<button type="button" data-aju-bn="cart" aria-label="Cart">' + BN.cart + '<span class="mobile-bottom-badge" id="mobile-bottom-badge">0</span><span>Cart</span></button>' +
      '<button type="button" data-aju-bn="wa" class="aju-wa" aria-label="WhatsApp">' + BN.wa + '<span>WhatsApp</span></button>';
    nav.querySelectorAll("[data-aju-bn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var w = btn.getAttribute("data-aju-bn");
        if (w !== "wa") nav.querySelectorAll("[data-aju-bn]").forEach(function (x) { x.classList.toggle("active", x === btn); });
        if (w === "home") { savedOnly = false; if (qvOpen()) closeQuickView(); showLandingHome(); }
        else if (w === "search") {
          if (qvOpen()) closeQuickView();
          if (!document.body.classList.contains("catalog-mode")) openCatalog("all");
          ensureToolbar();
          var inp = $("aju-search-input");
          if (inp) { inp.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(function () { inp.focus({ preventScroll: true }); }, 350); }
        } else if (w === "saved") openSaved();
        else if (w === "cart") openCart();
        else if (w === "wa") {
          var msg = cart.length ? cartMessage() : "Hello AJ Scents & More, I would like to inquire about your products.";
          window.open(waUrl(msg), "_blank");
        }
      });
    });
    if (typeof updateCartCount === "function") updateCartCount();
  }

  /* ================= Wrap existing functions ================= */
  var originalOpenProduct = (typeof openProduct === "function") ? openProduct : null;
  if (originalOpenProduct) {
    openProduct = function (id) {
      if (openQuickView(id)) return;
      return originalOpenProduct.apply(this, arguments);
    };
  }
  if (typeof handleRoute === "function") {
    var origRoute = handleRoute;
    handleRoute = function () {
      var hash = location.hash || "";
      var shared = sharedQueryId();
      if (shared && !hash) {
        if (qvOpen() && qvProduct && String(qvProduct.id) === String(shared)) return;
        var sharedProduct = findP(shared);
        if (sharedProduct) {
          pendingShareLink = null;
          openQuickView(sharedProduct.id, { fromRoute: true });
          return;
        }
      } else if (hash && shared && pendingShareLink) {
        pendingShareLink = null;
      }
      if (hash.indexOf("#product-") === 0) {
        var id = parseInt(hash.replace("#product-", ""), 10);
        if (id && findP(id)) { openQuickView(id, { fromRoute: true }); return; }
      } else if (qvOpen()) {
        $("aju-qv").classList.remove("open");
        document.body.style.overflow = "";
      }
      return origRoute.apply(this, arguments);
    };
  }
  if (typeof getFilteredProducts === "function") {
    var origGFP = getFilteredProducts;
    getFilteredProducts = function () {
      var list = origGFP.apply(this, arguments);
      if (priceRange !== "all" && currentPrice === "all") list = list.filter(function (p) { return rangeMatch(p, priceRange); });
      if (ladiesStyle !== "all") list = list.filter(function (p) { return p.new2027 && p.style === ladiesStyle; });
      if (savedOnly) list = list.filter(function (p) { return isSaved(p.id); });
      return list;
    };
  }
  if (typeof productSearchBlob === "function") {
    var origBlob = productSearchBlob;
    productSearchBlob = function (p) {
      return origBlob.apply(this, arguments) + " sku" + String(p.id) + (p.sku ? " " + String(p.sku).toLowerCase() : "") + (p.style ? " " + p.style : "") + (p.new2027 ? " ladies 2027 new arrivals" : "");
    };
  }
  if (typeof scoreProductSearch === "function") {
    var origScore = scoreProductSearch;
    scoreProductSearch = function (p, query) {
      var q = String(query || "").trim();
      var m = q.match(/^(?:sku[\s:-]*)?aj[\s-]*(\d+)$/i) || q.match(/^sku[\s:-]*(\d+)$/i);
      if (m) return String(p.id) === m[1] ? 1000 : 0;
      var sc = origScore.apply(this, arguments);
      if (/^\d{3,}$/.test(q) && String(p.id) === q) return Math.max(sc, 1000);
      return sc;
    };
  }
  if (typeof renderCatalog === "function") {
    var origRC = renderCatalog;
    renderCatalog = function () {
      var r = origRC.apply(this, arguments);
      try {
        if (savedOnly && !$("products").querySelector(".product-card")) {
          $("products").innerHTML = '<div class="aju-empty" style="grid-column:1/-1">' + HEART_SVG + '<p>No saved items match these filters.</p><p style="font-size:.84rem">Tap the heart on any product to save it.</p></div>';
        }
        decorateCards($("products"));
        renderToolbar();
      } catch (e) { console.warn("aju catalog", e); }
      return r;
    };
  }
  if (typeof renderLuxSlider === "function") {
    var origLux = renderLuxSlider;
    renderLuxSlider = function () {
      var r = origLux.apply(this, arguments);
      try {
        var hero = $("lux-slides");
        if (hero) decorateCards(hero);
      } catch (e) {}
      return r;
    };
  }
  if (typeof renderFeatured === "function") {
    var origRF = renderFeatured;
    renderFeatured = function () { var r = origRF.apply(this, arguments); try { decorateCards($("featured-products")); } catch (e) {} return r; };
  }
  if (typeof renderRecent === "function") {
    var origRR = renderRecent;
    renderRecent = function () { var r = origRR.apply(this, arguments); try { decorateCards($("recent-products")); } catch (e) {} return r; };
  }
  if (typeof refreshUI === "function") {
    var origRefresh = refreshUI;
    refreshUI = function () {
      var r = origRefresh.apply(this, arguments);
      try { renderNY(); renderLadiesSpot(); syncSavedUI(); decorateCards(document); if (location.hash.indexOf("#product-") === 0 && !qvOpen()) handleRoute(); if (document.readyState !== "loading" && $("aju-qv")) openSharedQuery(); } catch (e) {}
      return r;
    };
  }
  if (typeof renderCartItems === "function") {
    var origRCI = renderCartItems;
    renderCartItems = function () { var r = origRCI.apply(this, arguments); try { upgradeCart(); paintFulfil(); decorateCartShares(); } catch (e) {} return r; };
  }
  if (typeof showLandingHome === "function") {
    var origSLH = showLandingHome;
    showLandingHome = function () { savedOnly = false; return origSLH.apply(this, arguments); };
  }

  function init() {
    try {
      ensureQV(); ensureSavedDrawer(); ensureToolbar(); upgradeCart(); decorateCartShares(); upgradeHeader(); upgradeBottomNav(); ensureNY();
      decorateCards(document); renderNY(); renderLadiesSpot(); syncSavedUI();
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && $("aju-saved-drawer") && $("aju-saved-drawer").classList.contains("open")) closeSaved();
      });
      var detailShare = document.querySelector(".share-row");
      if (detailShare && !$("pd-share")) {
        detailShare.insertAdjacentHTML("afterbegin", '<button type="button" class="aju-share-detail" id="pd-share" title="Share this product">' + SHARE_SVG + '<span>Share</span></button>');
      }
      // Deep link #product-ID opened before products finished loading.
      if (location.hash.indexOf("#product-") === 0 && allProducts().length) handleRoute();
      openSharedQuery();
    } catch (e) { console.warn("aju init", e); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  window.AJUpgrade = { openQuickView: openQuickView, openSaved: openSaved, saved: function () { return saved.slice(); }, cartMessage: cartMessage };
})();
