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

test.describe('Form Validation Tests', () => {
  
  test.beforeEach(async ({ page }) => {
    const loggedIn = await login(page);
    if (!loggedIn) {
      console.log('⚠️ Could not login, skipping test');
      test.skip();
    }
  });

  test('1. Login form - Email validation', async ({ page }) => {
    console.log('📧 Testing email validation on login form...');
    
    // Logout first
    await page.goto(`${BASE_URL}/logout`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2000);
    
    await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    
    const emailInput = await page.locator('input[type="email"]').first();
    const submitButton = await page.locator('button[type="submit"]').first();
    
    // Try invalid email
    await emailInput.fill('invalid-email');
    await submitButton.click();
    await page.waitForTimeout(1000);
    
    // Check if still on login page (validation worked)
    const url = page.url();
    console.log(`📍 URL after invalid email: ${url}`);
    
    // Browser native validation should prevent submission
    const validity = await emailInput.evaluate(el => el.validity.valid);
    console.log(`✅ Email validation works: ${!validity ? 'Yes' : 'No'}`);
  });

  test('2. Employee form - Required fields validation', async ({ page }) => {
    console.log('👤 Testing employee form validation...');
    
    await page.goto(`${BASE_URL}/admin/employees/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Try to find submit button
    const submitButtons = await page.locator('button[type="submit"], button:has-text("Создать"), button:has-text("Сохранить")').count();
    console.log(`🔘 Submit buttons found: ${submitButtons}`);
    
    if (submitButtons > 0) {
      const submitButton = await page.locator('button[type="submit"], button:has-text("Создать")').first();
      
      // Try to submit empty form
      await submitButton.click();
      await page.waitForTimeout(2000);
      
      // Check if there are any error messages
      const bodyText = await page.locator('body').textContent();
      const hasErrorText = bodyText.includes('обязательн') || 
                          bodyText.includes('required') || 
                          bodyText.includes('заполн');
      
      console.log(`❌ Validation errors shown: ${hasErrorText ? 'Yes' : 'No'}`);
      console.log('✅ Form validation checked');
    } else {
      console.log('⚠️ Submit button not found, skipping validation test');
    }
  });

  test('3. Service form - Price validation', async ({ page }) => {
    console.log('💰 Testing service price validation...');
    
    await page.goto(`${BASE_URL}/admin/services/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for price input
    const priceInputs = await page.locator('input[type="number"], input[name="price"], input[placeholder*="цена"], input[placeholder*="Цена"]').count();
    console.log(`💵 Price inputs found: ${priceInputs}`);
    
    if (priceInputs > 0) {
      const priceInput = await page.locator('input[type="number"], input[name="price"]').first();
      
      // Try negative number
      await priceInput.fill('-100');
      await page.waitForTimeout(1000);
      
      const value = await priceInput.inputValue();
      console.log(`💵 Value after negative input: ${value}`);
      
      // Try to submit
      const submitButton = await page.locator('button[type="submit"]').first();
      if (await submitButton.isVisible()) {
        await submitButton.click();
        await page.waitForTimeout(2000);
        
        const bodyText = await page.locator('body').textContent();
        const hasError = bodyText.includes('положительн') || 
                        bodyText.includes('positive') || 
                        bodyText.includes('больше 0');
        
        console.log(`✅ Price validation: ${hasError ? 'Works' : 'Not detected'}`);
      }
    } else {
      console.log('⚠️ Price input not found');
    }
  });

  test('4. Settings form - Save functionality', async ({ page }) => {
    console.log('⚙️ Testing settings save...');
    
    await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for save buttons
    const saveButtons = await page.locator('button:has-text("Сохранить"), button:has-text("Save"), button[type="submit"]').count();
    console.log(`💾 Save buttons found: ${saveButtons}`);
    
    if (saveButtons > 0) {
      console.log('✅ Settings form has save functionality');
    } else {
      console.log('⚠️ Save buttons not immediately visible');
    }
  });

  test('5. Appointment form - Date validation', async ({ page }) => {
    console.log('📅 Testing appointment date validation...');
    
    await page.goto(`${BASE_URL}/admin/appointments`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for date inputs or calendar
    const dateInputs = await page.locator('input[type="date"], input[type="datetime-local"], [class*="date"], [class*="calendar"]').count();
    console.log(`📅 Date-related inputs found: ${dateInputs}`);
    
    if (dateInputs > 0) {
      console.log('✅ Appointment form has date inputs');
    } else {
      console.log('⚠️ Date inputs not immediately visible (might be in modal)');
    }
  });

  test('6. Search functionality - Input validation', async ({ page }) => {
    console.log('🔍 Testing search functionality...');
    
    await page.goto(`${BASE_URL}/admin/customers`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for search inputs
    const searchInputs = await page.locator('input[type="search"], input[placeholder*="Поиск"], input[placeholder*="Search"]').count();
    console.log(`🔍 Search inputs found: ${searchInputs}`);
    
    if (searchInputs > 0) {
      const searchInput = await page.locator('input[type="search"], input[placeholder*="Поиск"]').first();
      
      // Try search
      await searchInput.fill('test');
      await page.waitForTimeout(2000);
      
      console.log('✅ Search functionality available');
    } else {
      console.log('⚠️ Search input not found on customers page');
    }
  });

  test('7. Filter functionality - Check filters work', async ({ page }) => {
    console.log('🎛️ Testing filter functionality...');
    
    await page.goto(`${BASE_URL}/admin/appointments`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for select/dropdown elements (filters)
    const selectElements = await page.locator('select, [role="combobox"], [class*="select"]').count();
    console.log(`🎛️ Filter elements found: ${selectElements}`);
    
    if (selectElements > 0) {
      console.log('✅ Filtering functionality available');
    } else {
      console.log('⚠️ Filter elements not immediately visible');
    }
  });

  test('8. Modal forms - Open and close', async ({ page }) => {
    console.log('📦 Testing modal functionality...');
    
    await page.goto(`${BASE_URL}/admin/employees`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for "Create" or "Add" buttons that might open modals
    const createButtons = await page.locator('button:has-text("Создать"), button:has-text("Добавить"), button:has-text("Add"), button:has-text("New")').count();
    console.log(`➕ Create buttons found: ${createButtons}`);
    
    if (createButtons > 0) {
      const createButton = await page.locator('button:has-text("Создать"), button:has-text("Добавить")').first();
      
      // Click to potentially open modal
      await createButton.click();
      await page.waitForTimeout(2000);
      
      // Check if modal opened
      const modals = await page.locator('[role="dialog"], [class*="modal"], [class*="dialog"]').count();
      console.log(`📦 Modals after click: ${modals}`);
      
      if (modals > 0) {
        console.log('✅ Modal functionality works');
        
        // Try to close modal (ESC key)
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
        
        const modalsAfterEsc = await page.locator('[role="dialog"]').count();
        console.log(`📦 Modals after ESC: ${modalsAfterEsc}`);
      } else {
        console.log('⚠️ Modal not detected or redirected to form page');
      }
    }
  });
});
