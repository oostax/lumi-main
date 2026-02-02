# 🧪 Testing Checklist - Multi-Tenant Demo Deployment

## Pre-Deployment Testing

### 1. Local Development Testing
- [ ] Run all unit tests: `python manage.py test`
- [ ] Check for migrations: `python manage.py makemigrations --check`
- [ ] Verify settings configuration for demo mode
- [ ] Test demo creation in local environment
- [ ] Verify database isolation between demos

### 2. Demo Creation Flow
- [ ] Access admin panel at `/admin/`
- [ ] Navigate to "Demo instances" section
- [ ] Click "Add Demo Instance"
- [ ] Fill in required fields:
  - [ ] Demo name
  - [ ] Company name (optional)
  - [ ] Expiration date
  - [ ] Database name (auto-generated)
- [ ] Click "Save"
- [ ] Verify success message appears
- [ ] Copy generated demo URL

### 3. Demo Access Testing
- [ ] Open demo URL in browser
- [ ] Verify demo loads without errors
- [ ] Check browser console for errors
- [ ] Verify no CORS issues
- [ ] Test login functionality
- [ ] Create test data in demo
- [ ] Verify data isolation (check other demos don't see this data)

### 4. URL Routing Verification
- [ ] Test path-based routing: `/demo/<demo_id>/`
- [ ] Verify all sub-routes work: `/demo/<demo_id>/dashboard/`, etc.
- [ ] Test static file serving in demo context
- [ ] Verify API endpoints work with demo prefix
- [ ] Test WebSocket connections (if applicable)

### 5. Middleware Testing
- [ ] Verify `DemoTenantMiddleware` correctly identifies demo requests
- [ ] Check `X-Demo-ID` header is properly extracted
- [ ] Verify database routing to correct demo database
- [ ] Test fallback to default database for non-demo requests
- [ ] Verify middleware doesn't interfere with admin panel

### 6. Database Testing
- [ ] Verify demo database is created automatically
- [ ] Check migrations are applied to demo database
- [ ] Test demo database isolation
- [ ] Verify data doesn't leak between demos
- [ ] Test demo database cleanup after expiration

### 7. Admin Panel Testing
- [ ] List all demo instances
- [ ] Filter demos by status (active/expired)
- [ ] Search demos by name/company
- [ ] View demo details
- [ ] Edit demo settings
- [ ] Delete demo instance
- [ ] Verify demo database is cleaned up on deletion

## Production Deployment Testing

### 8. Server Configuration
- [ ] Verify Nginx/Apache configuration
- [ ] Test reverse proxy setup
- [ ] Verify SSL/TLS certificates (if applicable)
- [ ] Check security headers
- [ ] Test load balancing (if applicable)

### 9. Performance Testing
- [ ] Test concurrent demo access
- [ ] Verify response times for demo requests
- [ ] Check database query optimization
- [ ] Monitor memory usage
- [ ] Test with multiple simultaneous users per demo

### 10. Security Testing
- [ ] Verify demos can't access each other's data
- [ ] Test SQL injection protection
- [ ] Verify XSS protection
- [ ] Check CSRF token validation
- [ ] Test authentication/authorization in demo context
- [ ] Verify sensitive data is not exposed in URLs

### 11. Edge Cases
- [ ] Test accessing non-existent demo
- [ ] Test accessing expired demo
- [ ] Test with invalid demo IDs
- [ ] Test with special characters in demo ID
- [ ] Test demo creation with duplicate names
- [ ] Test maximum concurrent demos

### 12. Monitoring & Logging
- [ ] Verify demo requests are logged
- [ ] Check error logging for demo-specific issues
- [ ] Test monitoring alerts for demo failures
- [ ] Verify analytics tracking for demos
- [ ] Check resource usage monitoring

## Post-Deployment Testing

### 13. Smoke Tests
- [ ] Create a new demo via admin panel
- [ ] Access demo URL
- [ ] Perform basic user workflow in demo
- [ ] Verify demo data isolation
- [ ] Check demo expiration handling

### 14. Integration Testing
- [ ] Test third-party integrations in demo context
- [ ] Verify email sending from demos
- [ ] Test file uploads in demos
- [ ] Verify payment processing (if applicable)
- [ ] Test API integrations

### 15. User Acceptance Testing
- [ ] Share demo with test users
- [ ] Collect feedback on demo experience
- [ ] Verify demo meets requirements
- [ ] Test demo on different devices
- [ ] Test demo on different browsers

## Regression Testing

### 16. Existing Functionality
- [ ] Verify main application still works
- [ ] Test admin panel for main app
- [ ] Verify API endpoints for main app
- [ ] Test user authentication for main app
- [ ] Verify existing features are not broken

## Documentation Verification

### 17. Documentation Completeness
- [ ] Verify deployment guide is accurate
- [ ] Test all documented commands
- [ ] Verify configuration examples work
- [ ] Check troubleshooting section
- [ ] Verify API documentation is updated

## Sign-off

### Final Checklist
- [ ] All critical tests passed
- [ ] No blocking issues identified
- [ ] Performance meets requirements
- [ ] Security audit completed
- [ ] Documentation reviewed and approved
- [ ] Stakeholder approval received

---

**Testing Completed By:** ___________________  
**Date:** ___________________  
**Sign-off:** ___________________  

## Notes
- Record any issues found during testing
- Document workarounds for known issues
- Update this checklist as needed
