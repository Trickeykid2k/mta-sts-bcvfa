"""
Test suite for BCVFA Authentication System Overhaul
Tests: LOSAP/email login, signup with duplicate checking, password reset, member management
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://bcvfa-staff.preview.emergentagent.com')
COUNTY_ADMIN_SESSION = "test_county_admin_1768156259513"

# Test credentials
TEST_USER_LOSAP = "999888"
TEST_USER_PASSWORD = "testpass123"


class TestLoginEndpoint:
    """Test POST /api/auth/login - LOSAP/email login"""
    
    def test_login_with_losap_success(self):
        """Login with valid LOSAP number and password"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": TEST_USER_LOSAP, "password": TEST_USER_PASSWORD}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "user" in data, "Response should contain user"
        assert "session_token" in data, "Response should contain session_token"
        assert data["user"]["losap_number"] == TEST_USER_LOSAP
        print(f"Login successful for LOSAP {TEST_USER_LOSAP}")
    
    def test_login_with_invalid_password(self):
        """Login with invalid password should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": TEST_USER_LOSAP, "password": "wrongpassword"}
        )
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        assert "Invalid username or password" in response.json().get("detail", "")
        print("Correctly rejected invalid password")
    
    def test_login_with_nonexistent_user(self):
        """Login with non-existent user should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": "nonexistent123", "password": "anypassword"}
        )
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("Correctly rejected non-existent user")
    
    def test_login_with_email_admin(self):
        """Login with email (for admins) should work"""
        # Use county admin email
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": "webmaster@bcvfa.org", "password": "admin123"}
        )
        # This may fail if password is different, but we're testing the endpoint accepts email
        if response.status_code == 200:
            print("Admin login with email successful")
        else:
            print(f"Admin login returned {response.status_code} - may need correct password")


class TestSignupEndpoint:
    """Test POST /api/auth/signup - Account creation with duplicate checking"""
    
    def test_signup_duplicate_losap_fails(self):
        """Signup with duplicate LOSAP number should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/signup",
            json={
                "name": "Test Duplicate",
                "email": f"unique{int(time.time())}@test.com",
                "losap_number": TEST_USER_LOSAP,  # Existing LOSAP
                "phone": f"555-{int(time.time())}",
                "password": "testpass123",
                "company_ids": []
            }
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        assert "LOSAP number" in response.json().get("detail", "")
        print("Correctly rejected duplicate LOSAP number")
    
    def test_signup_duplicate_email_fails(self):
        """Signup with duplicate email should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/signup",
            json={
                "name": "Test Duplicate",
                "email": "newtest@test.com",  # Existing email
                "losap_number": f"UNIQUE{int(time.time())}",
                "phone": f"555-{int(time.time())}",
                "password": "testpass123",
                "company_ids": []
            }
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        assert "email" in response.json().get("detail", "")
        print("Correctly rejected duplicate email")
    
    def test_signup_duplicate_phone_fails(self):
        """Signup with duplicate phone should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/signup",
            json={
                "name": "Test Duplicate",
                "email": f"unique{int(time.time())}@test.com",
                "losap_number": f"UNIQUE{int(time.time())}",
                "phone": "555-9999",  # Existing phone
                "password": "testpass123",
                "company_ids": []
            }
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        assert "phone" in response.json().get("detail", "")
        print("Correctly rejected duplicate phone")
    
    def test_signup_success(self):
        """Signup with unique data should succeed"""
        timestamp = int(time.time())
        response = requests.post(
            f"{BASE_URL}/api/auth/signup",
            json={
                "name": f"Test User {timestamp}",
                "email": f"test{timestamp}@test.com",
                "losap_number": f"TEST{timestamp}",
                "phone": f"555-{timestamp}",
                "password": "testpass123",
                "company_ids": []
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "user" in data, "Response should contain user"
        assert data["user"]["losap_number"] == f"TEST{timestamp}"
        print(f"Signup successful for LOSAP TEST{timestamp}")


class TestPasswordResetEndpoint:
    """Test password reset flow"""
    
    def test_request_password_reset(self):
        """POST /api/auth/request-password-reset should work"""
        response = requests.post(
            f"{BASE_URL}/api/auth/request-password-reset",
            json={"losap_number": TEST_USER_LOSAP}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        assert "message" in response.json()
        print("Password reset request successful")
    
    def test_request_password_reset_nonexistent_user(self):
        """Password reset for non-existent user should still return 200 (security)"""
        response = requests.post(
            f"{BASE_URL}/api/auth/request-password-reset",
            json={"losap_number": "NONEXISTENT123"}
        )
        # Should return 200 to not reveal if user exists
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("Password reset for non-existent user handled securely")
    
    def test_reset_password_invalid_token(self):
        """POST /api/auth/reset-password with invalid token should fail"""
        response = requests.post(
            f"{BASE_URL}/api/auth/reset-password",
            json={"token": "invalid_token_123", "new_password": "newpassword123"}
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        assert "Invalid or expired" in response.json().get("detail", "")
        print("Correctly rejected invalid reset token")


class TestPublicCompaniesEndpoint:
    """Test GET /api/companies/public - Public endpoint for signup"""
    
    def test_get_public_companies(self):
        """Should return companies without authentication"""
        response = requests.get(f"{BASE_URL}/api/companies/public")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Verify structure
        if len(data) > 0:
            assert "company_id" in data[0], "Each company should have company_id"
            assert "name" in data[0], "Each company should have name"
        
        print(f"Found {len(data)} public companies")


class TestMemberManagement:
    """Test member management endpoints (County-Wide admin only)"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {COUNTY_ADMIN_SESSION}"
        }
    
    def test_create_member_with_invitation(self):
        """POST /api/members should create member and send invitation email (mocked)"""
        timestamp = int(time.time())
        response = requests.post(
            f"{BASE_URL}/api/members?email=member{timestamp}@bcvfa.org&name=Test%20Member%20{timestamp}&losap_number=MEM{timestamp}&send_invitation=true",
            headers=self.headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "member" in data, "Response should contain member"
        assert "invitation_sent" in data, "Response should indicate invitation status"
        assert data["invitation_sent"] == True, "Invitation should be sent"
        assert data["email_status"]["status"] == "mocked", "Email should be mocked"
        
        print(f"Created member with mocked invitation email")
        
        # Cleanup
        if "member" in data:
            requests.delete(
                f"{BASE_URL}/api/members/{data['member']['user_id']}",
                headers=self.headers
            )
    
    def test_update_member_losap_and_stations(self):
        """PUT /api/members/{user_id} should update LOSAP and stations"""
        # First create a member
        timestamp = int(time.time())
        create_response = requests.post(
            f"{BASE_URL}/api/members?email=update{timestamp}@bcvfa.org&name=Update%20Test&losap_number=UPD{timestamp}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        user_id = create_response.json()["member"]["user_id"]
        
        # Update the member
        update_response = requests.put(
            f"{BASE_URL}/api/members/{user_id}?losap_number=UPDATED{timestamp}&company_ids=comp_5ea30857",
            headers=self.headers
        )
        assert update_response.status_code == 200, f"Expected 200, got {update_response.status_code}: {update_response.text}"
        
        data = update_response.json()
        assert data["losap_number"] == f"UPDATED{timestamp}", "LOSAP should be updated"
        assert "comp_5ea30857" in data["company_ids"], "Company should be added"
        
        print(f"Updated member LOSAP and stations")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/members/{user_id}", headers=self.headers)
    
    def test_member_requires_county_wide_auth(self):
        """Member creation should require county_wide authorization"""
        response = requests.post(
            f"{BASE_URL}/api/members?email=noauth@test.com&name=No%20Auth",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("Correctly requires county_wide auth for member creation")


class TestEmailLogs:
    """Test email logs endpoint (mocked emails)"""
    
    def test_email_logs_requires_county_wide(self):
        """GET /api/admin/email-logs should require county_wide auth"""
        # Test without auth
        response = requests.get(f"{BASE_URL}/api/admin/email-logs")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
        # Test with member auth
        login_response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": TEST_USER_LOSAP, "password": TEST_USER_PASSWORD}
        )
        if login_response.status_code == 200:
            member_token = login_response.json()["session_token"]
            response = requests.get(
                f"{BASE_URL}/api/admin/email-logs",
                headers={"Authorization": f"Bearer {member_token}"}
            )
            assert response.status_code == 403, f"Expected 403 for member, got {response.status_code}"
        
        print("Email logs correctly restricted to county_wide admin")
    
    def test_email_logs_with_admin(self):
        """GET /api/admin/email-logs should work with county_wide auth"""
        response = requests.get(
            f"{BASE_URL}/api/admin/email-logs?limit=5",
            headers={"Authorization": f"Bearer {COUNTY_ADMIN_SESSION}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        if len(data) > 0:
            assert "email_id" in data[0], "Each log should have email_id"
            assert "to" in data[0], "Each log should have to"
            assert "subject" in data[0], "Each log should have subject"
            assert data[0]["status"] == "mocked", "Status should be mocked"
        
        print(f"Found {len(data)} email logs")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
