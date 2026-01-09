#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class BCVFAAPITester:
    def __init__(self, base_url="https://bcfire-status.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, status_code=None, error=None, expected_status=None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test_name": name,
            "success": success,
            "status_code": status_code,
            "expected_status": expected_status,
            "error": error,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if status_code:
            print(f"    Status: {status_code}" + (f" (expected {expected_status})" if expected_status else ""))
        if error:
            print(f"    Error: {error}")
        print()

    def run_test(self, name, method, endpoint, expected_status, data=None, auth_required=False):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if auth_required and self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)

            success = response.status_code == expected_status
            error = None
            
            if not success:
                try:
                    error_data = response.json()
                    error = error_data.get('detail', f'HTTP {response.status_code}')
                except:
                    error = f'HTTP {response.status_code}'

            self.log_test(name, success, response.status_code, error, expected_status)
            
            return success, response.json() if success and response.content else {}

        except requests.exceptions.Timeout:
            self.log_test(name, False, None, "Request timeout")
            return False, {}
        except requests.exceptions.ConnectionError:
            self.log_test(name, False, None, "Connection error")
            return False, {}
        except Exception as e:
            self.log_test(name, False, None, str(e))
            return False, {}

    def test_health_check(self):
        """Test health check endpoint"""
        return self.run_test("Health Check", "GET", "health", 200)

    def test_public_endpoints(self):
        """Test public endpoints that don't require authentication"""
        print("🔍 Testing Public Endpoints...")
        
        # Health check
        self.test_health_check()
        
        # Companies
        self.run_test("Get Companies (No Auth)", "GET", "companies", 401)
        
        # Battalions  
        self.run_test("Get Battalions (No Auth)", "GET", "battalions", 401)
        
        # Apparatus
        self.run_test("Get Apparatus (No Auth)", "GET", "apparatus", 401)
        
        # Credentials config
        self.run_test("Get Credentials Config (No Auth)", "GET", "credentials/config", 401)
        
        # Terms (should be public)
        self.run_test("Get Terms", "GET", "terms", 200)
        
        # Pass-on logs
        self.run_test("Get Pass-on Logs (No Auth)", "GET", "pass-on-logs", 401)
        
        # Notifications (should require auth)
        self.run_test("Get Notifications (No Auth)", "GET", "notifications", 401)
        
        # Staffing overview (should require auth)
        self.run_test("Get Staffing Overview (No Auth)", "GET", "staffing/overview", 401)

    def create_test_session(self):
        """Create test user and session using MongoDB"""
        print("🔍 Creating Test User and Session...")
        
        import subprocess
        import time
        
        # Generate unique identifiers
        timestamp = int(time.time())
        user_id = f"test-user-{timestamp}"
        session_token = f"test_session_{timestamp}"
        
        # MongoDB command to create test user and session
        mongo_cmd = f'''
        use test_database;
        db.users.insertOne({{
            user_id: "{user_id}",
            email: "test.user.{timestamp}@example.com",
            name: "Test User {timestamp}",
            picture: "https://via.placeholder.com/150",
            losap_number: "TEST123",
            phone: "+1234567890",
            admin_level: "member",
            company_ids: [],
            battalion_id: null,
            zone_id: null,
            station_id: null,
            credentials: {{
                ems: [],
                fire: [],
                specialty: [],
                driver: [],
                officer: []
            }},
            devices: [],
            terms_accepted: true,
            terms_accepted_at: new Date().toISOString(),
            is_suspended: false,
            available_from_home: false,
            created_at: new Date().toISOString()
        }});
        db.user_sessions.insertOne({{
            user_id: "{user_id}",
            session_token: "{session_token}",
            expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
            created_at: new Date().toISOString()
        }});
        print("Created test user: {user_id}");
        print("Session token: {session_token}");
        '''
        
        try:
            result = subprocess.run(['mongosh', '--eval', mongo_cmd], 
                                  capture_output=True, text=True, timeout=30)
            
            if result.returncode == 0:
                self.user_id = user_id
                self.session_token = session_token
                self.log_test("Create Test User & Session", True)
                print(f"    User ID: {user_id}")
                print(f"    Session Token: {session_token}")
                return True
            else:
                self.log_test("Create Test User & Session", False, None, result.stderr)
                return False
                
        except subprocess.TimeoutExpired:
            self.log_test("Create Test User & Session", False, None, "MongoDB command timeout")
            return False
        except Exception as e:
            self.log_test("Create Test User & Session", False, None, str(e))
            return False

    def test_authenticated_endpoints(self):
        """Test endpoints that require authentication"""
        if not self.session_token:
            print("❌ No session token available for authenticated tests")
            return
            
        print("🔍 Testing Authenticated Endpoints...")
        
        # Test /auth/me first
        self.run_test("Get Current User", "GET", "auth/me", 200, auth_required=True)
        
        # Companies
        self.run_test("Get Companies (Authenticated)", "GET", "companies", 200, auth_required=True)
        
        # Battalions
        self.run_test("Get Battalions (Authenticated)", "GET", "battalions", 200, auth_required=True)
        
        # Apparatus
        self.run_test("Get Apparatus (Authenticated)", "GET", "apparatus", 200, auth_required=True)
        
        # Credentials config
        self.run_test("Get Credentials Config (Authenticated)", "GET", "credentials/config", 200, auth_required=True)
        
        # Pass-on logs
        self.run_test("Get Pass-on Logs (Authenticated)", "GET", "pass-on-logs", 200, auth_required=True)
        
        # Notifications
        self.run_test("Get Notifications (Authenticated)", "GET", "notifications", 200, auth_required=True)
        
        # Staffing overview
        self.run_test("Get Staffing Overview (Authenticated)", "GET", "staffing/overview", 200, auth_required=True)

    def cleanup_test_data(self):
        """Clean up test user and session"""
        if not self.user_id:
            return
            
        print("🧹 Cleaning up test data...")
        
        import subprocess
        
        mongo_cmd = f'''
        use test_database;
        db.users.deleteOne({{user_id: "{self.user_id}"}});
        db.user_sessions.deleteOne({{user_id: "{self.user_id}"}});
        print("Cleaned up test data for user: {self.user_id}");
        '''
        
        try:
            result = subprocess.run(['mongosh', '--eval', mongo_cmd], 
                                  capture_output=True, text=True, timeout=30)
            
            if result.returncode == 0:
                self.log_test("Cleanup Test Data", True)
            else:
                self.log_test("Cleanup Test Data", False, None, result.stderr)
                
        except Exception as e:
            self.log_test("Cleanup Test Data", False, None, str(e))

    def print_summary(self):
        """Print test summary"""
        print("=" * 60)
        print(f"📊 TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        print()
        
        # Show failed tests
        failed_tests = [t for t in self.test_results if not t['success']]
        if failed_tests:
            print("❌ FAILED TESTS:")
            for test in failed_tests:
                print(f"  - {test['test_name']}: {test.get('error', 'Unknown error')}")
            print()

def main():
    print("🚒 BCVFA Staffing System API Test Suite")
    print("=" * 60)
    
    tester = BCVFAAPITester()
    
    try:
        # Test public endpoints first
        tester.test_public_endpoints()
        
        # Create test session for authenticated tests
        if tester.create_test_session():
            tester.test_authenticated_endpoints()
        else:
            print("❌ Could not create test session, skipping authenticated tests")
        
        # Print summary
        tester.print_summary()
        
        # Save results to file
        with open('/app/test_reports/backend_test_results.json', 'w') as f:
            json.dump({
                'summary': {
                    'total_tests': tester.tests_run,
                    'passed': tester.tests_passed,
                    'failed': tester.tests_run - tester.tests_passed,
                    'success_rate': (tester.tests_passed/tester.tests_run*100) if tester.tests_run > 0 else 0
                },
                'test_results': tester.test_results,
                'timestamp': datetime.now().isoformat()
            }, f, indent=2)
        
        return 0 if tester.tests_passed == tester.tests_run else 1
        
    finally:
        # Always cleanup
        tester.cleanup_test_data()

if __name__ == "__main__":
    sys.exit(main())