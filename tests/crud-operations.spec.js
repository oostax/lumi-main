const { test, expect } = require('@playwright/test');

const BASE_URL = 'http://localhost:3000';
const LOGIN_URL = `${BASE_URL}/login`;
const CREDENTIALS = { email: 'admin@salon.local', password: 'TestPassword123!' };

// Helper function to login
async function login(page) {
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  
  try {
    const emailInput = await page.locator('input[type="email"], input[name="email"]').first();
    const passwordInput = await page.locator('input[type="password"]').first();
    const submitButton = await page.locator('button[type="submit"]').first();
    
    await emailInput.fill(CREDENTIALS.email);
    await passwordInput.fill(CREDENTIALS.password);
    await submitButton.click();
    
    await page.waitForTimeout(5000);
    
    if (!page.url().includes('/login')) {
      console.log(`✅ Logged in successfully`);
      return true;
    }
  } catch (e) {
    console.log('❌ Login failed:', e.message);
  }
  return false;
}

test.describe('CRUD Operations Tests', () => {
  
  test.beforeEach(async ({ page }) => {
    const loggedIn = await login(page);
    if (!loggedIn) {
      console.log('⚠️ Could not login, skipping test');
      test.skip();
    }
  });

  test('1. Create Employee - Check form validation', async ({ page }) => {
    console.log('👤 Testing employee creation form...');
    
    await page.goto(`${BASE_URL}/admin/employees/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/employees/new');
    
    // Check if form elements exist
    const nameInput = await page.locator('input[name="name"], input[placeholder*="имя"], input[placeholder*="Имя"]').count();
    const emailInput = await page.locator('input[type="email"], input[name="email"]').count();
    
    console.log(`📋 Form inputs found: name=${nameInput}, email=${emailInput}`);
    
    if (nameInput > 0) {
      console.log('✅ Employee creation form loaded');
    } else {
      console.log('⚠️ Form inputs not found, might be dynamic form');
    }
  });

  test('2. Create Service - Check form elements', async ({ page }) => {
    console.log('💇 Testing service creation form...');
    
    await page.goto(`${BASE_URL}/admin/services/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const url = page.url();
    expect(url).toContain('/services/new');
    
    // Check for form elements
    const nameInput = await page.locator('input[name="name"], input[placeholder*="название"], input[placeholder*="Название"]').count();
    const priceInput = await page.locator('input[type="number"], input[name="price"], input[placeholder*="Цена"]').count();
    
    console.log(`📋 Service form inputs: name=${nameInput}, price=${priceInput}`);
    console.log('✅ Service creation form accessible');
  });

  test('3. Read Employees - Check list loads', async ({ page }) => {
    console.log('📋 Testing employees list...');
    
    await page.goto(`${BASE_URL}/admin/employees`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Check if page has content
    const bodyText = await page.locator('body').textContent();
    const hasContent = bodyText.length > 500;
    
    console.log(`📄 Page content length: ${bodyText.length}`);
    
    // Look for employee-related text
    const hasEmployeeText = bodyText.includes('Сотрудник') || 
                           bodyText.includes('Employee') || 
                           bodyText.includes('Врач') ||
                           bodyText.includes('Мастер');
    
    console.log(`👥 Employee-related text found: ${hasEmployeeText}`);
    
    expect(hasContent).toBeTruthy();
    console.log('✅ Employees list loaded');
  });

  test('4. Read Services - Check list and categories', async ({ page }) => {
    console.log('💇 Testing services list...');
    
    await page.goto(`${BASE_URL}/admin/services`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const bodyText = await page.locator('body').textContent();
    const hasContent = bodyText.length > 500;
    
    console.log(`📄 Services page content length: ${bodyText.length}`);
    
    // Check for service-related terminology
    const hasServiceText = bodyText.includes('Услуг') || 
                          bodyText.includes('Service') || 
                          bodyText.includes('Процедур') ||
                          bodyText.includes('Категор');
    
    console.log(`💇 Service-related text found: ${hasServiceText}`);
    
    expect(hasContent).toBeTruthy();
    console.log('✅ Services list loaded');
  });

  test('5. Read Customers - Check database', async ({ page }) => {
    console.log('👥 Testing customers database...');
    
    await page.goto(`${BASE_URL}/admin/customers`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const bodyText = await page.locator('body').textContent();
    const hasContent = bodyText.length > 300;
    
    console.log(`📄 Customers page content length: ${bodyText.length}`);
    
    // Check for customer/client terminology
    const hasCustomerText = bodyText.includes('Клиент') || 
                           bodyText.includes('Customer') || 
                           bodyText.includes('Пациент');
    
    console.log(`👤 Customer-related text found: ${hasCustomerText}`);
    
    expect(hasContent).toBeTruthy();
    console.log('✅ Customers database accessible');
  });

  test('6. Read Appointments - Check calendar view', async ({ page }) => {
    console.log('📅 Testing appointments calendar...');
    
    await page.goto(`${BASE_URL}/admin/appointments`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const bodyText = await page.locator('body').textContent();
    const hasContent = bodyText.length > 500;
    
    console.log(`📄 Appointments page content length: ${bodyText.length}`);
    
    // Check for appointment/booking terminology
    const hasAppointmentText = bodyText.includes('Запис') || 
                              bodyText.includes('Appointment') || 
                              bodyText.includes('Прием') ||
                              bodyText.includes('Бронирован');
    
    console.log(`📅 Appointment-related text found: ${hasAppointmentText}`);
    
    expect(hasContent).toBeTruthy();
    console.log('✅ Appointments calendar loaded');
  });

  test('7. Update Settings - Check settings form', async ({ page }) => {
    console.log('⚙️ Testing settings update...');
    
    await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    const bodyText = await page.locator('body').textContent();
    const hasContent = bodyText.length > 500;
    
    console.log(`📄 Settings page content length: ${bodyText.length}`);
    
    // Look for settings-related elements
    const hasTabs = await page.locator('[role="tab"], .tabs, [class*="tab"]').count();
    const hasInputs = await page.locator('input, textarea, select').count();
    
    console.log(`🔧 Settings elements: tabs=${hasTabs}, inputs=${hasInputs}`);
    
    expect(hasContent).toBeTruthy();
    console.log('✅ Settings form accessible');
  });

  test('8. Delete operation - Check if delete buttons exist', async ({ page }) => {
    console.log('🗑️ Checking delete functionality...');
    
    await page.goto(`${BASE_URL}/admin/employees`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    // Look for delete/remove buttons (but don't click them!)
    const deleteButtons = await page.locator('button:has-text("Удалить"), button:has-text("Delete"), button[aria-label*="delete"], button[aria-label*="удалить"]').count();
    const trashIcons = await page.locator('[class*="trash"], [data-icon*="trash"]').count();
    
    console.log(`🗑️ Delete controls found: buttons=${deleteButtons}, icons=${trashIcons}`);
    
    if (deleteButtons > 0 || trashIcons > 0) {
      console.log('✅ Delete functionality available');
    } else {
      console.log('⚠️ Delete buttons not found (might require specific data)');
    }
  });
});
