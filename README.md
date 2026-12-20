# CloudSnap usage monitoring

**The alert endpoint returns HTTP 200 even when Nodemailer rejects the message.** I tested successful and rejected handoffs with a fake mail transport. A caller can use that response to acknowledge a request, but it needs separate evidence to confirm delivery.

I developed [CloudSnap](https://github.com/Me-AU/CloudSnap) with my team. For this Express service, I designed the API with my teammates and tested what the gallery could infer from each response. One endpoint records bandwidth per user in MongoDB. The first transfer after the server’s local date changes starts a fresh daily total. A separate endpoint requests an email alert.

The seven offline checks below exercise the real handlers against a controlled clock and an in-memory collection. They send no email.

[Inspect the alert handlers](app.js) · [Read the seven offline checks](check-offline.cjs)

## Verified behavior

Run this from the current service repository with Node.js 18 or later. The check needs no package installation, credentials, server or network.

```sh
node check-offline.cjs
```

The [test script](check-offline.cjs) calls the handlers registered by [app.js](app.js). It substitutes an in-memory collection, a controlled clock, an Express route recorder and a fake mail transport. Here is the complete sequence for the fictional user `fixture-7`, except for the missing-user check.

**Bandwidth updates**

1. **Day 1 · HTTP 200** — Add 1,024 bytes to create the first usage record.
2. **Day 1 · HTTP 200** — Add 512 bytes. The same record now holds 1,536 bytes.
3. **Day 2 · HTTP 200** — Add 128 bytes. The service resets the counter on the first update of the new local day, leaving 128 bytes.
4. **Invalid input · HTTP 400** — Submit −1 byte. The total stays at 128. No mail has been requested.

**Alert requests**

5. **Unknown user · HTTP 404** — No usage record exists, so the service skips the mail attempt.
6. **Accepted by transport · HTTP 200** — The mock transport accepts the message.
7. **Rejected by transport · HTTP 200** — The service logs a failure. The caller sees exactly the same response as in step 6.

The final line should read `7 checks passed. A mail failure still produced HTTP 200.` These are handler-level checks. They do not exercise a live database, SMTP service or HTTP server.

## Why the responses match

In [app.js](app.js), the route waits for `alertUserOnHighUsage`. That function starts `sendEmailAlert` and returns success before it knows the result. The response therefore tells the caller only that the service accepted the request. Reporting delivery would require separate evidence from the mail provider.

## Request examples

**`POST /monitor/fixture-7`** adds bytes to the daily counter.

```json
{"bandwidthBytes":1024}
```

**`POST /alert/fixture-7`** asks the service to attempt an alert for a user with recorded usage. The caller decides when to make this request.

```json
{"email":"fixture@example.invalid"}
```

## Local setup

Install the dependencies with `npm install` and start the service with `node app.js`. The port defaults to 3000 and can be set with `PORT`. Set `MONGO_USERNAME`, `MONGO_PASSWORD`, and `MONGO_DATABASE` for the MongoDB host configured in `app.js`. Set `EMAIL_USER` and `EMAIL_PASS` for the Nodemailer transport. Use environment variables and keep their values out of source control. Using a different MongoDB host requires updating the host in the source.

[CloudSnap’s pinned service code](https://github.com/Me-AU/usage-monitoring-microservice/blob/d7848afa77dd35f9e473ab3b086872813877ba3d/app.js) · [Team and architecture](https://github.com/Me-AU/CloudSnap)
