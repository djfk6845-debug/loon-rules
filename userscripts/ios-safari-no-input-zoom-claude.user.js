// ==UserScript==
// @name         iOS Safari 缩放页面禁止输入框放大 claude
// @namespace    local-safari-pagezoom-no-autozoom
// @version      2.1
// @description  适配 Safari 网页缩放（75%/85%等），按真实缩放比例补偿输入框字号，并给页面自带的 viewport 加上 maximum-scale=1
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STYLE_ID = 'ios-safari-no-input-zoom-v21';

  function getRealPageZoom() {
    const isLandscape = window.innerWidth > window.innerHeight;
    const deviceWidth = isLandscape
      ? Math.max(screen.width, screen.height)
      : Math.min(screen.width, screen.height);
    const viewportWidth = window.innerWidth;
    if (!deviceWidth || !viewportWidth) return 1;
    return Math.max(0.35, Math.min(1, deviceWidth / viewportWidth));
  }

  function lockOneMeta(meta) {
    const content = meta.getAttribute('content') || '';
    if (/maximum-scale\s*=\s*1(\.0+)?\s*(,|$)/i.test(content)) return;
    const cleaned = content.replace(/,?\s*maximum-scale\s*=\s*[^,]*/gi, '').replace(/^\s*,\s*/, '').trim();
    meta.setAttribute('content', cleaned ? cleaned + ', maximum-scale=1' : 'width=device-width, initial-scale=1, maximum-scale=1');
  }

  function lockViewport() {
    document.querySelectorAll('meta[name="viewport" i]').forEach(lockOneMeta);
  }

  function updateStyle() {
    const zoom = getRealPageZoom();
    let style = document.getElementById(STYLE_ID);
    if (zoom >= 0.99) {
      if (style) style.textContent = '';
      return;
    }
    const targetPx = Math.ceil(16 / zoom);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    const css = `
      input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="image"]):not([type="hidden"]),
      textarea, select {
        font-size: max(${targetPx}px, 1em) !important;
      }
    `;
    if (style.textContent !== css) style.textContent = css;
  }

  function apply() {
    lockViewport();
    updateStyle();
  }

  apply();

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1 && (n.tagName === 'META' || n.tagName === 'HEAD')) {
          lockViewport();
          return;
        }
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener('DOMContentLoaded', apply);
  window.addEventListener('load', () => {
    apply();
    observer.disconnect();
  });
  window.addEventListener('resize', updateStyle);
  window.addEventListener('orientationchange', () => setTimeout(updateStyle, 150));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateStyle);
  }
})();
