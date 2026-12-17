/**
 * 平台层：Capacitor 原生能力的安全适配。
 * 浏览器或插件不可用时静默降级，不参与业务计算。
 */
const NativeBridge = {
  _appearanceInitialized: false,
  _nativeBackHandler: null,
  _backListenerAttached: false,

  lightImpact: function() {
    try {
      if (typeof capacitorHaptics === 'undefined' || !capacitorHaptics.Haptics) return;
      const style = capacitorHaptics.ImpactStyle.Light;
      Promise.resolve(capacitorHaptics.Haptics.impact({ style: style })).catch(function() {});
    } catch (_) {
      // Web 预览不支持触觉时忽略。
    }
  },

  /**
   * 注册原生返回键处理器（由入口层组装具体行为，平台层不感知页面业务）
   * @param {Function} handler - 返回 true 表示已消费返回键
   */
  registerNativeBackHandler: function(handler) {
    NativeBridge._nativeBackHandler = typeof handler === 'function' ? handler : null;
  },

  /**
   * 供原生层调用的返回键分发入口
   * @returns {boolean} 是否已消费返回键
   */
  handleNativeBack: function() {
    if (!NativeBridge._nativeBackHandler) return false;
    try {
      return NativeBridge._nativeBackHandler() === true;
    } catch (_) {
      return false;
    }
  },

  /**
   * 监听 Android 硬件返回键（Capacitor App 插件）。
   * 插件不可用（浏览器预览 / iOS）时静默跳过。
   */
  listenNativeBack: function() {
    if (NativeBridge._backListenerAttached) return;
    if (typeof capacitorApp === 'undefined' || !capacitorApp.App) return;
    NativeBridge._backListenerAttached = true;
    try {
      Promise.resolve(capacitorApp.App.addListener('backButton', function() {
        if (!NativeBridge.handleNativeBack()) {
          try { capacitorApp.App.exitApp(); } catch (_) {}
        }
      })).catch(function() {});
    } catch (_) {
      // 插件不可用时忽略。
    }
  },

  syncStatusBar: function(isDark) {
    try {
      if (typeof capacitorStatusBar === 'undefined' || !capacitorStatusBar.StatusBar) return;
      const StatusBar = capacitorStatusBar.StatusBar;
      const Style = capacitorStatusBar.Style;
      Promise.resolve(StatusBar.setStyle({
        style: isDark ? Style.Light : Style.Dark
      })).catch(function() {});
    } catch (_) {
      // Web 预览没有 StatusBar 实现。
    }
  },

  initAppearance: function() {
    if (NativeBridge._appearanceInitialized || typeof document === 'undefined') return;
    NativeBridge._appearanceInitialized = true;

    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const update = function() {
      const theme = document.documentElement.getAttribute('data-theme');
      const isDark = theme === 'dark' || (!theme && !!media && media.matches);
      NativeBridge.syncStatusBar(isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#141416' : '#F2F2F7');
    };

    if (media) {
      if (media.addEventListener) media.addEventListener('change', update);
      else if (media.addListener) media.addListener(update);
    }
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(update);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
    update();
  }
};
