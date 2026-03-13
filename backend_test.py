#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class ImperiumTriviaAPITester:
    def __init__(self, base_url="https://trivia-map-test.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.game_id = None

    def log(self, message):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    self.log(f"   Error: {error_data}")
                except:
                    self.log(f"   Response: {response.text}")
                return False, {}

        except requests.exceptions.Timeout:
            self.log(f"❌ {name} - Request timeout")
            return False, {}
        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_user_registration(self):
        """Test user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        test_data = {
            "username": f"TestPlayer{timestamp}",
            "email": f"test{timestamp}@roma.it",
            "password": "password123"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "api/auth/register",
            200,
            data=test_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            self.log(f"   Token obtained: {self.token[:20]}...")
            return True
        return False

    def test_user_login(self):
        """Test user login with existing credentials"""
        test_data = {
            "email": "test@roma.it",
            "password": "password123"
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "api/auth/login",
            200,
            data=test_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            return True
        return False

    def test_auth_verification(self):
        """Test auth token verification"""
        success, response = self.run_test(
            "Auth Token Verification",
            "GET",
            "api/auth/me",
            200
        )
        return success and 'id' in response

    def test_create_game(self):
        """Test game creation"""
        test_data = {
            "name": f"Test Battle {datetime.now().strftime('%H%M%S')}",
            "max_players": 4,
            "question_mode": "generale",
            "is_private": False
        }
        
        success, response = self.run_test(
            "Create Game",
            "POST",
            "api/games",
            200,
            data=test_data
        )
        
        if success and 'id' in response:
            self.game_id = response['id']
            self.log(f"   Game created with ID: {self.game_id}")
            return True
        return False

    def test_list_games(self):
        """Test listing available games"""
        success, response = self.run_test(
            "List Games",
            "GET",
            "api/games",
            200
        )
        return success and isinstance(response, list)

    def test_join_game(self):
        """Test joining a game"""
        if not self.game_id:
            self.log("❌ No game ID available for join test")
            return False
            
        success, response = self.run_test(
            "Join Game",
            "POST",
            f"api/games/{self.game_id}/join",
            400  # Should fail since we're already in the game
        )
        # This should fail with "Already in game" - that's expected
        return True

    def test_get_game_state(self):
        """Test getting game state"""
        if not self.game_id:
            self.log("❌ No game ID available for state test")
            return False
            
        success, response = self.run_test(
            "Get Game State",
            "GET",
            f"api/games/{self.game_id}/state",
            200
        )
        return success and 'status' in response

    def test_start_game(self):
        """Test starting a game"""
        if not self.game_id:
            self.log("❌ No game ID available for start test")
            return False
            
        success, response = self.run_test(
            "Start Game",
            "POST",
            f"api/games/{self.game_id}/start",
            400  # Should fail - need at least 2 players
        )
        # This should fail with "Need at least 2 players" - that's expected
        return True

    def test_random_question(self):
        """Test getting random questions"""
        success1, response1 = self.run_test(
            "Random Question (Generale)",
            "GET",
            "api/questions/random?difficulty=generale",
            200
        )
        
        success2, response2 = self.run_test(
            "Random Question (Elementari)",
            "GET",
            "api/questions/random?difficulty=elementari",
            200
        )
        
        return success1 and success2 and 'question' in response1 and 'question' in response2

    def test_invalid_endpoints(self):
        """Test invalid endpoints return proper errors"""
        success1, _ = self.run_test(
            "Invalid Game ID",
            "GET",
            "api/games/invalid-id/state",
            404
        )
        
        success2, _ = self.run_test(
            "Invalid Login",
            "POST",
            "api/auth/login",
            401,
            data={"email": "invalid@test.com", "password": "wrong"}
        )
        
        return success1 and success2

def main():
    """Main test runner"""
    print("🏛️  IMPERIUM TRIVIA API TESTING")
    print("=" * 50)
    
    tester = ImperiumTriviaAPITester()
    
    # Test sequence
    tests = [
        ("User Registration", tester.test_user_registration),
        ("Auth Verification", tester.test_auth_verification),
        ("Create Game", tester.test_create_game),
        ("List Games", tester.test_list_games),
        ("Join Game (Expected Fail)", tester.test_join_game),
        ("Get Game State", tester.test_get_game_state),
        ("Start Game (Expected Fail)", tester.test_start_game),
        ("Random Questions", tester.test_random_question),
        ("Invalid Endpoints", tester.test_invalid_endpoints),
    ]
    
    # Run all tests
    for test_name, test_func in tests:
        try:
            result = test_func()
            if not result:
                tester.log(f"❌ {test_name} failed")
        except Exception as e:
            tester.log(f"❌ {test_name} crashed: {str(e)}")
    
    # Final results
    print("\n" + "=" * 50)
    print(f"📊 RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())