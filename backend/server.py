from fastapi import FastAPI, APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect, Request, Response, Query
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import json
from enum import Enum
import hashlib
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="BCVFA Staffing System")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============ PASSWORD UTILITIES ============
def hash_password(password: str) -> str:
    """Hash a password using SHA-256 with salt"""
    salt = secrets.token_hex(16)
    hashed = hashlib.sha256((password + salt).encode()).hexdigest()
    return f"{salt}:{hashed}"

def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against its hash"""
    try:
        salt, hashed = stored_hash.split(":")
        return hashlib.sha256((password + salt).encode()).hexdigest() == hashed
    except (ValueError, AttributeError):
        return False

def generate_reset_token() -> str:
    """Generate a secure password reset token"""
    return secrets.token_urlsafe(32)


# ============ MOCKED EMAIL SERVICE ============
class MockedEmailService:
    """Mocked email service that logs emails instead of sending them"""
    
    @staticmethod
    async def send_email(to_email: str, subject: str, html_content: str) -> dict:
        """Log email instead of sending (MOCKED)"""
        now = datetime.now(timezone.utc).isoformat()
        email_log = {
            "email_id": f"email_{uuid.uuid4().hex[:12]}",
            "to": to_email,
            "subject": subject,
            "html_content": html_content,
            "status": "mocked",
            "created_at": now
        }
        
        # Store in database for admin viewing
        await db.email_logs.insert_one(email_log)
        
        logger.info(f"[MOCKED EMAIL] To: {to_email}, Subject: {subject}")
        logger.info(f"[MOCKED EMAIL] Content preview: {html_content[:200]}...")
        
        return {"status": "mocked", "email_id": email_log["email_id"], "message": "Email logged (not sent - mocked mode)"}
    
    @staticmethod
    async def send_invitation(to_email: str, name: str, temp_password: str, frontend_url: str) -> dict:
        """Send member invitation email (MOCKED)"""
        subject = "Welcome to BCVFA Staffing System - Your Account"
        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1a1a1a; color: white; padding: 20px; text-align: center;">
                <h1 style="color: #ef4444;">BCVFA Staffing System</h1>
            </div>
            <div style="padding: 20px; background: #f5f5f5;">
                <h2>Welcome, {name}!</h2>
                <p>An account has been created for you in the BCVFA Staffing System.</p>
                <p><strong>Your login credentials:</strong></p>
                <ul>
                    <li>Username: Your LOSAP Number</li>
                    <li>Temporary Password: <code style="background: #e0e0e0; padding: 2px 6px;">{temp_password}</code></li>
                </ul>
                <p>Please log in and change your password immediately.</p>
                <a href="{frontend_url}" style="display: inline-block; background: #ef4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin-top: 10px;">Login Now</a>
                <p style="margin-top: 20px; color: #666; font-size: 12px;">If you did not expect this email, please contact your system administrator.</p>
            </div>
        </body>
        </html>
        """
        return await MockedEmailService.send_email(to_email, subject, html_content)
    
    @staticmethod
    async def send_password_reset(to_email: str, name: str, reset_link: str) -> dict:
        """Send password reset email (MOCKED)"""
        subject = "BCVFA Staffing System - Password Reset Request"
        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1a1a1a; color: white; padding: 20px; text-align: center;">
                <h1 style="color: #ef4444;">BCVFA Staffing System</h1>
            </div>
            <div style="padding: 20px; background: #f5f5f5;">
                <h2>Password Reset Request</h2>
                <p>Hello {name},</p>
                <p>We received a request to reset your password. Click the button below to set a new password:</p>
                <a href="{reset_link}" style="display: inline-block; background: #ef4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin-top: 10px;">Reset Password</a>
                <p style="margin-top: 20px;">This link will expire in 1 hour.</p>
                <p style="color: #666; font-size: 12px;">If you did not request this reset, please ignore this email or contact your administrator.</p>
            </div>
        </body>
        </html>
        """
        return await MockedEmailService.send_email(to_email, subject, html_content)

email_service = MockedEmailService()


# ============ ENUMS ============
class AdminLevel(str, Enum):
    COUNTY_WIDE = "county_wide"
    DISTRICT = "district"
    STATION = "station"
    OFFICER = "officer"
    CREW_LEADER = "crew_leader"
    MEMBER = "member"

class ApparatusStatus(str, Enum):
    ON_DUTY = "on_duty"
    OFF_DUTY = "off_duty"
    OUT_OF_SERVICE = "out_of_service"

class NotificationType(str, Enum):
    PAGE = "page"
    STAFFING_UPDATE = "staffing_update"
    INCIDENT = "incident"
    APPROVAL_REQUEST = "approval_request"
    TIMER_FOLLOWUP = "timer_followup"
    MEMBERSHIP_REQUEST = "membership_request"
    MEMBERSHIP_APPROVED = "membership_approved"
    MEMBERSHIP_DENIED = "membership_denied"

class PassOnLogType(str, Enum):
    ALL = "all"
    EMS = "ems"
    FIRE = "fire"
    BATTALION = "battalion"


# ============ PYDANTIC MODELS ============
class CredentialLevels(BaseModel):
    ems: List[str] = []  # CPR, EMT, EMTA, Paramedic
    fire: List[str] = []  # Rookie, Firefighter, Senior FF
    specialty: List[str] = []  # Confined Space, Collapse, Diver, HazMat, Rope Rescue, Swift Water, Trench
    driver: List[str] = []  # Small vehicle, EMS driver, Engine, Squad, Truck
    officer: List[str] = []  # Fire Officer I-IV, HazMat IC, ISO

class UserBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    losap_number: Optional[str] = None
    phone: Optional[str] = None
    password_hash: Optional[str] = None
    admin_level: AdminLevel = AdminLevel.MEMBER
    company_ids: List[str] = []
    battalion_id: Optional[str] = None
    zone_id: Optional[str] = None
    station_id: Optional[str] = None
    current_session_station_id: Optional[str] = None  # Station selected for current session
    notification_battalions: List[str] = []  # Battalion IDs for notifications
    credentials: CredentialLevels = CredentialLevels()
    devices: List[str] = []
    terms_accepted: bool = False
    terms_accepted_at: Optional[str] = None
    is_suspended: bool = False
    available_from_home: bool = False
    created_at: str
    updated_at: Optional[str] = None

class UserRegistration(BaseModel):
    losap_number: str
    phone: str
    company_ids: List[str]
    credentials: CredentialLevels
    device_info: Optional[str] = None

class Company(BaseModel):
    model_config = ConfigDict(extra="ignore")
    company_id: str
    name: str
    battalion_id: Optional[str] = None
    zone_id: Optional[str] = None
    created_at: str

class CompanyCreate(BaseModel):
    name: str
    battalion_id: Optional[str] = None
    zone_id: Optional[str] = None

class Battalion(BaseModel):
    model_config = ConfigDict(extra="ignore")
    battalion_id: str
    name: str  # West, Central, East
    created_at: str

class Zone(BaseModel):
    model_config = ConfigDict(extra="ignore")
    zone_id: str
    name: str
    battalion_id: str
    created_at: str

class Station(BaseModel):
    model_config = ConfigDict(extra="ignore")
    station_id: str
    name: str
    company_id: str
    battalion_id: Optional[str] = None
    zone_id: Optional[str] = None
    tv_display_url: Optional[str] = None
    created_at: str

class StationCreate(BaseModel):
    name: str
    company_id: str
    battalion_id: Optional[str] = None
    zone_id: Optional[str] = None

class Apparatus(BaseModel):
    model_config = ConfigDict(extra="ignore")
    apparatus_id: str
    name: str
    apparatus_type: str  # Engine, Truck, Squad, Ambulance, etc.
    station_id: str
    company_id: str
    status: ApparatusStatus = ApparatusStatus.OFF_DUTY
    max_positions: int = 4
    current_crew: List[str] = []  # user_ids
    crew_leader_id: Optional[str] = None
    created_at: str
    updated_at: Optional[str] = None

class ApparatusCreate(BaseModel):
    name: str
    apparatus_type: str
    station_id: str
    company_id: str
    max_positions: int = 4

class ApparatusUpdate(BaseModel):
    status: Optional[ApparatusStatus] = None
    max_positions: Optional[int] = None
    crew_leader_id: Optional[str] = None

class Notification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    notification_id: str
    notification_type: NotificationType
    title: str
    message: str
    sender_id: str
    target_type: str  # user, station, battalion, all
    target_ids: List[str] = []
    is_read: bool = False
    created_at: str

class NotificationCreate(BaseModel):
    notification_type: NotificationType
    title: str
    message: str
    target_type: str
    target_ids: List[str] = []

class PassOnLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    log_id: str
    log_type: PassOnLogType
    battalion_id: Optional[str] = None  # For battalion-specific logs
    title: str
    content: str
    author_id: str
    author_name: str
    created_at: str

class PassOnLogCreate(BaseModel):
    log_type: PassOnLogType
    battalion_id: Optional[str] = None
    title: str
    content: str

class TermsAcceptance(BaseModel):
    accepted: bool
    device_info: Optional[str] = None


# ============ WEBSOCKET MANAGER ============
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        self.active_connections[user_id] = websocket
        logger.info(f"WebSocket connected: {user_id}")
    
    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
            logger.info(f"WebSocket disconnected: {user_id}")
    
    async def send_personal(self, message: dict, user_id: str):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_json(message)
    
    async def broadcast(self, message: dict, user_ids: List[str] = None):
        if user_ids:
            for user_id in user_ids:
                if user_id in self.active_connections:
                    await self.active_connections[user_id].send_json(message)
        else:
            for connection in self.active_connections.values():
                await connection.send_json(message)

manager = ConnectionManager()


# ============ AUTH HELPERS ============
async def get_session_from_token(token: str) -> Optional[dict]:
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    return session

async def get_current_user(request: Request) -> UserBase:
    # Check cookie first
    token = request.cookies.get("session_token")
    # Fallback to Authorization header
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session = await get_session_from_token(token)
    if not session:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    if user.get("is_suspended"):
        raise HTTPException(status_code=403, detail="Account suspended")
    
    return UserBase(**user)

def require_admin_level(min_level: AdminLevel):
    level_hierarchy = {
        AdminLevel.COUNTY_WIDE: 6,
        AdminLevel.DISTRICT: 5,
        AdminLevel.STATION: 4,
        AdminLevel.OFFICER: 3,
        AdminLevel.CREW_LEADER: 2,
        AdminLevel.MEMBER: 1
    }
    
    async def check_level(user: UserBase = Depends(get_current_user)):
        user_level = level_hierarchy.get(user.admin_level, 0)
        required_level = level_hierarchy.get(min_level, 0)
        if user_level < required_level:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return check_level


# ============ AUTH ROUTES ============
@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id from Emergent Auth for session_token"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Fetch user data from Emergent Auth
    async with httpx.AsyncClient() as client_http:
        auth_response = await client_http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
    
    if auth_response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    
    auth_data = auth_response.json()
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc).isoformat()
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": auth_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user info
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": auth_data["name"], "picture": auth_data.get("picture"), "updated_at": now}}
        )
    else:
        # Create new user
        new_user = {
            "user_id": user_id,
            "email": auth_data["email"],
            "name": auth_data["name"],
            "picture": auth_data.get("picture"),
            "admin_level": AdminLevel.MEMBER.value,
            "company_ids": [],
            "credentials": {"ems": [], "fire": [], "specialty": [], "driver": [], "officer": []},
            "devices": [],
            "terms_accepted": False,
            "is_suspended": False,
            "available_from_home": False,
            "created_at": now
        }
        await db.users.insert_one(new_user)
    
    # Create session
    session_token = f"sess_{uuid.uuid4().hex}"
    expires_at = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": now
    })
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user, "session_token": session_token}

@api_router.get("/auth/me")
async def get_me(user: UserBase = Depends(get_current_user)):
    """Get current user"""
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout and clear session"""
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"message": "Logged out"}

@api_router.post("/auth/register")
async def complete_registration(data: UserRegistration, user: UserBase = Depends(get_current_user)):
    """Complete user registration with firefighter-specific data"""
    now = datetime.now(timezone.utc).isoformat()
    
    update_data = {
        "losap_number": data.losap_number,
        "phone": data.phone,
        "company_ids": data.company_ids,
        "credentials": data.credentials.model_dump(),
        "updated_at": now
    }
    
    if data.device_info:
        update_data["devices"] = [data.device_info]
    
    await db.users.update_one({"user_id": user.user_id}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return updated_user

@api_router.post("/auth/accept-terms")
async def accept_terms(data: TermsAcceptance, user: UserBase = Depends(get_current_user)):
    """Accept terms and conditions"""
    now = datetime.now(timezone.utc).isoformat()
    
    update_data = {
        "terms_accepted": data.accepted,
        "terms_accepted_at": now,
        "updated_at": now
    }
    
    if data.device_info and data.device_info not in user.devices:
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$addToSet": {"devices": data.device_info}}
        )
    
    await db.users.update_one({"user_id": user.user_id}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    return updated_user


# ============ NEW AUTH ROUTES (LOSAP/Password Based) ============
class LoginRequest(BaseModel):
    username: str  # LOSAP number for members, email for admins
    password: str

class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    losap_number: str
    phone: str
    password: str
    company_ids: List[str]

class PasswordResetRequest(BaseModel):
    losap_number: str

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@api_router.post("/auth/login")
async def login(data: LoginRequest, response: Response):
    """Login with LOSAP number (members) or email (admins)"""
    now = datetime.now(timezone.utc).isoformat()
    
    # Try to find user by LOSAP number first (for members)
    user = await db.users.find_one({"losap_number": data.username}, {"_id": 0})
    
    # If not found, try by email (for admins)
    if not user:
        user = await db.users.find_one({"email": {"$regex": f"^{data.username}$", "$options": "i"}}, {"_id": 0})
    
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    # Check if user is suspended
    if user.get("is_suspended"):
        raise HTTPException(status_code=403, detail="Account suspended. Contact administrator.")
    
    # Verify password
    stored_hash = user.get("password_hash")
    if not stored_hash:
        raise HTTPException(status_code=401, detail="Password not set. Please use password recovery.")
    
    if not verify_password(data.password, stored_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    # Create session
    session_token = f"sess_{uuid.uuid4().hex}"
    expires_at = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    
    await db.user_sessions.insert_one({
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": now
    })
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    # Remove sensitive data
    user.pop("password_hash", None)
    
    return {"user": user, "session_token": session_token}

@api_router.post("/auth/signup")
async def signup(data: SignupRequest):
    """Sign up as a new member"""
    now = datetime.now(timezone.utc).isoformat()
    
    # Check for duplicates
    duplicate_checks = []
    
    # Check email
    existing_email = await db.users.find_one({"email": {"$regex": f"^{data.email}$", "$options": "i"}})
    if existing_email:
        duplicate_checks.append("email")
    
    # Check LOSAP number
    existing_losap = await db.users.find_one({"losap_number": data.losap_number})
    if existing_losap:
        duplicate_checks.append("LOSAP number")
    
    # Check phone
    existing_phone = await db.users.find_one({"phone": data.phone})
    if existing_phone:
        duplicate_checks.append("phone number")
    
    if duplicate_checks:
        raise HTTPException(
            status_code=400, 
            detail=f"Duplicate exists for: {', '.join(duplicate_checks)}. If this is an error, contact the system administrator."
        )
    
    # Create user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    password_hash = hash_password(data.password)
    
    new_user = {
        "user_id": user_id,
        "email": data.email,
        "name": data.name,
        "losap_number": data.losap_number,
        "phone": data.phone,
        "password_hash": password_hash,
        "admin_level": AdminLevel.MEMBER.value,
        "company_ids": data.company_ids,
        "notification_battalions": [],
        "credentials": {"ems": [], "fire": [], "specialty": [], "driver": [], "officer": []},
        "devices": [],
        "terms_accepted": False,
        "is_suspended": False,
        "available_from_home": False,
        "created_at": now
    }
    
    await db.users.insert_one(new_user)
    
    # Fetch the created user without _id and password_hash
    created_user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    return {"message": "Account created successfully", "user": created_user}

@api_router.post("/auth/request-password-reset")
async def request_password_reset(data: PasswordResetRequest, request: Request):
    """Request password reset via LOSAP number"""
    user = await db.users.find_one({"losap_number": data.losap_number}, {"_id": 0})
    
    if not user:
        # Don't reveal if user exists
        return {"message": "If an account exists with this LOSAP number, a password reset email has been sent."}
    
    # Generate reset token
    reset_token = generate_reset_token()
    expires_at = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    
    await db.password_resets.insert_one({
        "user_id": user["user_id"],
        "token": reset_token,
        "expires_at": expires_at,
        "used": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Get frontend URL for reset link
    frontend_url = os.environ.get("FRONTEND_URL", request.headers.get("origin", "https://bcvfa-staff.preview.emergentagent.com"))
    reset_link = f"{frontend_url}/reset-password?token={reset_token}"
    
    # Send email (MOCKED)
    await email_service.send_password_reset(user["email"], user["name"], reset_link)
    
    return {"message": "If an account exists with this LOSAP number, a password reset email has been sent."}

@api_router.post("/auth/reset-password")
async def reset_password(data: PasswordResetConfirm):
    """Reset password using token"""
    # Find valid reset token
    reset_record = await db.password_resets.find_one({
        "token": data.token,
        "used": False
    })
    
    if not reset_record:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    # Check expiration
    expires_at = datetime.fromisoformat(reset_record["expires_at"])
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token has expired")
    
    # Update password
    new_hash = hash_password(data.new_password)
    await db.users.update_one(
        {"user_id": reset_record["user_id"]},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Mark token as used
    await db.password_resets.update_one(
        {"token": data.token},
        {"$set": {"used": True}}
    )
    
    # Invalidate all existing sessions
    await db.user_sessions.delete_many({"user_id": reset_record["user_id"]})
    
    return {"message": "Password reset successfully. Please login with your new password."}

@api_router.post("/auth/change-password")
async def change_password(data: ChangePasswordRequest, user: UserBase = Depends(get_current_user)):
    """Change password for logged-in user"""
    # Get user with password hash
    user_doc = await db.users.find_one({"user_id": user.user_id})
    
    # Verify current password
    if not verify_password(data.current_password, user_doc.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    # Update password
    new_hash = hash_password(data.new_password)
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Password changed successfully"}

@api_router.post("/auth/select-session-station")
async def select_session_station(company_id: str = Query(..., description="Station/Company ID"), user: UserBase = Depends(get_current_user)):
    """Select station for current session - members only see their affiliated stations"""
    # Check if station exists
    company = await db.companies.find_one({"company_id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Station not found")
    
    # Members can only select stations they're affiliated with (approved membership)
    if user.admin_level == AdminLevel.MEMBER.value:
        if company_id not in user.company_ids:
            raise HTTPException(status_code=403, detail="You must be an approved member of this station. Use 'Join Station' to request membership.")
    
    # If changing stations, remove from current crews
    if user.current_session_station_id and user.current_session_station_id != company_id:
        await db.apparatus.update_many(
            {"current_crew": user.user_id},
            {"$pull": {"current_crew": user.user_id}}
        )
    
    # Update session station
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"current_session_station_id": company_id, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    updated_user.pop("password_hash", None)
    return updated_user


# ============ STATION MEMBERSHIP REQUESTS ============
@api_router.post("/station-membership/request")
async def request_station_membership(
    company_id: str = Query(..., description="Station to request membership for"),
    user: UserBase = Depends(get_current_user)
):
    """Request to join a station"""
    now = datetime.now(timezone.utc).isoformat()
    
    # Check if station exists
    company = await db.companies.find_one({"company_id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Station not found")
    
    # Check if already a member
    if company_id in user.company_ids:
        raise HTTPException(status_code=400, detail="You are already a member of this station")
    
    # Check for existing pending request
    existing = await db.station_membership_requests.find_one({
        "user_id": user.user_id,
        "company_id": company_id,
        "status": "pending"
    })
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending request for this station")
    
    # Create request
    request_id = f"smr_{uuid.uuid4().hex[:12]}"
    request_doc = {
        "request_id": request_id,
        "user_id": user.user_id,
        "user_name": user.name,
        "user_email": user.email,
        "user_losap": user.losap_number,
        "company_id": company_id,
        "company_name": company.get("name"),
        "status": "pending",
        "created_at": now
    }
    
    await db.station_membership_requests.insert_one(request_doc)
    
    # Notify station officers
    station_officers = await db.users.find({
        "company_ids": company_id,
        "admin_level": {"$in": ["station", "officer", "county_wide", "district"]}
    }, {"_id": 0, "user_id": 1}).to_list(100)
    
    officer_ids = [o["user_id"] for o in station_officers]
    
    if officer_ids:
        notification = {
            "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
            "notification_type": NotificationType.MEMBERSHIP_REQUEST.value,
            "title": "Station Membership Request",
            "message": f"{user.name} has requested to join {company.get('name')}",
            "sender_id": user.user_id,
            "target_type": "users",
            "target_ids": officer_ids,
            "metadata": {"request_id": request_id, "company_id": company_id},
            "is_read": False,
            "created_at": now
        }
        await db.notifications.insert_one(notification)
        
        # Send to each officer via WebSocket
        for officer_id in officer_ids:
            await manager.send_personal({"type": "notification", "notification": notification}, officer_id)
    
    return {"message": "Membership request submitted", "request_id": request_id}

@api_router.get("/station-membership/requests")
async def get_membership_requests(
    company_id: Optional[str] = None,
    status: Optional[str] = "pending",
    user: UserBase = Depends(get_current_user)
):
    """Get station membership requests (for station officers)"""
    query = {}
    
    if status:
        query["status"] = status
    
    # Members can only see their own requests
    if user.admin_level == AdminLevel.MEMBER.value:
        query["user_id"] = user.user_id
    elif company_id:
        # Officers can filter by station
        if company_id not in user.company_ids and user.admin_level not in [AdminLevel.COUNTY_WIDE.value, AdminLevel.DISTRICT.value]:
            raise HTTPException(status_code=403, detail="You can only view requests for stations you manage")
        query["company_id"] = company_id
    elif user.admin_level in [AdminLevel.STATION.value, AdminLevel.OFFICER.value]:
        # Station/Officer level only see requests for their stations
        query["company_id"] = {"$in": user.company_ids}
    
    requests = await db.station_membership_requests.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return requests

@api_router.post("/station-membership/requests/{request_id}/approve")
async def approve_membership_request(
    request_id: str,
    user: UserBase = Depends(require_admin_level(AdminLevel.OFFICER))
):
    """Approve a station membership request (Station officers+)"""
    now = datetime.now(timezone.utc).isoformat()
    
    request_doc = await db.station_membership_requests.find_one({"request_id": request_id}, {"_id": 0})
    if not request_doc:
        raise HTTPException(status_code=404, detail="Request not found")
    
    if request_doc["status"] != "pending":
        raise HTTPException(status_code=400, detail="Request has already been processed")
    
    # Check if user has authority over this station
    if user.admin_level not in [AdminLevel.COUNTY_WIDE.value, AdminLevel.DISTRICT.value]:
        if request_doc["company_id"] not in user.company_ids:
            raise HTTPException(status_code=403, detail="You can only approve requests for stations you manage")
    
    # Update request status
    await db.station_membership_requests.update_one(
        {"request_id": request_id},
        {"$set": {"status": "approved", "processed_by": user.user_id, "processed_at": now}}
    )
    
    # Add user to station
    await db.users.update_one(
        {"user_id": request_doc["user_id"]},
        {"$addToSet": {"company_ids": request_doc["company_id"]}, "$set": {"updated_at": now}}
    )
    
    # Notify the requester
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
        "notification_type": NotificationType.MEMBERSHIP_APPROVED.value,
        "title": "Membership Approved",
        "message": f"Your request to join {request_doc['company_name']} has been approved!",
        "sender_id": user.user_id,
        "target_type": "user",
        "target_ids": [request_doc["user_id"]],
        "is_read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    await manager.send_personal({"type": "notification", "notification": notification}, request_doc["user_id"])
    
    return {"message": "Membership approved"}

@api_router.post("/station-membership/requests/{request_id}/deny")
async def deny_membership_request(
    request_id: str,
    reason: Optional[str] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.OFFICER))
):
    """Deny a station membership request (Station officers+)"""
    now = datetime.now(timezone.utc).isoformat()
    
    request_doc = await db.station_membership_requests.find_one({"request_id": request_id}, {"_id": 0})
    if not request_doc:
        raise HTTPException(status_code=404, detail="Request not found")
    
    if request_doc["status"] != "pending":
        raise HTTPException(status_code=400, detail="Request has already been processed")
    
    # Check authority
    if user.admin_level not in [AdminLevel.COUNTY_WIDE.value, AdminLevel.DISTRICT.value]:
        if request_doc["company_id"] not in user.company_ids:
            raise HTTPException(status_code=403, detail="You can only deny requests for stations you manage")
    
    # Update request status
    await db.station_membership_requests.update_one(
        {"request_id": request_id},
        {"$set": {"status": "denied", "processed_by": user.user_id, "processed_at": now, "deny_reason": reason}}
    )
    
    # Notify the requester
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
        "notification_type": NotificationType.MEMBERSHIP_DENIED.value,
        "title": "Membership Request Denied",
        "message": f"Your request to join {request_doc['company_name']} was not approved." + (f" Reason: {reason}" if reason else ""),
        "sender_id": user.user_id,
        "target_type": "user",
        "target_ids": [request_doc["user_id"]],
        "is_read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    await manager.send_personal({"type": "notification", "notification": notification}, request_doc["user_id"])
    
    return {"message": "Membership denied"}

@api_router.delete("/station-membership/{company_id}")
async def leave_station(company_id: str, user: UserBase = Depends(get_current_user)):
    """Leave a station (remove from station membership)"""
    if company_id not in user.company_ids:
        raise HTTPException(status_code=400, detail="You are not a member of this station")
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Remove from any apparatus at this station
    await db.apparatus.update_many(
        {"company_id": company_id, "current_crew": user.user_id},
        {"$pull": {"current_crew": user.user_id}}
    )
    
    # Clear session station if it was this station
    update_fields = {"updated_at": now}
    if user.current_session_station_id == company_id:
        update_fields["current_session_station_id"] = None
    
    # Remove from station membership
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$pull": {"company_ids": company_id}, "$set": update_fields}
    )
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    updated_user.pop("password_hash", None)
    return updated_user

@api_router.put("/auth/notification-preferences")
async def update_notification_preferences(battalion_ids: List[str], user: UserBase = Depends(get_current_user)):
    """Update battalion notification preferences"""
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"notification_battalions": battalion_ids, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    updated_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    updated_user.pop("password_hash", None)
    return updated_user

@api_router.get("/admin/email-logs")
async def get_email_logs(
    limit: int = Query(default=50, le=200),
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Get mocked email logs (County-Wide only)"""
    logs = await db.email_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return logs


# ============ COMPANY ROUTES ============
@api_router.get("/companies", response_model=List[Company])
async def get_companies(user: UserBase = Depends(get_current_user)):
    """Get all companies"""
    companies = await db.companies.find({}, {"_id": 0}).to_list(1000)
    return companies

@api_router.get("/companies/public")
async def get_companies_public():
    """Get all companies (public, for signup)"""
    companies = await db.companies.find({}, {"_id": 0, "company_id": 1, "name": 1}).to_list(100)
    return companies

@api_router.post("/companies", response_model=Company)
async def create_company(data: CompanyCreate, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Create a company (County-Wide only)"""
    company_id = f"comp_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    
    company = {
        "company_id": company_id,
        "name": data.name,
        "battalion_id": data.battalion_id,
        "zone_id": data.zone_id,
        "created_at": now
    }
    
    await db.companies.insert_one(company)
    return Company(**company)

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Delete a company (County-Wide only)"""
    result = await db.companies.delete_one({"company_id": company_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    return {"message": "Company deleted"}

@api_router.put("/companies/{company_id}")
async def update_company(company_id: str, data: CompanyCreate, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Update a company (County-Wide only)"""
    result = await db.companies.update_one(
        {"company_id": company_id},
        {"$set": {"name": data.name, "battalion_id": data.battalion_id, "zone_id": data.zone_id}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    updated = await db.companies.find_one({"company_id": company_id}, {"_id": 0})
    return Company(**updated)


# ============ BATTALION & ZONE ROUTES ============
@api_router.get("/battalions", response_model=List[Battalion])
async def get_battalions(user: UserBase = Depends(get_current_user)):
    """Get all battalions"""
    battalions = await db.battalions.find({}, {"_id": 0}).to_list(100)
    return battalions

@api_router.post("/battalions", response_model=Battalion)
async def create_battalion(name: str = Query(...), user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Create a battalion (County-Wide only)"""
    battalion_id = f"bat_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    
    battalion = {"battalion_id": battalion_id, "name": name, "created_at": now}
    await db.battalions.insert_one(battalion)
    return Battalion(**battalion)

@api_router.get("/zones", response_model=List[Zone])
async def get_zones(battalion_id: Optional[str] = None, user: UserBase = Depends(get_current_user)):
    """Get zones, optionally filtered by battalion"""
    query = {}
    if battalion_id:
        query["battalion_id"] = battalion_id
    zones = await db.zones.find(query, {"_id": 0}).to_list(100)
    return zones

@api_router.post("/zones", response_model=Zone)
async def create_zone(name: str = Query(...), battalion_id: str = Query(...), user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Create a zone (County-Wide only)"""
    zone_id = f"zone_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    
    zone = {"zone_id": zone_id, "name": name, "battalion_id": battalion_id, "created_at": now}
    await db.zones.insert_one(zone)
    return Zone(**zone)


# ============ STATION ROUTES ============
@api_router.get("/stations", response_model=List[Station])
async def get_stations(
    company_id: Optional[str] = None,
    battalion_id: Optional[str] = None,
    user: UserBase = Depends(get_current_user)
):
    """Get stations with optional filters"""
    query = {}
    if company_id:
        query["company_id"] = company_id
    if battalion_id:
        query["battalion_id"] = battalion_id
    stations = await db.stations.find(query, {"_id": 0}).to_list(1000)
    return stations

@api_router.post("/stations", response_model=Station)
async def create_station(data: StationCreate, user: UserBase = Depends(require_admin_level(AdminLevel.STATION))):
    """Create a station"""
    station_id = f"sta_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    
    station = {
        "station_id": station_id,
        "name": data.name,
        "company_id": data.company_id,
        "battalion_id": data.battalion_id,
        "zone_id": data.zone_id,
        "created_at": now
    }
    
    await db.stations.insert_one(station)
    return Station(**station)

@api_router.get("/stations/{station_id}")
async def get_station(station_id: str, user: UserBase = Depends(get_current_user)):
    """Get station details with apparatus and staffing"""
    station = await db.stations.find_one({"station_id": station_id}, {"_id": 0})
    if not station:
        raise HTTPException(status_code=404, detail="Station not found")
    
    apparatus = await db.apparatus.find({"station_id": station_id}, {"_id": 0}).to_list(100)
    
    # Get nearby stations (same battalion)
    nearby = []
    if station.get("battalion_id"):
        nearby = await db.stations.find(
            {"battalion_id": station["battalion_id"], "station_id": {"$ne": station_id}},
            {"_id": 0}
        ).to_list(3)
    
    return {"station": station, "apparatus": apparatus, "nearby_stations": nearby}


# ============ APPARATUS ROUTES ============
@api_router.get("/apparatus", response_model=List[Apparatus])
async def get_apparatus(
    station_id: Optional[str] = None,
    company_id: Optional[str] = None,
    status: Optional[ApparatusStatus] = None,
    user: UserBase = Depends(get_current_user)
):
    """Get apparatus with optional filters"""
    query = {}
    if station_id:
        query["station_id"] = station_id
    if company_id:
        query["company_id"] = company_id
    if status:
        query["status"] = status.value
    
    apparatus = await db.apparatus.find(query, {"_id": 0}).to_list(1000)
    return apparatus

@api_router.post("/apparatus", response_model=Apparatus)
async def create_apparatus(data: ApparatusCreate, user: UserBase = Depends(require_admin_level(AdminLevel.STATION))):
    """Create apparatus"""
    apparatus_id = f"app_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    
    apparatus = {
        "apparatus_id": apparatus_id,
        "name": data.name,
        "apparatus_type": data.apparatus_type,
        "station_id": data.station_id,
        "company_id": data.company_id,
        "status": ApparatusStatus.OFF_DUTY.value,
        "max_positions": data.max_positions,
        "current_crew": [],
        "created_at": now
    }
    
    await db.apparatus.insert_one(apparatus)
    return Apparatus(**apparatus)

@api_router.put("/apparatus/{apparatus_id}")
async def update_apparatus(apparatus_id: str, data: ApparatusUpdate, user: UserBase = Depends(require_admin_level(AdminLevel.OFFICER))):
    """Update apparatus status/config"""
    now = datetime.now(timezone.utc).isoformat()
    update_data = {"updated_at": now}
    
    if data.status:
        update_data["status"] = data.status.value
    if data.max_positions:
        update_data["max_positions"] = data.max_positions
    if data.crew_leader_id:
        update_data["crew_leader_id"] = data.crew_leader_id
    
    result = await db.apparatus.update_one({"apparatus_id": apparatus_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Apparatus not found")
    
    updated = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    
    # Broadcast status change
    await manager.broadcast({"type": "apparatus_update", "apparatus": updated})
    
    return Apparatus(**updated)

@api_router.post("/apparatus/{apparatus_id}/join")
async def join_apparatus(apparatus_id: str, user: UserBase = Depends(get_current_user)):
    """Join apparatus crew"""
    apparatus = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    if not apparatus:
        raise HTTPException(status_code=404, detail="Apparatus not found")
    
    if user.user_id in apparatus.get("current_crew", []):
        raise HTTPException(status_code=400, detail="Already on this crew")
    
    if len(apparatus.get("current_crew", [])) >= apparatus.get("max_positions", 4):
        raise HTTPException(status_code=400, detail="Apparatus is fully staffed")
    
    # Check if this is a Medic Unit (ALS or BLS) - these cannot be cross-staffed
    apparatus_type = apparatus.get("apparatus_type", "").lower()
    is_medic_unit = apparatus_type in ["medic_als", "medic_bls", "ambulance", "medic"]
    
    # Members must have a session station selected and be a member of that station
    if user.admin_level == AdminLevel.MEMBER.value:
        if not user.current_session_station_id:
            raise HTTPException(status_code=400, detail="Please select a station for this session first")
        
        # Check if user is an approved member of the apparatus's station
        apparatus_company_id = apparatus.get("company_id")
        if apparatus_company_id not in user.company_ids:
            raise HTTPException(status_code=403, detail="You must be an approved member of this station to join its apparatus")
        
        # Check session station matches apparatus station
        if apparatus.get("company_id") != user.current_session_station_id:
            raise HTTPException(status_code=400, detail="You can only join apparatus from your current session station")
    
    # Get all apparatus the user is currently on
    user_current_apparatus = await db.apparatus.find({"current_crew": user.user_id}, {"_id": 0}).to_list(100)
    
    # Medic Units (ALS/BLS) cannot be cross-staffed at all
    if is_medic_unit and len(user_current_apparatus) > 0:
        raise HTTPException(status_code=400, detail="Medic Units cannot be cross-staffed. Leave your current apparatus first.")
    
    # If user is already on a Medic Unit, they can't join anything else
    on_medic_unit = any(
        a.get("apparatus_type", "").lower() in ["medic_als", "medic_bls", "ambulance", "medic"]
        for a in user_current_apparatus
    )
    if on_medic_unit:
        raise HTTPException(status_code=400, detail="You are on a Medic Unit and cannot cross-staff. Leave it first.")
    
    # Check cross-staffing limit (max 2 apparatus for non-medic units)
    if len(user_current_apparatus) >= 2:
        raise HTTPException(status_code=400, detail="Maximum of 2 apparatus allowed per member (cross-staffing limit)")
    
    # Cross-staffing must be from same station (for members)
    if user.admin_level == AdminLevel.MEMBER.value and len(user_current_apparatus) > 0:
        current_companies = set(a.get("company_id") for a in user_current_apparatus)
        if apparatus.get("company_id") not in current_companies:
            raise HTTPException(status_code=400, detail="Cross-staffing is only allowed within the same station")
    
    now = datetime.now(timezone.utc).isoformat()
    await db.apparatus.update_one(
        {"apparatus_id": apparatus_id},
        {"$addToSet": {"current_crew": user.user_id}, "$set": {"updated_at": now}}
    )
    
    # Auto set to on_duty if first crew member
    if len(apparatus.get("current_crew", [])) == 0:
        await db.apparatus.update_one(
            {"apparatus_id": apparatus_id},
            {"$set": {"status": ApparatusStatus.ON_DUTY.value}}
        )
    
    updated = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    
    # Notify crew leader
    if updated.get("crew_leader_id"):
        notification = {
            "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
            "notification_type": NotificationType.STAFFING_UPDATE.value,
            "title": "Crew Member Joined",
            "message": f"{user.name} joined {updated['name']}",
            "sender_id": "system",
            "target_type": "user",
            "target_ids": [updated["crew_leader_id"]],
            "is_read": False,
            "created_at": now
        }
        await db.notifications.insert_one(notification)
        await manager.send_personal({"type": "notification", "notification": notification}, updated["crew_leader_id"])
    
    # Broadcast update
    await manager.broadcast({"type": "apparatus_update", "apparatus": updated})
    
    return Apparatus(**updated)

@api_router.post("/apparatus/{apparatus_id}/leave")
async def leave_apparatus(apparatus_id: str, user: UserBase = Depends(get_current_user)):
    """Leave apparatus crew"""
    apparatus = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    if not apparatus:
        raise HTTPException(status_code=404, detail="Apparatus not found")
    
    if user.user_id not in apparatus.get("current_crew", []):
        raise HTTPException(status_code=400, detail="Not on this crew")
    
    now = datetime.now(timezone.utc).isoformat()
    await db.apparatus.update_one(
        {"apparatus_id": apparatus_id},
        {"$pull": {"current_crew": user.user_id}, "$set": {"updated_at": now}}
    )
    
    updated = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    
    # Auto set to off_duty if no crew
    if len(updated.get("current_crew", [])) == 0:
        await db.apparatus.update_one(
            {"apparatus_id": apparatus_id},
            {"$set": {"status": ApparatusStatus.OFF_DUTY.value}}
        )
        updated = await db.apparatus.find_one({"apparatus_id": apparatus_id}, {"_id": 0})
    
    # Notify crew leader
    if updated.get("crew_leader_id"):
        notification = {
            "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
            "notification_type": NotificationType.STAFFING_UPDATE.value,
            "title": "Crew Member Left",
            "message": f"{user.name} left {updated['name']}",
            "sender_id": "system",
            "target_type": "user",
            "target_ids": [updated["crew_leader_id"]],
            "is_read": False,
            "created_at": now
        }
        await db.notifications.insert_one(notification)
        await manager.send_personal({"type": "notification", "notification": notification}, updated["crew_leader_id"])
    
    # Broadcast update
    await manager.broadcast({"type": "apparatus_update", "apparatus": updated})
    
    return Apparatus(**updated)


# ============ STAFFING OVERVIEW ============
@api_router.get("/staffing/overview")
async def get_staffing_overview(
    battalion_id: Optional[str] = None,
    company_id: Optional[str] = None,
    user: UserBase = Depends(get_current_user)
):
    """Get staffing overview with filters"""
    apparatus_query = {}
    if company_id:
        apparatus_query["company_id"] = company_id
    if battalion_id:
        # Get companies in battalion
        companies = await db.companies.find({"battalion_id": battalion_id}, {"_id": 0, "company_id": 1}).to_list(100)
        company_ids = [c["company_id"] for c in companies]
        apparatus_query["company_id"] = {"$in": company_ids}
    
    apparatus_list = await db.apparatus.find(apparatus_query, {"_id": 0}).to_list(1000)
    
    # Get user details for crews
    all_user_ids = []
    for app in apparatus_list:
        all_user_ids.extend(app.get("current_crew", []))
    
    # Count apparatus per user for cross-staffing detection
    user_apparatus_count = {}
    for app in apparatus_list:
        for uid in app.get("current_crew", []):
            user_apparatus_count[uid] = user_apparatus_count.get(uid, 0) + 1
    
    # Users who are cross-staffed (on 2 apparatus)
    cross_staffed_users = {uid for uid, count in user_apparatus_count.items() if count >= 2}
    
    users = await db.users.find(
        {"user_id": {"$in": all_user_ids}},
        {"_id": 0, "user_id": 1, "name": 1, "credentials": 1}
    ).to_list(1000)
    user_map = {u["user_id"]: u for u in users}
    
    # Build response
    overview = {
        "total_apparatus": len(apparatus_list),
        "on_duty": len([a for a in apparatus_list if a.get("status") == ApparatusStatus.ON_DUTY.value]),
        "off_duty": len([a for a in apparatus_list if a.get("status") == ApparatusStatus.OFF_DUTY.value]),
        "out_of_service": len([a for a in apparatus_list if a.get("status") == ApparatusStatus.OUT_OF_SERVICE.value]),
        "total_personnel": len(set(all_user_ids)),  # Unique users
        "cross_staffed_count": len(cross_staffed_users),
        "apparatus": []
    }
    
    for app in apparatus_list:
        crew_details = []
        has_cross_staffed = False
        for uid in app.get("current_crew", []):
            user_info = user_map.get(uid, {"user_id": uid, "name": "Unknown"})
            is_cross_staffed = uid in cross_staffed_users
            if is_cross_staffed:
                has_cross_staffed = True
            crew_details.append({
                **user_info,
                "is_cross_staffed": is_cross_staffed
            })
        
        overview["apparatus"].append({
            **app,
            "crew_details": crew_details,
            "staffing_level": f"{len(app.get('current_crew', []))}/{app.get('max_positions', 4)}",
            "has_cross_staffed_member": has_cross_staffed
        })
    
    return overview


# ============ NOTIFICATIONS ============
@api_router.get("/notifications")
async def get_notifications(user: UserBase = Depends(get_current_user)):
    """Get user notifications"""
    notifications = await db.notifications.find(
        {"$or": [
            {"target_type": "all"},
            {"target_ids": user.user_id},
            {"target_ids": user.station_id},
            {"target_ids": user.battalion_id}
        ]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return notifications

@api_router.post("/notifications")
async def create_notification(data: NotificationCreate, user: UserBase = Depends(require_admin_level(AdminLevel.OFFICER))):
    """Create and send notification"""
    now = datetime.now(timezone.utc).isoformat()
    
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
        "notification_type": data.notification_type.value,
        "title": data.title,
        "message": data.message,
        "sender_id": user.user_id,
        "target_type": data.target_type,
        "target_ids": data.target_ids,
        "is_read": False,
        "created_at": now
    }
    
    await db.notifications.insert_one(notification)
    
    # Broadcast to targets
    if data.target_type == "all":
        await manager.broadcast({"type": "notification", "notification": notification})
    else:
        await manager.broadcast({"type": "notification", "notification": notification}, data.target_ids)
    
    return Notification(**notification)

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: UserBase = Depends(get_current_user)):
    """Mark notification as read"""
    await db.notifications.update_one(
        {"notification_id": notification_id},
        {"$set": {"is_read": True}}
    )
    return {"message": "Marked as read"}


# ============ PASS-ON LOGS ============
@api_router.get("/pass-on-logs")
async def get_pass_on_logs(
    log_type: Optional[PassOnLogType] = None,
    battalion_id: Optional[str] = None,
    user: UserBase = Depends(get_current_user)
):
    """Get pass-on logs"""
    query = {}
    if log_type:
        query["log_type"] = log_type.value
    if battalion_id:
        query["battalion_id"] = battalion_id
    
    logs = await db.pass_on_logs.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return logs

@api_router.post("/pass-on-logs")
async def create_pass_on_log(data: PassOnLogCreate, user: UserBase = Depends(require_admin_level(AdminLevel.OFFICER))):
    """Create pass-on log entry"""
    now = datetime.now(timezone.utc).isoformat()
    
    log = {
        "log_id": f"log_{uuid.uuid4().hex[:8]}",
        "log_type": data.log_type.value,
        "battalion_id": data.battalion_id,
        "title": data.title,
        "content": data.content,
        "author_id": user.user_id,
        "author_name": user.name,
        "created_at": now
    }
    
    await db.pass_on_logs.insert_one(log)
    
    # Broadcast new log
    await manager.broadcast({"type": "new_pass_on_log", "log": log})
    
    return PassOnLog(**log)


# ============ USER MANAGEMENT ============
@api_router.get("/users")
async def get_users(
    company_id: Optional[str] = None,
    admin_level: Optional[AdminLevel] = None,
    search: Optional[str] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.STATION))
):
    """Get users with filters and search"""
    query = {}
    if company_id:
        query["company_ids"] = company_id
    if admin_level:
        query["admin_level"] = admin_level.value
    if search:
        # Search by name, email, or LOSAP number (case-insensitive)
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"losap_number": {"$regex": search, "$options": "i"}}
        ]
    
    users = await db.users.find(query, {"_id": 0}).to_list(1000)
    return users

@api_router.get("/users/search")
async def search_users(
    q: str = Query(..., min_length=1, description="Search query for name, email, or LOSAP"),
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Search users by name, email, or LOSAP number (County-Wide only)"""
    query = {
        "$or": [
            {"name": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
            {"losap_number": {"$regex": q, "$options": "i"}}
        ]
    }
    users = await db.users.find(query, {"_id": 0}).to_list(100)
    return users

@api_router.put("/users/{user_id}/admin-level")
async def update_user_admin_level(user_id: str, level: AdminLevel, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Update user's admin level (County-Wide only)"""
    # Get current user data for audit log
    target_user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    previous_level = target_user.get("admin_level", "member")
    now = datetime.now(timezone.utc).isoformat()
    
    # Only log if level actually changed
    if previous_level != level.value:
        # Create audit log entry
        audit_entry = {
            "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
            "action_type": "admin_level_change",
            "target_user_id": user_id,
            "target_user_email": target_user.get("email"),
            "target_user_name": target_user.get("name"),
            "previous_level": previous_level,
            "new_level": level.value,
            "changed_by_id": user.user_id,
            "changed_by_email": user.email,
            "changed_by_name": user.name,
            "timestamp": now
        }
        await db.audit_logs.insert_one(audit_entry)
    
    # Update user's admin level
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"admin_level": level.value, "updated_at": now}}
    )
    
    updated = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return updated

@api_router.get("/audit-logs")
async def get_audit_logs(
    action_type: Optional[str] = None,
    target_user_id: Optional[str] = None,
    limit: int = Query(default=100, le=500),
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Get audit logs (County-Wide only)"""
    query = {}
    if action_type:
        query["action_type"] = action_type
    if target_user_id:
        query["target_user_id"] = target_user_id
    
    logs = await db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return logs

@api_router.put("/users/{user_id}/suspend")
async def suspend_user(user_id: str, suspend: bool = True, user: UserBase = Depends(require_admin_level(AdminLevel.DISTRICT))):
    """Suspend/unsuspend user (District+ only)"""
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_suspended": suspend, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": f"User {'suspended' if suspend else 'unsuspended'}"}

@api_router.put("/users/{user_id}/available")
async def set_availability(user_id: str, available: bool, user: UserBase = Depends(get_current_user)):
    """Set availability from home"""
    if user.user_id != user_id:
        raise HTTPException(status_code=403, detail="Can only update your own availability")
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"available_from_home": available, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Broadcast availability change
    await manager.broadcast({"type": "availability_update", "user_id": user_id, "available": available})
    
    return {"message": f"Availability set to {available}"}


# ============ MEMBERSHIP APPROVAL ============
@api_router.get("/membership-requests")
async def get_membership_requests(user: UserBase = Depends(require_admin_level(AdminLevel.STATION))):
    """Get pending membership requests for stations"""
    requests = await db.membership_requests.find(
        {"status": "pending"},
        {"_id": 0}
    ).to_list(100)
    return requests

@api_router.post("/membership-requests")
async def request_membership(company_id: str, user: UserBase = Depends(get_current_user)):
    """Request to join a company"""
    now = datetime.now(timezone.utc).isoformat()
    
    request_doc = {
        "request_id": f"req_{uuid.uuid4().hex[:8]}",
        "user_id": user.user_id,
        "user_name": user.name,
        "company_id": company_id,
        "status": "pending",
        "created_at": now
    }
    
    await db.membership_requests.insert_one(request_doc)
    
    # Notify station admins
    station_admins = await db.users.find(
        {"company_ids": company_id, "admin_level": {"$in": [AdminLevel.STATION.value, AdminLevel.COUNTY_WIDE.value]}},
        {"_id": 0, "user_id": 1}
    ).to_list(100)
    
    admin_ids = [a["user_id"] for a in station_admins]
    
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
        "notification_type": NotificationType.APPROVAL_REQUEST.value,
        "title": "Membership Request",
        "message": f"{user.name} requests to join your company",
        "sender_id": user.user_id,
        "target_type": "user",
        "target_ids": admin_ids,
        "is_read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    await manager.broadcast({"type": "notification", "notification": notification}, admin_ids)
    
    return request_doc

@api_router.put("/membership-requests/{request_id}")
async def handle_membership_request(
    request_id: str,
    approved: bool,
    user: UserBase = Depends(require_admin_level(AdminLevel.STATION))
):
    """Approve or reject membership request"""
    request_doc = await db.membership_requests.find_one({"request_id": request_id}, {"_id": 0})
    if not request_doc:
        raise HTTPException(status_code=404, detail="Request not found")
    
    now = datetime.now(timezone.utc).isoformat()
    
    if approved:
        # Add company to user
        await db.users.update_one(
            {"user_id": request_doc["user_id"]},
            {"$addToSet": {"company_ids": request_doc["company_id"]}, "$set": {"updated_at": now}}
        )
    
    await db.membership_requests.update_one(
        {"request_id": request_id},
        {"$set": {"status": "approved" if approved else "rejected", "handled_by": user.user_id, "handled_at": now}}
    )
    
    # Notify requester
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:8]}",
        "notification_type": NotificationType.APPROVAL_REQUEST.value,
        "title": "Membership Request " + ("Approved" if approved else "Rejected"),
        "message": f"Your request has been {'approved' if approved else 'rejected'}",
        "sender_id": user.user_id,
        "target_type": "user",
        "target_ids": [request_doc["user_id"]],
        "is_read": False,
        "created_at": now
    }
    await db.notifications.insert_one(notification)
    await manager.send_personal({"type": "notification", "notification": notification}, request_doc["user_id"])
    
    return {"message": f"Request {'approved' if approved else 'rejected'}"}


# ============ CREDENTIAL CONFIG ============
@api_router.get("/credentials/config")
async def get_credentials_config(user: UserBase = Depends(get_current_user)):
    """Get credential configuration"""
    config = await db.credential_config.find_one({}, {"_id": 0})
    if not config:
        # Default config
        config = {
            "ems": ["CPR", "EMT", "EMTA", "Paramedic"],
            "fire": ["Rookie (1-2yrs)", "Firefighter", "Senior FF"],
            "specialty": ["Confined Space", "Collapse", "Diver", "HazMat", "Rope Rescue", "Swift Water", "Trench"],
            "driver": ["Small Vehicle", "EMS Driver", "Engine", "Squad", "Truck"],
            "officer": ["Fire Officer I", "Fire Officer II", "Fire Officer III", "Fire Officer IV", "HazMat IC", "ISO"]
        }
        await db.credential_config.insert_one(config)
    return config

@api_router.put("/credentials/config")
async def update_credentials_config(config: dict, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Update credential configuration (County-Wide only)"""
    await db.credential_config.update_one({}, {"$set": config}, upsert=True)
    return config


# ============ APPARATUS TYPES CONFIGURATION ============
@api_router.get("/apparatus-types")
async def get_apparatus_types(user: UserBase = Depends(get_current_user)):
    """Get all apparatus types"""
    config = await db.apparatus_types.find_one({}, {"_id": 0})
    if not config:
        # Default apparatus types - Medic Units (ALS/BLS) cannot be cross-staffed
        default_types = [
            {"id": "engine", "name": "Engine", "description": "Fire suppression"},
            {"id": "truck", "name": "Truck", "description": "Ladder operations"},
            {"id": "squad", "name": "Squad", "description": "Rescue operations"},
            {"id": "medic_als", "name": "Medic (ALS)", "description": "Advanced Life Support - No cross-staffing", "prefix": "Medic"},
            {"id": "medic_bls", "name": "Ambulance (BLS)", "description": "Basic Life Support - No cross-staffing", "prefix": "Ambulance"},
            {"id": "rescue", "name": "Rescue", "description": "Technical rescue"},
            {"id": "tanker", "name": "Tanker", "description": "Water supply"},
            {"id": "brush", "name": "Brush", "description": "Wildland firefighting"},
            {"id": "boat", "name": "Boat", "description": "Water rescue"},
            {"id": "command", "name": "Command", "description": "Command vehicle"},
        ]
        config = {"types": default_types}
        await db.apparatus_types.insert_one(config)
    return config.get("types", [])

@api_router.post("/apparatus-types")
async def add_apparatus_type(
    name: str = Query(..., min_length=1),
    description: Optional[str] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Add a new apparatus type (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    type_id = name.lower().replace(" ", "_")
    
    new_type = {
        "id": type_id,
        "name": name,
        "description": description or "",
        "created_at": now
    }
    
    # Get current types
    config = await db.apparatus_types.find_one({})
    if config:
        # Check if type already exists
        existing_types = config.get("types", [])
        if any(t["id"] == type_id or t["name"].lower() == name.lower() for t in existing_types):
            raise HTTPException(status_code=400, detail="Apparatus type already exists")
        
        existing_types.append(new_type)
        await db.apparatus_types.update_one({}, {"$set": {"types": existing_types}})
    else:
        await db.apparatus_types.insert_one({"types": [new_type]})
    
    return new_type

@api_router.put("/apparatus-types/{type_id}")
async def update_apparatus_type(
    type_id: str,
    name: str = Query(..., min_length=1),
    description: Optional[str] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Update an apparatus type name (County-Wide only)"""
    config = await db.apparatus_types.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Apparatus types not configured")
    
    types = config.get("types", [])
    found = False
    for t in types:
        if t["id"] == type_id:
            t["name"] = name
            if description is not None:
                t["description"] = description
            found = True
            break
    
    if not found:
        raise HTTPException(status_code=404, detail="Apparatus type not found")
    
    await db.apparatus_types.update_one({}, {"$set": {"types": types}})
    return {"id": type_id, "name": name, "description": description}

@api_router.delete("/apparatus-types/{type_id}")
async def delete_apparatus_type(
    type_id: str,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Delete an apparatus type (County-Wide only)"""
    config = await db.apparatus_types.find_one({})
    if not config:
        raise HTTPException(status_code=404, detail="Apparatus types not configured")
    
    types = config.get("types", [])
    original_len = len(types)
    types = [t for t in types if t["id"] != type_id]
    
    if len(types) == original_len:
        raise HTTPException(status_code=404, detail="Apparatus type not found")
    
    await db.apparatus_types.update_one({}, {"$set": {"types": types}})
    return {"message": "Apparatus type deleted"}


# ============ MEMBER MANAGEMENT (County-Wide) ============
@api_router.post("/members")
async def create_member(
    request: Request,
    email: str = Query(..., description="Member email"),
    name: str = Query(..., description="Member name"),
    losap_number: Optional[str] = None,
    phone: Optional[str] = None,
    admin_level: AdminLevel = AdminLevel.MEMBER,
    company_ids: Optional[str] = None,  # Comma-separated company IDs
    send_invitation: bool = Query(default=True, description="Send invitation email"),
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Create a new member (County-Wide only) with invitation email"""
    now = datetime.now(timezone.utc).isoformat()
    
    # Check for duplicates
    duplicate_checks = []
    
    existing_email = await db.users.find_one({"email": {"$regex": f"^{email}$", "$options": "i"}})
    if existing_email:
        duplicate_checks.append("email")
    
    if losap_number:
        existing_losap = await db.users.find_one({"losap_number": losap_number})
        if existing_losap:
            duplicate_checks.append("LOSAP number")
    
    if phone:
        existing_phone = await db.users.find_one({"phone": phone})
        if existing_phone:
            duplicate_checks.append("phone number")
    
    if duplicate_checks:
        raise HTTPException(
            status_code=400, 
            detail=f"Duplicate exists for: {', '.join(duplicate_checks)}. If this is an error, contact the system administrator."
        )
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    
    # Generate temporary password
    temp_password = secrets.token_urlsafe(12)
    password_hash = hash_password(temp_password)
    
    # Parse company_ids
    company_id_list = []
    if company_ids:
        company_id_list = [c.strip() for c in company_ids.split(",") if c.strip()]
    
    new_member = {
        "user_id": user_id,
        "email": email,
        "name": name,
        "losap_number": losap_number,
        "phone": phone,
        "password_hash": password_hash,
        "admin_level": admin_level.value,
        "company_ids": company_id_list,
        "notification_battalions": [],
        "credentials": {"ems": [], "fire": [], "specialty": [], "driver": [], "officer": []},
        "devices": [],
        "terms_accepted": False,
        "is_suspended": False,
        "available_from_home": False,
        "created_at": now,
        "created_by": user.user_id
    }
    
    await db.users.insert_one(new_member)
    
    # Send invitation email if requested
    email_result = None
    if send_invitation:
        frontend_url = os.environ.get("FRONTEND_URL", request.headers.get("origin", "https://bcvfa-staff.preview.emergentagent.com"))
        email_result = await email_service.send_invitation(email, name, temp_password, frontend_url)
    
    # Create audit log
    audit_entry = {
        "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
        "action_type": "member_created",
        "target_user_id": user_id,
        "target_user_email": email,
        "target_user_name": name,
        "changed_by_id": user.user_id,
        "changed_by_email": user.email,
        "changed_by_name": user.name,
        "invitation_sent": send_invitation,
        "timestamp": now
    }
    await db.audit_logs.insert_one(audit_entry)
    
    # Return without _id and password_hash
    result = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    return {
        "member": result, 
        "temp_password": temp_password if not send_invitation else None,
        "invitation_sent": send_invitation,
        "email_status": email_result
    }

@api_router.put("/members/{user_id}")
async def update_member(
    user_id: str,
    email: Optional[str] = None,
    losap_number: Optional[str] = None,
    name: Optional[str] = None,
    phone: Optional[str] = None,
    company_ids: Optional[str] = None,  # Comma-separated
    admin_level: Optional[AdminLevel] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Update member details (County-Wide only)"""
    member = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    now = datetime.now(timezone.utc).isoformat()
    update_data = {"updated_at": now}
    
    # Check for duplicates before updating
    if email and email.lower() != member.get("email", "").lower():
        existing = await db.users.find_one({"email": {"$regex": f"^{email}$", "$options": "i"}, "user_id": {"$ne": user_id}})
        if existing:
            raise HTTPException(status_code=400, detail="Email already in use by another member")
        update_data["email"] = email
    
    if losap_number and losap_number != member.get("losap_number"):
        existing = await db.users.find_one({"losap_number": losap_number, "user_id": {"$ne": user_id}})
        if existing:
            raise HTTPException(status_code=400, detail="LOSAP number already in use by another member")
        update_data["losap_number"] = losap_number
    
    if phone and phone != member.get("phone"):
        existing = await db.users.find_one({"phone": phone, "user_id": {"$ne": user_id}})
        if existing:
            raise HTTPException(status_code=400, detail="Phone number already in use by another member")
        update_data["phone"] = phone
    
    if name:
        update_data["name"] = name
    
    if company_ids is not None:
        update_data["company_ids"] = [c.strip() for c in company_ids.split(",") if c.strip()]
    
    if admin_level:
        update_data["admin_level"] = admin_level.value
    
    await db.users.update_one({"user_id": user_id}, {"$set": update_data})
    
    # Create audit log
    audit_entry = {
        "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
        "action_type": "member_updated",
        "target_user_id": user_id,
        "changes": {k: v for k, v in update_data.items() if k != "updated_at"},
        "changed_by_id": user.user_id,
        "changed_by_email": user.email,
        "changed_by_name": user.name,
        "timestamp": now
    }
    await db.audit_logs.insert_one(audit_entry)
    
    result = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    return result

@api_router.delete("/members/{user_id}")
async def delete_member(
    user_id: str,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Delete a member (County-Wide only)"""
    # Prevent self-deletion
    if user_id == user.user_id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    # Get member info for audit log
    member = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Remove from all apparatus crews
    await db.apparatus.update_many(
        {"current_crew": user_id},
        {"$pull": {"current_crew": user_id}}
    )
    
    # Delete user sessions
    await db.user_sessions.delete_many({"user_id": user_id})
    
    # Delete the user
    result = await db.users.delete_one({"user_id": user_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    
    # Create audit log
    audit_entry = {
        "audit_id": f"audit_{uuid.uuid4().hex[:12]}",
        "action_type": "member_deleted",
        "target_user_id": user_id,
        "target_user_email": member.get("email"),
        "target_user_name": member.get("name"),
        "changed_by_id": user.user_id,
        "changed_by_email": user.email,
        "changed_by_name": user.name,
        "timestamp": now
    }
    await db.audit_logs.insert_one(audit_entry)
    
    return {"message": "Member deleted successfully"}
@api_router.get("/minimum-staffing")
async def get_minimum_staffing(user: UserBase = Depends(get_current_user)):
    """Get minimum staffing requirements by apparatus type"""
    configs = await db.minimum_staffing.find({}, {"_id": 0}).to_list(100)
    
    if not configs:
        # Return default minimum staffing
        defaults = [
            {"apparatus_type": "Engine", "minimum_positions": 3, "description": "Minimum for fire suppression operations"},
            {"apparatus_type": "Truck", "minimum_positions": 4, "description": "Minimum for ladder operations"},
            {"apparatus_type": "Squad", "minimum_positions": 2, "description": "Minimum for rescue operations"},
            {"apparatus_type": "Ambulance", "minimum_positions": 2, "description": "Minimum for EMS operations"},
            {"apparatus_type": "Rescue", "minimum_positions": 4, "description": "Minimum for technical rescue"},
            {"apparatus_type": "Tanker", "minimum_positions": 2, "description": "Minimum for water supply"},
            {"apparatus_type": "Brush", "minimum_positions": 2, "description": "Minimum for brush/wildland"},
            {"apparatus_type": "Boat", "minimum_positions": 2, "description": "Minimum for water rescue"},
            {"apparatus_type": "Command", "minimum_positions": 1, "description": "Minimum for command vehicle"},
        ]
        return defaults
    
    return configs

@api_router.put("/minimum-staffing")
async def update_minimum_staffing(configs: List[dict], user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Update minimum staffing requirements (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    
    # Clear existing and insert new
    await db.minimum_staffing.delete_many({})
    
    for config in configs:
        config["updated_at"] = now
        config["updated_by"] = user.user_id
        await db.minimum_staffing.insert_one(config)
    
    # Return without _id
    result = await db.minimum_staffing.find({}, {"_id": 0}).to_list(100)
    return result

@api_router.put("/minimum-staffing/{apparatus_type}")
async def update_single_minimum_staffing(
    apparatus_type: str,
    minimum_positions: int,
    description: Optional[str] = None,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Update minimum staffing for a single apparatus type (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    
    update_data = {
        "apparatus_type": apparatus_type,
        "minimum_positions": minimum_positions,
        "description": description,
        "updated_at": now,
        "updated_by": user.user_id
    }
    
    await db.minimum_staffing.update_one(
        {"apparatus_type": apparatus_type},
        {"$set": update_data},
        upsert=True
    )
    
    return update_data


# ============ API CONFIG (Placeholder endpoints) ============
@api_router.get("/api-config")
async def get_api_config(user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Get API configuration for external integrations"""
    configs = await db.api_configs.find({}, {"_id": 0}).to_list(100)
    return configs

@api_router.post("/api-config")
async def create_api_config(
    name: str,
    category: str,  # county-wide, battalion-wide, company-wide
    config: dict,
    user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))
):
    """Create API configuration (placeholder for future integrations)"""
    now = datetime.now(timezone.utc).isoformat()
    
    api_config = {
        "config_id": f"api_{uuid.uuid4().hex[:8]}",
        "name": name,
        "category": category,
        "config": config,
        "enabled": True,
        "created_at": now
    }
    
    await db.api_configs.insert_one(api_config)
    return api_config


# ============ TERMS & CONDITIONS ============
@api_router.get("/terms")
async def get_terms():
    """Get terms and conditions document"""
    terms = await db.terms.find_one({}, {"_id": 0})
    if not terms:
        terms = {
            "version": "1.0",
            "content": """
BALTIMORE COUNTY VOLUNTEER FIREFIGHTER'S ASSOCIATION
STAFFING APPLICATION TERMS AND CONDITIONS

1. ACCEPTANCE OF TERMS
By accessing and using this application, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions.

2. USE OF APPLICATION
This application is intended for use by registered members of the Baltimore County Volunteer Firefighter's Association. You agree to use the application only for lawful purposes related to volunteer firefighting activities.

3. NOTIFICATIONS
By using this application, you consent to receive push notifications regarding:
- Staffing updates and requests
- Emergency pages and alerts
- Administrative communications
- Timer-based follow-ups for crew status

4. DATA AND PRIVACY
Your personal information, including LOSAP number, credentials, and contact information, will be used solely for staffing coordination and emergency response purposes.

5. DEVICE REGISTRATION
Each device you register will receive notifications. You are responsible for managing your registered devices through the application settings.

6. ACCURACY OF INFORMATION
You agree to provide accurate and current information regarding your credentials, availability, and contact details.

7. CHANGES TO TERMS
The Association reserves the right to modify these terms at any time. Continued use of the application constitutes acceptance of any changes.

Last Updated: January 2025
            """,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.terms.insert_one(terms)
        # Return the terms without the _id field
        return {k: v for k, v in terms.items() if k != '_id'}
    return terms


# ============ BULK IMPORT ENDPOINTS ============
class BulkStationImport(BaseModel):
    stations: List[dict]  # name, company_id, battalion_id, zone_id

class BulkApparatusImport(BaseModel):
    apparatus: List[dict]  # apparatus_id (optional for update), name, apparatus_type, station_id, company_id, max_positions, status
    update_existing: bool = True  # If true, update existing apparatus by name or apparatus_id

class BulkPersonnelImport(BaseModel):
    personnel: List[dict]  # email, name, losap_number, phone, admin_level, company_ids, credentials

class MinimumStaffingConfig(BaseModel):
    apparatus_type: str
    minimum_positions: int
    description: Optional[str] = None

@api_router.post("/bulk/stations")
async def bulk_import_stations(data: BulkStationImport, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Bulk import stations (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    results = {"success": 0, "failed": 0, "errors": []}
    
    for station_data in data.stations:
        try:
            if not station_data.get("name") or not station_data.get("company_id"):
                results["failed"] += 1
                results["errors"].append(f"Missing name or company_id: {station_data}")
                continue
            
            station = {
                "station_id": f"sta_{uuid.uuid4().hex[:8]}",
                "name": station_data["name"],
                "company_id": station_data["company_id"],
                "battalion_id": station_data.get("battalion_id"),
                "zone_id": station_data.get("zone_id"),
                "tv_display_url": None,
                "created_at": now
            }
            await db.stations.insert_one(station)
            results["success"] += 1
        except Exception as e:
            results["failed"] += 1
            results["errors"].append(f"Error importing {station_data.get('name', 'unknown')}: {str(e)}")
    
    return results

@api_router.post("/bulk/apparatus")
async def bulk_import_apparatus(data: BulkApparatusImport, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Bulk import/update apparatus (County-Wide only)
    
    CSV Fields Format:
    - apparatus_id: Optional - if provided, updates existing apparatus
    - name: Required - apparatus name (also used for matching if apparatus_id not provided)
    - apparatus_type: Engine, Truck, Squad, Ambulance, Rescue, Tanker, Brush, Boat, Command
    - station_id: Required - station identifier
    - company_id: Required - company identifier  
    - max_positions: Maximum crew positions (default: 4)
    - status: on_duty, off_duty, out_of_service (default: off_duty)
    """
    now = datetime.now(timezone.utc).isoformat()
    results = {"success": 0, "updated": 0, "created": 0, "failed": 0, "errors": []}
    
    for app_data in data.apparatus:
        try:
            if not app_data.get("name"):
                results["failed"] += 1
                results["errors"].append(f"Missing name: {app_data}")
                continue
            
            # Check if apparatus exists (by apparatus_id or name)
            existing = None
            if app_data.get("apparatus_id"):
                existing = await db.apparatus.find_one({"apparatus_id": app_data["apparatus_id"]}, {"_id": 0})
            
            if not existing and data.update_existing:
                # Try to find by name
                existing = await db.apparatus.find_one({"name": app_data["name"]}, {"_id": 0})
            
            if existing and data.update_existing:
                # Update existing apparatus
                update_fields = {"updated_at": now}
                
                if app_data.get("apparatus_type"):
                    update_fields["apparatus_type"] = app_data["apparatus_type"]
                if app_data.get("station_id"):
                    update_fields["station_id"] = app_data["station_id"]
                if app_data.get("company_id"):
                    update_fields["company_id"] = app_data["company_id"]
                if app_data.get("max_positions"):
                    update_fields["max_positions"] = int(app_data["max_positions"])
                if app_data.get("status"):
                    update_fields["status"] = app_data["status"]
                
                await db.apparatus.update_one(
                    {"apparatus_id": existing["apparatus_id"]},
                    {"$set": update_fields}
                )
                results["updated"] += 1
                results["success"] += 1
            else:
                # Create new apparatus
                if not app_data.get("station_id") or not app_data.get("company_id"):
                    results["failed"] += 1
                    results["errors"].append(f"Missing station_id or company_id for new apparatus: {app_data.get('name')}")
                    continue
                
                apparatus = {
                    "apparatus_id": f"app_{uuid.uuid4().hex[:8]}",
                    "name": app_data["name"],
                    "apparatus_type": app_data.get("apparatus_type", "Engine"),
                    "station_id": app_data["station_id"],
                    "company_id": app_data["company_id"],
                    "status": app_data.get("status", ApparatusStatus.OFF_DUTY.value),
                    "max_positions": int(app_data.get("max_positions", 4)),
                    "current_crew": [],
                    "crew_leader_id": None,
                    "created_at": now
                }
                await db.apparatus.insert_one(apparatus)
                results["created"] += 1
                results["success"] += 1
        except Exception as e:
            results["failed"] += 1
            results["errors"].append(f"Error importing {app_data.get('name', 'unknown')}: {str(e)}")
    
    return results

@api_router.get("/bulk/apparatus/template")
async def get_apparatus_csv_template(user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Get CSV template for apparatus import/update"""
    return {
        "fields": [
            {"name": "apparatus_id", "required": False, "description": "Existing apparatus ID (for updates)"},
            {"name": "name", "required": True, "description": "Apparatus name (e.g., Engine 301)"},
            {"name": "apparatus_type", "required": True, "description": "Type: Engine, Truck, Squad, Ambulance, Rescue, Tanker, Brush, Boat, Command"},
            {"name": "station_id", "required": True, "description": "Station identifier"},
            {"name": "company_id", "required": True, "description": "Company identifier"},
            {"name": "max_positions", "required": False, "description": "Maximum crew positions (default: 4)"},
            {"name": "status", "required": False, "description": "Status: on_duty, off_duty, out_of_service (default: off_duty)"}
        ],
        "example_csv": "apparatus_id,name,apparatus_type,station_id,company_id,max_positions,status\n,Engine 301,Engine,sta_xxx,comp_xxx,4,off_duty\napp_existing,Engine 302,Engine,sta_xxx,comp_xxx,6,on_duty"
    }

@api_router.post("/bulk/personnel")
async def bulk_import_personnel(data: BulkPersonnelImport, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Bulk import personnel (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    results = {"success": 0, "failed": 0, "errors": [], "created_users": []}
    
    for person_data in data.personnel:
        try:
            if not person_data.get("email") or not person_data.get("name"):
                results["failed"] += 1
                results["errors"].append(f"Missing email or name: {person_data}")
                continue
            
            # Check if user already exists
            existing = await db.users.find_one({"email": person_data["email"]}, {"_id": 0})
            if existing:
                results["failed"] += 1
                results["errors"].append(f"User already exists: {person_data['email']}")
                continue
            
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            new_user = {
                "user_id": user_id,
                "email": person_data["email"],
                "name": person_data["name"],
                "picture": None,
                "losap_number": person_data.get("losap_number"),
                "phone": person_data.get("phone"),
                "admin_level": person_data.get("admin_level", "member"),
                "company_ids": person_data.get("company_ids", []),
                "battalion_id": person_data.get("battalion_id"),
                "zone_id": person_data.get("zone_id"),
                "station_id": person_data.get("station_id"),
                "credentials": person_data.get("credentials", {"ems": [], "fire": [], "specialty": [], "driver": [], "officer": []}),
                "devices": [],
                "terms_accepted": False,
                "is_suspended": False,
                "available_from_home": False,
                "created_at": now
            }
            await db.users.insert_one(new_user)
            results["success"] += 1
            results["created_users"].append({"email": person_data["email"], "user_id": user_id})
        except Exception as e:
            results["failed"] += 1
            results["errors"].append(f"Error importing {person_data.get('email', 'unknown')}: {str(e)}")
    
    return results


# ============ DASHBOARD CONFIGURATION ============
class DashboardWidget(BaseModel):
    widget_id: str
    widget_type: str  # stats, apparatus_grid, pass_on_logs, notifications, nearby_stations
    title: str
    enabled: bool = True
    position: int = 0
    config: Dict[str, Any] = {}

class DashboardConfig(BaseModel):
    admin_level: str  # member, crew_leader, station, officer, district, county_wide
    widgets: List[DashboardWidget]
    layout: str = "grid"  # grid, list
    refresh_interval: int = 30  # seconds
    theme: Dict[str, Any] = {}

@api_router.get("/dashboard-config/{admin_level}")
async def get_dashboard_config(admin_level: str, user: UserBase = Depends(get_current_user)):
    """Get dashboard configuration for a specific admin level"""
    config = await db.dashboard_configs.find_one({"admin_level": admin_level}, {"_id": 0})
    
    if not config:
        # Return default configuration
        default_widgets = [
            {"widget_id": "stats", "widget_type": "stats", "title": "Overview Stats", "enabled": True, "position": 0, "config": {}},
            {"widget_id": "apparatus_grid", "widget_type": "apparatus_grid", "title": "Apparatus Status", "enabled": True, "position": 1, "config": {}},
            {"widget_id": "notifications", "widget_type": "notifications", "title": "Recent Notifications", "enabled": True, "position": 2, "config": {"limit": 5}},
        ]
        
        # Add level-specific widgets
        if admin_level in ["station", "district", "county_wide"]:
            default_widgets.append({"widget_id": "pass_on_logs", "widget_type": "pass_on_logs", "title": "Pass-On Logs", "enabled": True, "position": 3, "config": {"limit": 5}})
        
        if admin_level == "station":
            default_widgets.append({"widget_id": "nearby_stations", "widget_type": "nearby_stations", "title": "Nearby Stations", "enabled": True, "position": 4, "config": {}})
        
        if admin_level in ["district", "county_wide"]:
            default_widgets.append({"widget_id": "battalion_overview", "widget_type": "battalion_overview", "title": "Battalion Overview", "enabled": True, "position": 4, "config": {}})
        
        if admin_level == "crew_leader":
            default_widgets.append({"widget_id": "crew_timer", "widget_type": "crew_timer", "title": "Crew Status Timer", "enabled": True, "position": 3, "config": {"interval_hours": 2}})
        
        config = {
            "admin_level": admin_level,
            "widgets": default_widgets,
            "layout": "grid",
            "refresh_interval": 30,
            "theme": {}
        }
    
    return config

@api_router.get("/dashboard-configs")
async def get_all_dashboard_configs(user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Get all dashboard configurations (County-Wide only)"""
    configs = await db.dashboard_configs.find({}, {"_id": 0}).to_list(100)
    
    # Add default configs for levels that don't have custom configs
    existing_levels = {c["admin_level"] for c in configs}
    all_levels = ["member", "crew_leader", "station", "officer", "district", "county_wide"]
    
    for level in all_levels:
        if level not in existing_levels:
            # Get default config
            default_config = await get_dashboard_config(level, user)
            default_config["is_default"] = True
            configs.append(default_config)
    
    return configs

@api_router.put("/dashboard-config/{admin_level}")
async def update_dashboard_config(admin_level: str, config: DashboardConfig, user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Update dashboard configuration for a specific admin level (County-Wide only)"""
    now = datetime.now(timezone.utc).isoformat()
    
    config_dict = config.model_dump()
    config_dict["admin_level"] = admin_level
    config_dict["updated_at"] = now
    config_dict["updated_by"] = user.user_id
    
    await db.dashboard_configs.update_one(
        {"admin_level": admin_level},
        {"$set": config_dict},
        upsert=True
    )
    
    return config_dict

@api_router.get("/dashboard-widget-types")
async def get_dashboard_widget_types(user: UserBase = Depends(require_admin_level(AdminLevel.COUNTY_WIDE))):
    """Get available dashboard widget types"""
    return {
        "widget_types": [
            {"type": "stats", "name": "Overview Statistics", "description": "Shows total apparatus, on duty, off duty, and personnel counts"},
            {"type": "apparatus_grid", "name": "Apparatus Grid", "description": "Grid of apparatus cards with status and staffing"},
            {"type": "apparatus_list", "name": "Apparatus List", "description": "List view of apparatus with details"},
            {"type": "notifications", "name": "Notifications", "description": "Recent notifications and alerts"},
            {"type": "pass_on_logs", "name": "Pass-On Logs", "description": "Recent pass-on log entries"},
            {"type": "nearby_stations", "name": "Nearby Stations", "description": "Status of nearby stations"},
            {"type": "battalion_overview", "name": "Battalion Overview", "description": "Overview of battalion staffing"},
            {"type": "crew_timer", "name": "Crew Status Timer", "description": "Timer for crew status follow-ups"},
            {"type": "available_members", "name": "Available Members", "description": "Members available from home"},
            {"type": "membership_requests", "name": "Membership Requests", "description": "Pending membership requests"},
            {"type": "incident_alerts", "name": "Incident Alerts", "description": "Active incident notifications"},
        ]
    }


# ============ WEBSOCKET ENDPOINT ============
@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    """WebSocket for real-time updates"""
    await manager.connect(websocket, user_id)
    try:
        while True:
            data = await websocket.receive_text()
            # Handle ping/pong for keepalive
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(user_id)


# ============ HEALTH CHECK ============
@api_router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}


# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
