# CloudSnap usage monitoring

This Express service tracks per-user bandwidth for the [CloudSnap team photo gallery](https://github.com/Me-AU/CloudSnap). MongoDB stores usage totals. Nodemailer handles requests to send alerts.

| Request | Example body | Behavior |
|---|---|---|
| `POST /monitor/:userId` | `{"bandwidthBytes":1024}` | Adds bytes to the current server-local day’s total. The first update on a new day starts a fresh total. Negative values return HTTP 400. |
| `POST /alert/:userId` | `{"email":"example@example.invalid"}` | Attempts to send an alert for a user with recorded usage. Returns HTTP 404 when no usage record exists. The caller decides when to request an alert. |

The alert response acknowledges the request. Mail delivery happens separately and can fail after the acknowledgement.

## Local setup

Install the dependencies with `npm install` and start the service with `node app.js`. The port defaults to 3000 and can be set with `PORT`. Set `MONGO_USERNAME`, `MONGO_PASSWORD`, and `MONGO_DATABASE` for the MongoDB host configured in `app.js`. Set `EMAIL_USER` and `EMAIL_PASS` for the Nodemailer transport. Use environment variables and keep their values out of source control. Using a different MongoDB host requires updating the host in the source.

## Verified behavior

Six offline checks used a database stub and mail stub to exercise record creation, same-day updates, daily reset, negative-input handling, missing alert users, and an explicit mail request. A separate stubbed mail failure still received an HTTP 200 response. Live database operations and mail delivery were outside these checks. [Reviewed service code](https://github.com/Me-AU/usage-monitoring-microservice/blob/d7848afa77dd35f9e473ab3b086872813877ba3d/app.js)
