# SwiftRide API

The backend uses Express, MongoDB, and JWT bearer sessions. See the [project README](../README.md) for local setup.

## Email and password sign-in

New riders sign up with a name, email and password and can sign in without any delivery service. Email is normalized to lowercase and used as a login identifier; this demo does **not** verify email ownership or provide password-reset emails. It must not treat the entered email as a verified contact. Passwords require at least 12 characters and at most 72 UTF-8 bytes, are bcrypt-hashed, and are excluded from profile and session responses. The API applies per-instance request rate limits; use a distributed limit and verified email/recovery before operating a production consumer service.

Existing phone accounts keep their user IDs, rides, role and wallet. While signed in, choose “Set up email” to attach credentials to that account. If signed out, use the legacy phone-account migration option while your SMS provider is available. An existing editable profile email is not an authentication credential and is never used to merge accounts. After adding email credentials, that account uses email/password only.

On MongoDB 5+, the first email registration or link creates unique sparse indexes for the login email and real phone numbers, then retires only the previous non-sparse `phone_1` index. This allows multiple email-only accounts without changing existing data or relaxing phone uniqueness. Test this against a disposable copy of the database before deploying; old SMS-only deployments sharing the same database should be retired. Never run seed scripts against a live database.

Set `OTP_PROVIDER=mock` for optional local legacy-phone migration tests. In production, keep the current Twilio settings only if existing users still need to migrate. No Twilio credentials are required for email login.

## Authentication tests

Run `npm test` for normalization and password tests. To include the HTTP and database regression, start a disposable local MongoDB 5+ instance and run `SWIFTRIDE_TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test`. The test creates and deletes its own uniquely named local database; it never uses `MONGO_URI` or touches a deployment.

## Booking and tracking

A new ride is requested until an online driver with the matching vehicle tier accepts it. The driver dashboard shows pickups within 10 km of the driver's latest position. Keep the dashboard open and enable location access to share position updates. A rider's ride page polls the API for the ride status and the assigned driver's latest position. The booking estimate and stored fare use the same server rates in INR.

To try a driver account locally, register with email and then have an administrator set `role: "driver"` in your disposable test database. The optional demo seed replaces driver records in the configured database and is intended only for a disposable local database. The sample driver locations start in New York City. Sign in with a driver account and enable location sharing to publish the browser's location.

## API

The paths below are the ones used by the frontend. Existing clients can also use the `/api` prefix.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health |
| POST | `/auth/register` | Public | Create a new email/password rider account |
| POST | `/auth/login` | Public | Sign in with email and password |
| POST | `/auth/link-email` | Signed in | Add email credentials to an existing phone account |
| POST | `/auth/request-otp` | Public | Legacy account migration only |
| POST | `/auth/verify-otp` | Public | Verify an existing phone account |
| GET | `/auth/me` | Signed in | Restore the current user |
| GET, PATCH | `/profile` | Signed in | Read or update your profile |
| POST | `/rides/estimate` | Signed in | Quote distance and fare |
| POST | `/rides` | Signed in | Create a ride request |
| GET | `/rides` | Signed in | List your ride requests |
| GET | `/rides/:id` | Rider or assigned driver | Read ride details and active driver location |
| PATCH | `/rides/:id/cancel` | Rider | Cancel an eligible ride |
| POST | `/rides/:id/accept` | Online driver | Accept an available ride |
| GET | `/drivers/nearby` | Signed in | Find nearby online drivers |
| GET | `/drivers/rides` | Driver | List nearby pending requests and assigned rides |
| POST | `/drivers/location` | Driver | Update driver position and availability |
| PATCH | `/drivers/offline` | Driver | Stop offering rides to this driver |
| GET | `/wallet` | Signed in | Wallet balance and transactions |
| POST | `/wallet/topup` | Signed in | Mock top-up |
| GET, POST | `/support/tickets` | Signed in | List or open support tickets |

For `POST /rides/estimate` and `POST /rides`, send `pickup` and `drop` as objects containing `address`, `lat`, and `lng`, along with the `vehicle` tier.
