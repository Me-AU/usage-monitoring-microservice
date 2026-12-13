// Exercise the registered handlers in app.js without starting a server.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const routes = new Map();
const users = new Map();
const mail = [];
let day = 1;
let fail = false;
const operations = [];
const collection = {
  findOne: async ({ userId }) => users.get(userId) || null,
  insertOne: async user => users.set(user.userId, user),
  findOneAndUpdate: async ({ userId }, update) => {
    const user = users.get(userId);
    if (update.$set) Object.assign(user, update.$set);
    if (update.$inc) user.usageCount += update.$inc.usageCount;
    return { ...user };
  },
};
const providers = {
  express: Object.assign(() => ({
    use() {}, listen() {}, post: (pattern, handler) => routes.set(pattern, handler),
  }), { json() {} }),
  mongodb: { MongoClient: class {
    async connect() {}
    db() { return { collection: () => collection }; }
    async close() {}
  }},
  nodemailer: { createTransport: () => ({
    async sendMail(msg) {
      mail.push(msg);
      if (fail) throw new Error("mock delivery failure");
      return { response: "mock accepted" };
    }
  }) },
  dotenv: { config() {} },
};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, "app.js"), "utf8"), {
  require(name) { assert.ok(Object.hasOwn(providers, name)); return providers[name]; },
  process: { env: {} },
  Date: class extends Date { constructor() { super(2026, 0, day, 12); } },
  console: { log() {}, error: (...args) => operations.push(args.join(" ")) },
});

async function request(route, body, status, total, userId = "fixture-7") {
  const result = { code: 200, status(n) { this.code = n; return this; },
    json(data) { this.data = data; }};
  await routes.get("/" + route + "/:userId")({ params: { userId }, body }, result);
  assert.equal(result.code, status);
  assert.equal(result.data.success, status === 200);
  if (total !== undefined) {
    assert.equal(result.data.usageInfo.result.usageCount, total);
    assert.equal(users.get(userId).usageCount, total);
    assert.equal(users.get(userId).lastUpdated.getDate(), day);
    assert.equal(users.size, 1);
  }
  const detail = total !== undefined ? total + " bytes"
    : route === "monitor" ? "invalid input" : status === 404 ? "no attempt"
    : fail ? "mock rejected" : "mock accepted";
  console.log("Day", day, "POST /" + route + "/" + userId, JSON.stringify(body), "->", result.code, detail);
  return result.data;
}

(async function run() {
  await request("monitor", { bandwidthBytes: 1024 }, 200, 1024);
  await request("monitor", { bandwidthBytes: 512 }, 200, 1536);
  day++;
  await request("monitor", { bandwidthBytes: 128 }, 200, 128);
  await request("monitor", { bandwidthBytes: -1 }, 400);
  assert.equal(users.get("fixture-7").usageCount, 128);
  assert.equal(mail.length, 0);
  const body = { email: "fixture@example.invalid" };
  await request("alert", body, 404, undefined, "absent");
  assert.equal(mail.length, 0);
  const accepted = await request("alert", body, 200);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, body.email);
  assert.deepEqual(operations, ["User not found."]);
  fail = true;
  const rejected = await request("alert", body, 200);
  assert.deepEqual(rejected, accepted);
  assert.equal(mail.length, 2);
  assert.ok(operations.some(x => x.includes("mock delivery failure")));
  console.log("7 checks passed. A mail failure still produced HTTP 200.");
})().catch(err => { console.error(err); process.exitCode = 1; });
