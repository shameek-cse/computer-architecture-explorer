import { initOverview } from './overview.js';
import { initCacheSimulator } from './cache.js';
import { initVirtualMemory } from './virtual.js';
import { initDatapath } from './datapath.js';
import { initReadWriteLab } from './rw.js';
import { initQuiz } from './quiz.js';

function switchTab(tabId) {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
}

function initNavigation() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-jump], [data-jump-card]').forEach(el => {
    el.addEventListener('click', () => {
      const target = el.dataset.jump || el.dataset.jumpCard;
      switchTab(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function initThemeToggle() {
  const toggleBtn = document.getElementById('theme-toggle');
  const iconEl = document.getElementById('theme-icon');
  toggleBtn.addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
    html.dataset.theme = next;
    iconEl.textContent = next === 'dark' ? '☀' : '☾';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initThemeToggle();
  initOverview();
  initCacheSimulator();
  initVirtualMemory();
  initDatapath();
  initReadWriteLab();
  initQuiz();
});
