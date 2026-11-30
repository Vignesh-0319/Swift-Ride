# SwiftRide API

The backend uses Express, MongoDB, and JWT bearer sessions. See the [project README](../README.md) for local setup.

## Phone verification

Use `OTP_PROVIDER=mock` for local development. The API returns a random test code in this mode. Deploy with `NODE_ENV=production`, `OTP_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM` set to your Twilio account credentials and SMS sender number. Production rejects mock delivery. Enter phone numbers with their country code. Codes expire after five minutes and allow up to five verification attempts.

To use Twilio Verify, set `OTP_PROVIDER=twilio-verify`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID`. Twilio manages code generation and checking. The trial service accepts verified test numbers.

## Booking and tracking

A new ride is requested until an online driver with the matching vehicle tier accepts it. The driver dashboard shows pickups within 10 km of the driver's latest position. Keep the dashboard open and enable location access to share position updates. A rider's ride page polls the API for the ride status and the assigned driver's latest position. The booking estimate and stored fare use the same server rates in INR.

To try a driver account locally, provision a user with `role: "driver"` in your test database. The optional demo seed replaces driver records in the configured database and is intended only for a disposable local database. The sample driver locations start in New York City. Sign in with a driver account and enable location sharing to publish the browser's location.

## API

The paths below are the ones used by the frontend. Existing clients can also use the `/api` prefix.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health |
| POST | `/auth/request-otp` | Public | Send a verification code |
| POST | `/auth/verify-otp` | Public | Verify a code and return a user and token |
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
