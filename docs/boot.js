/* 最先跑：打开云同步，按上次选的外观上色，开场那一下用改过的名字；界面出来后把开场去掉 */
window.__tnWeb = 1; window.__resources = {};
{
  let s = {}; try { s = JSON.parse(localStorage.getItem('fp_planner_v2' + (window.__tnCopy ? '_' + window.__tnCopy.at : '')) || '{}') || {}; } catch (e) {}
  const h = document.documentElement; if (s.theme === 'light') h.setAttribute('data-theme', 'light');
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('tn-splash'); if (!el) return; if (s.appName) el.lastElementChild.textContent = s.appName;
    const ob = new MutationObserver(() => { if (document.querySelector('#dc-root #tn-root')) { ob.disconnect(); el.remove(); } }); ob.observe(document.body, { childList:true, subtree:true });
  });
}
