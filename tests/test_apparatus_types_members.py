"""
Test suite for Apparatus Types and Member Management endpoints
Tests the new CRUD operations for apparatus types and member create/delete functionality
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://bcvfa-staff.preview.emergentagent.com')
SESSION_TOKEN = "test_county_admin_1768156259513"

class TestApparatusTypes:
    """Test Apparatus Types CRUD operations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {SESSION_TOKEN}"
        }
    
    def test_get_apparatus_types(self):
        """GET /api/apparatus-types - should return list of apparatus types"""
        response = requests.get(
            f"{BASE_URL}/api/apparatus-types",
            headers=self.headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Check default types exist
        type_names = [t.get('name', '').lower() for t in data]
        print(f"Found {len(data)} apparatus types: {[t.get('name') for t in data]}")
        
        # Verify structure of each type
        for t in data:
            assert 'id' in t, "Each type should have an id"
            assert 'name' in t, "Each type should have a name"
    
    def test_add_apparatus_type(self):
        """POST /api/apparatus-types - should add a new apparatus type"""
        test_name = f"TestType_{int(time.time())}"
        test_desc = "Test apparatus type for automated testing"
        
        response = requests.post(
            f"{BASE_URL}/api/apparatus-types?name={test_name}&description={test_desc}",
            headers=self.headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get('name') == test_name, f"Expected name {test_name}, got {data.get('name')}"
        assert data.get('description') == test_desc, f"Expected description {test_desc}, got {data.get('description')}"
        assert 'id' in data, "Response should include id"
        
        print(f"Created apparatus type: {data}")
        
        # Store for cleanup
        self.created_type_id = data.get('id')
        return data
    
    def test_add_duplicate_apparatus_type_fails(self):
        """POST /api/apparatus-types - should fail for duplicate type"""
        # First, get existing types
        response = requests.get(
            f"{BASE_URL}/api/apparatus-types",
            headers=self.headers
        )
        types = response.json()
        
        if types:
            existing_name = types[0].get('name')
            # Try to add duplicate
            response = requests.post(
                f"{BASE_URL}/api/apparatus-types?name={existing_name}",
                headers=self.headers
            )
            assert response.status_code == 400, f"Expected 400 for duplicate, got {response.status_code}"
            print(f"Correctly rejected duplicate type: {existing_name}")
    
    def test_update_apparatus_type(self):
        """PUT /api/apparatus-types/{type_id} - should update apparatus type name"""
        # First create a type to update
        test_name = f"UpdateTest_{int(time.time())}"
        create_response = requests.post(
            f"{BASE_URL}/api/apparatus-types?name={test_name}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        created = create_response.json()
        type_id = created.get('id')
        
        # Update the type
        new_name = f"Updated_{int(time.time())}"
        new_desc = "Updated description"
        update_response = requests.put(
            f"{BASE_URL}/api/apparatus-types/{type_id}?name={new_name}&description={new_desc}",
            headers=self.headers
        )
        assert update_response.status_code == 200, f"Expected 200, got {update_response.status_code}: {update_response.text}"
        
        updated = update_response.json()
        assert updated.get('name') == new_name, f"Expected name {new_name}, got {updated.get('name')}"
        print(f"Updated apparatus type: {type_id} -> {new_name}")
        
        # Cleanup - delete the type
        requests.delete(f"{BASE_URL}/api/apparatus-types/{type_id}", headers=self.headers)
    
    def test_update_nonexistent_type_fails(self):
        """PUT /api/apparatus-types/{type_id} - should fail for non-existent type"""
        response = requests.put(
            f"{BASE_URL}/api/apparatus-types/nonexistent_type_id?name=Test",
            headers=self.headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Correctly returned 404 for non-existent type")
    
    def test_delete_apparatus_type(self):
        """DELETE /api/apparatus-types/{type_id} - should delete apparatus type"""
        # First create a type to delete
        test_name = f"DeleteTest_{int(time.time())}"
        create_response = requests.post(
            f"{BASE_URL}/api/apparatus-types?name={test_name}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        created = create_response.json()
        type_id = created.get('id')
        
        # Delete the type
        delete_response = requests.delete(
            f"{BASE_URL}/api/apparatus-types/{type_id}",
            headers=self.headers
        )
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}: {delete_response.text}"
        
        data = delete_response.json()
        assert 'message' in data, "Response should include message"
        print(f"Deleted apparatus type: {type_id}")
        
        # Verify deletion - type should not be in list
        get_response = requests.get(f"{BASE_URL}/api/apparatus-types", headers=self.headers)
        types = get_response.json()
        type_ids = [t.get('id') for t in types]
        assert type_id not in type_ids, "Deleted type should not be in list"
    
    def test_delete_nonexistent_type_fails(self):
        """DELETE /api/apparatus-types/{type_id} - should fail for non-existent type"""
        response = requests.delete(
            f"{BASE_URL}/api/apparatus-types/nonexistent_type_id",
            headers=self.headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Correctly returned 404 for non-existent type deletion")


class TestMemberManagement:
    """Test Member Create/Delete operations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {SESSION_TOKEN}"
        }
    
    def test_create_member(self):
        """POST /api/members - should create a new member"""
        test_email = f"test.member.{int(time.time())}@bcvfa.org"
        test_name = f"Test Member {int(time.time())}"
        
        response = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}&admin_level=member",
            headers=self.headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get('email') == test_email, f"Expected email {test_email}, got {data.get('email')}"
        assert data.get('name') == test_name, f"Expected name {test_name}, got {data.get('name')}"
        assert data.get('admin_level') == 'member', f"Expected admin_level member, got {data.get('admin_level')}"
        assert 'user_id' in data, "Response should include user_id"
        
        print(f"Created member: {data.get('user_id')} - {test_email}")
        
        # Store for cleanup
        self.created_user_id = data.get('user_id')
        return data
    
    def test_create_member_with_optional_fields(self):
        """POST /api/members - should create member with LOSAP and phone"""
        test_email = f"test.member.full.{int(time.time())}@bcvfa.org"
        test_name = f"Test Full Member {int(time.time())}"
        test_losap = f"LOSAP{int(time.time())}"
        test_phone = "410-555-1234"
        
        response = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}&losap_number={test_losap}&phone={test_phone}&admin_level=officer",
            headers=self.headers
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get('losap_number') == test_losap, f"Expected LOSAP {test_losap}, got {data.get('losap_number')}"
        assert data.get('phone') == test_phone, f"Expected phone {test_phone}, got {data.get('phone')}"
        assert data.get('admin_level') == 'officer', f"Expected admin_level officer, got {data.get('admin_level')}"
        
        print(f"Created member with full details: {data.get('user_id')}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/members/{data.get('user_id')}", headers=self.headers)
    
    def test_create_duplicate_member_fails(self):
        """POST /api/members - should fail for duplicate email"""
        # First create a member
        test_email = f"test.duplicate.{int(time.time())}@bcvfa.org"
        test_name = "Duplicate Test"
        
        response1 = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}",
            headers=self.headers
        )
        assert response1.status_code == 200
        user_id = response1.json().get('user_id')
        
        # Try to create duplicate
        response2 = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name=Another Name",
            headers=self.headers
        )
        assert response2.status_code == 400, f"Expected 400 for duplicate, got {response2.status_code}"
        print(f"Correctly rejected duplicate email: {test_email}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/members/{user_id}", headers=self.headers)
    
    def test_delete_member(self):
        """DELETE /api/members/{user_id} - should delete a member"""
        # First create a member to delete
        test_email = f"test.delete.{int(time.time())}@bcvfa.org"
        test_name = "Delete Test Member"
        
        create_response = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        user_id = create_response.json().get('user_id')
        
        # Delete the member
        delete_response = requests.delete(
            f"{BASE_URL}/api/members/{user_id}",
            headers=self.headers
        )
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}: {delete_response.text}"
        
        data = delete_response.json()
        assert 'message' in data, "Response should include message"
        print(f"Deleted member: {user_id}")
        
        # Verify deletion - user should not be found
        search_response = requests.get(
            f"{BASE_URL}/api/users/search?q={test_email}",
            headers=self.headers
        )
        if search_response.status_code == 200:
            users = search_response.json()
            user_ids = [u.get('user_id') for u in users]
            assert user_id not in user_ids, "Deleted user should not be in search results"
    
    def test_delete_nonexistent_member_fails(self):
        """DELETE /api/members/{user_id} - should fail for non-existent member"""
        response = requests.delete(
            f"{BASE_URL}/api/members/nonexistent_user_id",
            headers=self.headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Correctly returned 404 for non-existent member deletion")
    
    def test_cannot_delete_self(self):
        """DELETE /api/members/{user_id} - should not allow self-deletion"""
        # Get current user
        me_response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers=self.headers
        )
        assert me_response.status_code == 200
        current_user_id = me_response.json().get('user_id')
        
        # Try to delete self
        delete_response = requests.delete(
            f"{BASE_URL}/api/members/{current_user_id}",
            headers=self.headers
        )
        assert delete_response.status_code == 400, f"Expected 400 for self-deletion, got {delete_response.status_code}"
        print("Correctly prevented self-deletion")


class TestAuditLogs:
    """Test Audit Logs for member operations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {SESSION_TOKEN}"
        }
    
    def test_audit_log_for_member_creation(self):
        """Verify audit log is created when member is created"""
        # Create a member
        test_email = f"test.audit.create.{int(time.time())}@bcvfa.org"
        test_name = "Audit Test Create"
        
        create_response = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        user_id = create_response.json().get('user_id')
        
        # Check audit logs
        audit_response = requests.get(
            f"{BASE_URL}/api/audit-logs?action_type=member_created&limit=10",
            headers=self.headers
        )
        assert audit_response.status_code == 200, f"Expected 200, got {audit_response.status_code}"
        
        logs = audit_response.json()
        assert isinstance(logs, list), "Audit logs should be a list"
        
        # Find the log for our created member
        found_log = None
        for log in logs:
            if log.get('target_user_id') == user_id:
                found_log = log
                break
        
        assert found_log is not None, f"Audit log for member creation not found for user {user_id}"
        assert found_log.get('action_type') == 'member_created', "Action type should be member_created"
        assert found_log.get('target_user_email') == test_email, "Target email should match"
        print(f"Found audit log for member creation: {found_log.get('audit_id')}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/members/{user_id}", headers=self.headers)
    
    def test_audit_log_for_member_deletion(self):
        """Verify audit log is created when member is deleted"""
        # Create a member
        test_email = f"test.audit.delete.{int(time.time())}@bcvfa.org"
        test_name = "Audit Test Delete"
        
        create_response = requests.post(
            f"{BASE_URL}/api/members?email={test_email}&name={test_name}",
            headers=self.headers
        )
        assert create_response.status_code == 200
        user_id = create_response.json().get('user_id')
        
        # Delete the member
        delete_response = requests.delete(
            f"{BASE_URL}/api/members/{user_id}",
            headers=self.headers
        )
        assert delete_response.status_code == 200
        
        # Check audit logs
        audit_response = requests.get(
            f"{BASE_URL}/api/audit-logs?action_type=member_deleted&limit=10",
            headers=self.headers
        )
        assert audit_response.status_code == 200, f"Expected 200, got {audit_response.status_code}"
        
        logs = audit_response.json()
        
        # Find the log for our deleted member
        found_log = None
        for log in logs:
            if log.get('target_user_id') == user_id:
                found_log = log
                break
        
        assert found_log is not None, f"Audit log for member deletion not found for user {user_id}"
        assert found_log.get('action_type') == 'member_deleted', "Action type should be member_deleted"
        assert found_log.get('target_user_email') == test_email, "Target email should match"
        print(f"Found audit log for member deletion: {found_log.get('audit_id')}")


class TestAuthorizationRequired:
    """Test that endpoints require county_wide authorization"""
    
    def test_apparatus_types_requires_auth_for_write(self):
        """POST/PUT/DELETE apparatus-types should require county_wide auth"""
        # Test without auth
        response = requests.post(
            f"{BASE_URL}/api/apparatus-types?name=Unauthorized",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("Correctly requires auth for apparatus type creation")
    
    def test_members_requires_auth_for_write(self):
        """POST/DELETE members should require county_wide auth"""
        # Test without auth
        response = requests.post(
            f"{BASE_URL}/api/members?email=test@test.com&name=Test",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("Correctly requires auth for member creation")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
