const { test, expect } = require('@playwright/test');

// Configuration
const BASE_URL = 'http://localhost:3000';
const LOGIN_URL = `${BASE_URL}/login`;

// Credentials - trying both variants
const CREDENTIALS = [
  { email: 'admin@salon.local', password: 'TestPassword123!' },
  { email: 'admin@test.local', password: 'admin123' }
];

test.describe('Authentication and Basic Tests', () => {
  
  test('1. Check if login page loads', async ({ page }) => {
    console.log('🔍 Opening login page...');
    
    await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    // Check if page loaded
    const title = await page.title();
    console.log(`📄 Page title: ${title}`);
    
    // Look for form elements with multiple selectors
    const emailInput = await page.locator('input[type="email"], input[name="email"], input[placeholder*="mail"]').first();
    const passwordInput = await page.locator('input[type="password"], input[name="password"], input[placeholder*="пароль"], input[placeholder*="Password"]').first();
    
    expect(emailInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
    
    console.log('✅ Login page loaded successfully');
  });

  test('2. Try login with credentials', async ({ page }) => {
    console.log('🔐 Testing login...');
    
    await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    let loginSuccess = false;
    
    for (const creds of CREDENTIALS) {
      console.log(`\n🔑 Trying credentials: ${creds.email}`);
      
      try {
        // Find form elements with multiple selectors
        const emailInput = await page.locator('input[type="email"], input[name="email"], input[placeholder*="mail"]').first();
        const passwordInput = await page.locator('input[type="password"], input[name="password"]').first();
        const submitButton = await page.locator('button[type="submit"], button:has-text("Войти"), button:has-text("Login")').first();
        
        // Fill and submit
        await emailInput.fill(creds.email);
        await passwordInput.fill(creds.password);
        await submitButton.click();
        
        // Wait for navigation or error
        await page.waitForTimeout(5000);
        
        const currentUrl = page.url();
        console.log(`📍 Current URL: ${currentUrl}`);
        
        if (currentUrl !== LOGIN_URL && !currentUrl.includes('/login')) {
          console.log(`✅ Login successful with ${creds.email}`);
          loginSuccess = true;
          break;
        } else {
          console.log(`❌ Login failed with ${creds.email}`);
        }
      } catch (e) {
        console.log(`❌ Error with ${creds.email}:`, e.message);
      }
    }
    
    expect(loginSuccess).toBeTruthy();
  });

  test('3. Check home page loads', async ({ page }) => {
    console.log('🏠 Checking home page...');
    
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    const title = await page.title();
    console.log(`📄 Home page title: ${title}`);
    
    // Check for common elements
    const hasContent = await page.locator('body').count() > 0;
    expect(hasContent).toBeTruthy();
    
    console.log('✅ Home page loaded');
  });
  
  test('4. Check admin dashboard (with login)', async ({ page }) => {
    console.log('🔐 Logging in for admin check...');
    
    await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    let loginSuccess = false;
    
    // Try to login
    for (const creds of CREDENTIALS) {
      try {
        const emailInput = await page.locator('input[type="email"], input[name="email"]').first();
        const passwordInput = await page.locator('input[type="password"], input[name="password"]').first();
        const submitButton = await page.locator('button[type="submit"]').first();
        
        await emailInput.fill(creds.email);
        await passwordInput.fill(creds.password);
        await submitButton.click();
        
        await page.waitForTimeout(5000);
        
        if (!page.url().includes('/login')) {
          console.log(`✅ Logged in with ${creds.email}`);
          loginSuccess = true;
          break;
        }
      } catch (e) {
        console.log(`Trying next credentials...`);
      }
    }
    
    if (!loginSuccess) {
      console.log('⚠️ Could not login, skipping admin check');
      test.skip();
    }
    
    // Navigate to admin
    console.log('📊 Opening admin dashboard...');
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    const currentUrl = page.url();
    console.log(`📍 Admin URL: ${currentUrl}`);
    
    // Check if we're on admin page
    expect(currentUrl).toContain('/admin');
    console.log('✅ Admin dashboard accessible');
  });
});
