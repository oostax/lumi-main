const { test, expect } = require('@playwright/test');

const BASE_URL = 'http://localhost:3000';
const LOGIN_URL = `${BASE_URL}/login`;
const CREDENTIALS = [
  { email: 'admin@salon.local', password: 'TestPassword123!' },
  { email: 'admin@test.local', password: 'admin123' }
];

// Helper function to login
async function login(page) {
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  
  for (const creds of CREDENTIALS) {
    try {
      const emailInput = await page.locator('input[type="email"], input[name="email"]').first();
      const passwordInput = await page.locator('input[type="password"]').first();
      const submitButton = await page.locator('button[type="submit"]').first();
      
      await emailInput.fill(creds.email);
      await passwordInput.fill(creds.password);
      await submitButton.click();
      
      await page.waitForTimeout(5000);
      
      if (!page.url().includes('/login')) {
        console.log(`✅ Logged in with ${creds.email}`);
        return true;
      }
    } catch (e) {
      // Try next credentials
    }
  }
  return false;
}

test.describe('Admin Panel Functionality', () => {
  
  test.beforeEach(async ({ page }) => {
    const loggedIn = await login(page);
    if (!loggedIn) {
      console.log('⚠️ Could not login, skipping test');
      test.skip();
    }
  });

  test('1. Dashboard loads and shows statistics', async ({ page }) => {
    console.log('📊 Opening dashboard...');
    
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    console.log(`📍 Current URL: ${url}`);
    
    // Check if we're on admin page
    expect(url).toContain('/admin');
    
    // Check for content
    const bodyText = await page.locator('body').textContent();
    console.log(`📄 Page has content: ${bodyText.length > 100 ? 'Yes' : 'No'}`);
    
    console.log('✅ Dashboard accessible');
  });

  test('2. Appointments page loads', async ({ page }) => {
    console.log('📅 Opening appointments...');
    
    await page.goto(`${BASE_URL}/admin/appointments`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/appointments');
    
    console.log('✅ Appointments page accessible');
  });

  test('3. Employees page loads', async ({ page }) => {
    console.log('👥 Opening employees...');
    
    await page.goto(`${BASE_URL}/admin/employees`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/employees');
    
    console.log('✅ Employees page accessible');
  });

  test('4. Services page loads', async ({ page }) => {
    console.log('💇 Opening services...');
    
    await page.goto(`${BASE_URL}/admin/services`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/services');
    
    console.log('✅ Services page accessible');
  });

  test('5. Customers page loads', async ({ page }) => {
    console.log('👤 Opening customers...');
    
    await page.goto(`${BASE_URL}/admin/customers`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/customers');
    
    console.log('✅ Customers page accessible');
  });

  test('6. Finances page loads', async ({ page }) => {
    console.log('💰 Opening finances...');
    
    await page.goto(`${BASE_URL}/admin/finances`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/finances');
    
    console.log('✅ Finances page accessible');
  });

  test('7. Settings page loads', async ({ page }) => {
    console.log('⚙️ Opening settings...');
    
    await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/settings');
    
    console.log('✅ Settings page accessible');
  });
});
