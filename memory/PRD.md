# Baltimore County Volunteer Firefighter's Association - Staffing System

## Project Overview
A comprehensive web application for BCVFA members and companies to share real-time information about station and apparatus staffing numbers.

## Original Problem Statement
Build an app for the Baltimore County Volunteer Firefighter's Association's members and member companies to share information about station and apparatus staffing numbers. The app should support:
- Multi-level administrative access (County-Wide, District, Station, Officer, Crew Leader, Member)
- Apparatus staffing management with real-time updates
- Pass-on logs for different categories (All, EMS, Fire, Battalion)
- Notification/paging system
- TV display mode for stations
- Credential tracking across multiple categories (EMS, Fire, Specialty, Driver, Officer)

## User Personas
1. **County Administrator** - Full system control, manages all companies, battalions, credentials
2. **District Administrator** - Manages battalion operations, receives incident notifications
3. **Station Administrator** - Controls station apparatus, manages station TV display
4. **Officer** - Manages apparatus crews and assignments
5. **Crew Leader** - Receives staffing notifications, manages crew status
6. **Member** - Joins/leaves apparatus crews, updates availability

## Technology Stack
- **Frontend**: React with Tailwind CSS, Shadcn/UI components
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Authentication**: Emergent-managed Google OAuth
- **Real-time Updates**: WebSocket

## What's Been Implemented (January 2025)

### Core Features ✅
- [x] Google OAuth authentication via Emergent Auth
- [x] User registration with LOSAP number, credentials, company affiliations
- [x] Terms and conditions acceptance flow
- [x] Multi-level role-based access control
- [x] Real-time WebSocket updates

### Admin Features ✅
- [x] County-Wide: Company/Battalion/Zone/Station/Apparatus CRUD
- [x] County-Wide: User admin level management (NEW - User Management Tab)
- [x] County-Wide: User search by name, email, or LOSAP number (NEW)
- [x] County-Wide: User suspension/reactivation
- [x] District+: User access control
- [x] Station+: Apparatus management

### Staffing Features ✅
- [x] Dashboard with apparatus overview
- [x] Join/Leave apparatus functionality
- [x] Real-time staffing level updates
- [x] Status indicators (On Duty, Off Duty, Out of Service)
- [x] Filter by Battalion/Company
- [x] Cross-staffing feature (max 2 apparatus per member) (NEW)
- [x] Cross-staffed icon indicator on dashboard (NEW)

### Communication Features ✅
- [x] Pass-on logs (All, EMS, Fire, Battalion)
- [x] Notification system
- [x] Real-time notification delivery via WebSocket

### Display Features ✅
- [x] TV Display mode for stations
- [x] Responsive design (Desktop/Tablet/Mobile)
- [x] Emergency services themed dark UI
- [x] Admin level displayed under user name with color coding (NEW)

### User Features ✅
- [x] Profile management
- [x] Availability from home toggle
- [x] Device registration
- [x] Credential display

## P0 - Critical (Completed)
- ✅ Authentication and authorization
- ✅ Basic staffing dashboard
- ✅ Apparatus join/leave
- ✅ Admin panel for data management
- ✅ User Management with admin level assignment

## P1 - Important (Partially Complete)
- ✅ Pass-on logs
- ✅ Notifications
- ✅ Global Admin Panel with CSV import and Dashboard Config
- ✅ User Management tab in Global Admin Panel
- ⬜ Paging feature (Page all members by station/battalion)
- ⬜ 2-hour timer follow-ups for crew leaders
- ⬜ Membership approval workflow

## P2 - Nice to Have
- ⬜ External API integrations (placeholder endpoints exist)
- ⬜ Incident escalation notifications
- ⬜ Station-to-station paging
- ⬜ Custom TV display configuration

## API Routes
- `POST /api/auth/session` - Exchange session_id for token
- `GET /api/auth/me` - Get current user
- `POST /api/auth/register` - Complete registration
- `POST /api/auth/accept-terms` - Accept terms
- `GET/POST /api/companies` - Company management
- `GET/POST /api/battalions` - Battalion management
- `GET/POST /api/zones` - Zone management
- `GET/POST /api/stations` - Station management
- `GET/POST /api/apparatus` - Apparatus management
- `POST /api/apparatus/{id}/join` - Join crew
- `POST /api/apparatus/{id}/leave` - Leave crew
- `GET /api/staffing/overview` - Staffing dashboard data
- `GET/POST /api/pass-on-logs` - Pass-on log management
- `GET/POST /api/notifications` - Notification management
- `GET/PUT /api/users` - User management
- `GET /api/users/search` - Search users by name/email/LOSAP (NEW)
- `PUT /api/users/{user_id}/admin-level` - Update user admin level
- `GET /api/audit-logs` - Get role change audit history (NEW)
- `GET /api/apparatus-types` - Get all apparatus types
- `POST /api/apparatus-types` - Add new apparatus type (County-Wide)
- `PUT /api/apparatus-types/{type_id}` - Update apparatus type name (County-Wide)
- `DELETE /api/apparatus-types/{type_id}` - Delete apparatus type (County-Wide)
- `POST /api/members` - Create new member (County-Wide)
- `DELETE /api/members/{user_id}` - Delete member (County-Wide)
- `GET /api/credentials/config` - Credential configuration
- `GET /api/terms` - Terms and conditions
- `POST /api/bulk/stations` - Bulk import stations (County-Wide)
- `POST /api/bulk/apparatus` - Bulk import apparatus (County-Wide)
- `POST /api/bulk/personnel` - Bulk import personnel (County-Wide)
- `GET/PUT /api/dashboard-config/{admin_level}` - Dashboard configuration
- `GET /api/dashboard-configs` - All dashboard configurations
- `GET /api/dashboard-widget-types` - Available widget types
- `GET/PUT /api/minimum-staffing` - Minimum staffing configuration

## Database Collections
- `users` - User accounts with credentials
- `user_sessions` - Authentication sessions
- `companies` - Member companies (29 total)
- `battalions` - West, Central, East
- `zones` - Battalion zones
- `stations` - Fire stations
- `apparatus` - Fire apparatus (engines, trucks, ambulances, etc.)
- `notifications` - System notifications
- `pass_on_logs` - Pass-on log entries
- `membership_requests` - Pending membership approvals
- `credential_config` - Credential options configuration
- `terms` - Terms and conditions document
- `api_configs` - External API configurations (placeholder)
- `minimum_staffing` - Minimum staffing requirements by apparatus type
- `audit_logs` - Role change audit trail (NEW)
- `apparatus_types` - Configurable apparatus types (NEW)

## Admin Access Levels
| Level | Color | Permissions |
|-------|-------|-------------|
| County-Wide | Red | Full system access, manage all companies, users, and settings |
| District | Orange | Manage battalion operations, receive incident notifications |
| Station | Amber | Manage station apparatus and TV displays |
| Officer | Blue | Manage apparatus crews and assignments |
| Crew Leader | Emerald | Receive staffing notifications, manage crew status |
| Member | Gray | Join/leave crews, update availability |

## Next Action Items
1. Implement paging feature for mass notifications
2. Add 2-hour timer follow-up system for crew leaders
3. Complete membership approval workflow with popup notifications
4. Add incident duration tracking for District admins
5. Implement station-to-station communication
6. Dynamic dashboard widget rendering based on admin configuration

## Changelog
- **Jan 11, 2025**: Redefined Ambulance to Medic Unit with ALS (prefix "Medic") and BLS (prefix "Ambulance") - no cross-staffing allowed
- **Jan 11, 2025**: Added station membership system - members must request to join stations, approved by station officers
- **Jan 11, 2025**: Dashboard requires station selection for members - only shows that station's apparatus
- **Jan 11, 2025**: Added "Join Station" feature on dashboard for requesting station membership
- **Jan 11, 2025**: Major authentication overhaul - LOSAP login for members, email login for admins, removed Google OAuth, added password recovery, email invitations (MOCKED)
- **Jan 11, 2025**: Added duplicate checking on signup (email, LOSAP, phone)
- **Jan 11, 2025**: Added Global Admin features: apparatus types management (add/edit/delete) and member management (add/delete)
- **Jan 11, 2025**: Renamed "Company" to "Station Number" throughout the app with proper ordering (Station Number → Station Name)
- **Jan 11, 2025**: Added Role Change Audit Log feature to track all admin level changes
- **Jan 10, 2025**: Added User Management tab to Global Admin Panel with search and admin level assignment
- **Jan 10, 2025**: Added cross-staffing feature (max 2 apparatus per member) with visual indicator
- **Jan 10, 2025**: Added color-coded admin level display under user names in sidebar
- **Jan 10, 2025**: Reset admin access - only webmaster@bcvfa.org has County-Wide access
