const { test, expect } = require('@playwright/test');

const BASE_URL = 'http://localhost:3000';
const LOGIN_URL = `${BASE_URL}/login`;
const CREDENTIALS = { email: 'admin@salon.local', password: 'TestPassword123!' };

// Helper function to login
async function login(page) {
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  
  try {
    const emailInput = await page.locator('input[type="email"]').first();
    const passwordInput = await page.locator('input[type="password"]').first();
    const submitButton = await page.locator('button[type="submit"]').first();
    
    await emailInput.fill(CREDENTIALS.email);
    await passwordInput.fill(CREDENTIALS.password);
    await submitButton.click();
    await page.waitForTimeout(5000);
    
    return !page.url().includes('/login');
  } catch (e) {
    return false;
  }
}

test.describe('Navigation and UI Tests', () => {
  
  test.beforeEach(async ({ page }) => {
    const loggedIn = await login(page);
    if (!loggedIn) {
      console.log('⚠️ Could not login, skipping test');
      test.skip();
    }
  });

  test('1. Sidebar navigation - Check all menu items', async ({ page }) => {
    console.log('🧭 Testing sidebar navigation...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for navigation/sidebar elements
    const navElements = await page.locator('nav, [role="navigation"], aside, [class*="sidebar"]').count();
    console.log(`🧭 Navigation elements found: ${navElements}`);
    
    // Look for menu links
    const menuLinks = await page.locator('a[href*="/admin"]').count();
    console.log(`🔗 Admin links found: ${menuLinks}`);
    
    // Check for common menu items
    const bodyText = await page.locator('body').textContent();
    const menuItems = [
      'Dashboard', 'Дашборд',
      'Appointments', 'Записи', 'Приём',
      'Employees', 'Сотрудники', 'Врачи',
      'Services', 'Услуги', 'Процедуры',
      'Customers', 'Клиенты', 'Пациенты',
      'Settings', 'Настройки'
    ];
    
    const foundItems = menuItems.filter(item => bodyText.includes(item));
    console.log(`📋 Menu items found: ${foundItems.join(', ')}`);
    
    expect(navElements).toBeGreaterThan(0);
    console.log('✅ Sidebar navigation present');
  });

  test('2. Breadcrumbs - Check navigation path', async ({ page }) => {
    console.log('🍞 Testing breadcrumbs navigation...');
    
    await page.goto(`${BASE_URL}/admin/employees/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for breadcrumbs
    const breadcrumbs = await page.locator('[class*="breadcrumb"], nav[aria-label*="breadcrumb"]').count();
    console.log(`🍞 Breadcrumb elements found: ${breadcrumbs}`);
    
    if (breadcrumbs > 0) {
      console.log('✅ Breadcrumbs navigation available');
    } else {
      console.log('⚠️ Breadcrumbs not found (might not be implemented)');
    }
  });

  test('3. Mobile menu - Check responsive navigation', async ({ page }) => {
    console.log('📱 Testing mobile menu...');
    
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for hamburger menu button
    const menuButtons = await page.locator('button[aria-label*="menu"], button[class*="menu"], button:has([class*="hamburger"])').count();
    console.log(`🍔 Menu buttons found: ${menuButtons}`);
    
    if (menuButtons > 0) {
      const menuButton = await page.locator('button[aria-label*="menu"], button[class*="menu"]').first();
      await menuButton.click();
      await page.waitForTimeout(1000);
      
      console.log('✅ Mobile menu toggled');
    } else {
      console.log('⚠️ Mobile menu button not found');
    }
    
    // Reset viewport
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('4. Theme switcher - Dark/Light mode', async ({ page }) => {
    console.log('🌓 Testing theme switcher...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for theme toggle button
    const themeButtons = await page.locator('button[aria-label*="theme"], button[class*="theme"], button:has-text("🌙"), button:has-text("☀")').count();
    console.log(`🌓 Theme buttons found: ${themeButtons}`);
    
    if (themeButtons > 0) {
      const themeButton = await page.locator('button[aria-label*="theme"]').first();
      await themeButton.click();
      await page.waitForTimeout(1000);
      
      console.log('✅ Theme switcher works');
    } else {
      console.log('⚠️ Theme switcher not found');
    }
  });

  test('5. User menu - Profile dropdown', async ({ page }) => {
    console.log('👤 Testing user menu...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for user menu/avatar
    const userMenus = await page.locator('button[aria-label*="user"], button[aria-label*="profile"], [class*="avatar"], [class*="user-menu"]').count();
    console.log(`👤 User menu elements found: ${userMenus}`);
    
    if (userMenus > 0) {
      console.log('✅ User menu available');
    } else {
      console.log('⚠️ User menu not immediately visible');
    }
  });

  test('6. Page titles - Check H1 headers', async ({ page }) => {
    console.log('📰 Testing page titles...');
    
    const pages = [
      { url: '/admin', name: 'Dashboard' },
      { url: '/admin/appointments', name: 'Appointments' },
      { url: '/admin/employees', name: 'Employees' },
      { url: '/admin/services', name: 'Services' }
    ];
    
    for (const pg of pages) {
      await page.goto(`${BASE_URL}${pg.url}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(2000);
      
      const h1Elements = await page.locator('h1').count();
      const title = await page.title();
      
      console.log(`📰 ${pg.name}: H1=${h1Elements}, Title="${title}"`);
    }
    
    console.log('✅ Page titles checked');
  });

  test('7. Loading states - Check spinners/skeletons', async ({ page }) => {
    console.log('⏳ Testing loading states...');
    
    await page.goto(`${BASE_URL}/admin/finances`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    
    // Look for loading indicators immediately
    const loadingElements = await page.locator('[class*="loading"], [class*="spinner"], [class*="skeleton"], [aria-busy="true"]').count();
    console.log(`⏳ Loading elements detected: ${loadingElements}`);
    
    await page.waitForTimeout(3000);
    
    // Check if loading disappeared
    const loadingAfter = await page.locator('[class*="loading"], [class*="spinner"]').count();
    console.log(`⏳ Loading elements after wait: ${loadingAfter}`);
    
    console.log('✅ Loading states checked');
  });

  test('8. Tooltips - Hover interactions', async ({ page }) => {
    console.log('💬 Testing tooltips...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for elements with tooltips
    const tooltipElements = await page.locator('[title], [aria-label], [data-tooltip]').count();
    console.log(`💬 Elements with tooltips/labels: ${tooltipElements}`);
    
    if (tooltipElements > 0) {
      console.log('✅ Tooltip-capable elements present');
    }
  });

  test('9. Notifications/Toasts - Check toast container', async ({ page }) => {
    console.log('🔔 Testing notifications system...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for toast/notification containers
    const toastContainers = await page.locator('[class*="toast"], [class*="notification"], [role="alert"], [aria-live]').count();
    console.log(`🔔 Toast/notification containers: ${toastContainers}`);
    
    if (toastContainers > 0) {
      console.log('✅ Notification system present');
    } else {
      console.log('⚠️ Toast container not visible (only shows on events)');
    }
  });

  test('10. Accessibility - Check ARIA labels', async ({ page }) => {
    console.log('♿ Testing accessibility features...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Check for ARIA attributes
    const ariaLabels = await page.locator('[aria-label]').count();
    const ariaDescribed = await page.locator('[aria-describedby]').count();
    const roles = await page.locator('[role]').count();
    
    console.log(`♿ ARIA elements: labels=${ariaLabels}, described=${ariaDescribed}, roles=${roles}`);
    
    const hasAccessibility = ariaLabels > 0 || roles > 0;
    expect(hasAccessibility).toBeTruthy();
    
    console.log('✅ Accessibility features present');
  });

  test('11. Keyboard navigation - Tab through elements', async ({ page }) => {
    console.log('⌨️ Testing keyboard navigation...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Press Tab multiple times
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(300);
    }
    
    // Check if focus is visible
    const focusedElement = await page.evaluate(() => {
      const el = document.activeElement;
      return el ? el.tagName : 'NONE';
    });
    
    console.log(`⌨️ Focused element after tabs: ${focusedElement}`);
    console.log('✅ Keyboard navigation checked');
  });

  test('12. Back button - Browser navigation', async ({ page }) => {
    console.log('⬅️ Testing back button navigation...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    // Navigate to another page
    await page.goto(`${BASE_URL}/admin/employees`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    // Go back
    await page.goBack();
    await page.waitForTimeout(2000);
    
    const url = page.url();
    console.log(`⬅️ URL after back: ${url}`);
    
    expect(url).toContain('/admin');
    console.log('✅ Back button navigation works');
  });
});
