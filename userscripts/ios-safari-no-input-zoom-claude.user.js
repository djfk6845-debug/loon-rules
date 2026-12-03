// ==UserScript==
// @name         iOS Safari 缩放页面禁止输入框放大 claude
// @namespace    local-safari-pagezoom-no-autozoom
// @version      2.2
// @description  适配 Safari 网页缩放（75%/85%等），点输入框时不让页面自动放大。含左上角诊断提示条（DEBUG）
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // 确认好用后，把下面改成 false 就不再显示左上角提示条
  const DEBUG = true;

  const STYLE_ID = 'ios-safari-no-input-zoom-v22';
  const EDITABLE = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="image"]):not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';

  let styleMode = 'none';
  let badge = null;
  let badgeTimer = 0;

  function getZoom() {
    const landscape = window.innerWidth > window.innerHeight;
    const deviceWidth = landscape
      ? Math.max(screen.width, screen.height)
      : Math.min(screen.width, screen.height);
    const w = window.innerWidth;
    if (!deviceWidth || !w) return 1;
    return Math.max(0.35, Math.min(1, deviceWidth / w));
  }

  function lockOneMeta(meta) {
    const content = meta.getAttribute('content') || '';
    if (/maximum-scale\s*=\s*1(\.0+)?\s*(,|$)/i.test(content) && /user-scalable\s*=\s*(no|0)/i.test(content)) return;
    let c = content
      .replace(/,?\s*maximum-scale\s*=\s*[^,]*/gi, '')
      .replace(/,?\s*user-scalable\s*=\s*[^,]*/gi, '')
      .replace(/^\s*,\s*/, '')
      .trim();
    c = c ? c + ', maximum-scale=1, user-scalable=no' : 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no';
    meta.setAttribute('content', c);
  }

  function lockViewport() {
    document.querySelectorAll('meta[name="viewport" i]').forEach(lockOneMeta);
  }

  function buildCss() {
    const px = Math.ceil(16 / getZoom());
    return EDITABLE + ' { font-size: max(' + px + 'px, 1em) !important; }';
  }

  let sheet = null;
  function updateStyle() {
    const css = buildCss();
    try {
      if ('adoptedStyleSheets' in document && typeof CSSStyleSheet === 'function') {
        if (!sheet) {
          sheet = new CSSStyleSheet();
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        }
        sheet.replaceSync(css);
        styleMode = 'adopted';
        return;
      }
    } catch (e) {}
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    if (style.textContent !== css) style.textContent = css;
    styleMode = 'tag';
  }

  function fixElement(el) {
    if (!el || el.nodeType !== 1) return;
    const target = el.closest ? el.closest(EDITABLE) : null;
    if (!target) return;
    const zoom = getZoom();
    const fs = parseFloat(getComputedStyle(target).fontSize) || 0;
    if (fs * zoom < 16) {
      target.style.setProperty('font-size', Math.ceil(16 / zoom) + 'px', 'important');
      if (styleMode.indexOf('+inline') < 0) styleMode += '+inline';
    }
    return target;
  }

  function showBadge(text) {
    if (!DEBUG) return;
    if (!badge) {
      badge = document.createElement('div');
      badge.style.cssText = 'position:fixed;left:4px;top:4px;z-index:2147483647;max-width:92vw;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.78);color:#fff;font:11px/1.4 monospace;pointer-events:none;white-space:pre-wrap;word-break:break-all;';
    }
    badge.textContent = text;
    if (!badge.isConnected) document.documentElement.appendChild(badge);
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => badge && badge.remove(), 6000);
  }

  function report(tag, el) {
    const meta = document.querySelector('meta[name="viewport" i]');
    const fs = el ? getComputedStyle(el).fontSize : '-';
    showBadge(
      'v2.2 ' + tag + '\n' +
      'zoom=' + getZoom().toFixed(2) + ' inner=' + window.innerWidth + ' scr=' + screen.width + '\n' +
      'meta=' + (meta ? meta.getAttribute('content') : '无') + '\n' +
      'font=' + fs + ' style=' + styleMode + '\n' +
      'tag=' + (el ? el.tagName + (el.isContentEditable ? '[ce]' : '') : '-')
    );
  }

  function apply() {
    lockViewport();
    updateStyle();
  }

  apply();

  function onTouch(e) {
    apply();
    fixElement(e.target);
  }
  document.addEventListener('touchstart', onTouch, { passive: true, capture: true });
  document.addEventListener('pointerdown', onTouch, { passive: true, capture: true });
  document.addEventListener('focusin', (e) => {
    apply();
    const t = fixElement(e.target);
    if (t) report('focus', t);
  }, true);

  function watchHead() {
    const head = document.head;
    if (!head) return false;
    new MutationObserver(lockViewport).observe(head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['content', 'name']
    });
    return true;
  }
  if (!watchHead()) {
    const boot = new MutationObserver(() => {
      if (watchHead()) {
        boot.disconnect();
        apply();
      }
    });
    boot.observe(document.documentElement, { childList: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    apply();
    report('loaded', null);
  });
  window.addEventListener('load', apply);
  window.addEventListener('resize', updateStyle);
  window.addEventListener('orientationchange', () => setTimeout(updateStyle, 150));
})();
