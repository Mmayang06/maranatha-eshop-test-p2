import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { Env } from "../../src/env";
import {
  MEMBER_COOKIE,
  memberIdFromCookie,
  memberToken,
} from "../../src/lib/member-session";

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

function createTestApp() {
  const app = new Hono();

  app.get("/", (c) =>
    c.json({ memberId: memberIdFromCookie(c, env) }),
  );

  return app;
}

describe("memberToken", () => {
  test("secret dan id yang sama menghasilkan token yang sama", () => {
    expect(memberToken("test-secret", 42)).toBe(
      memberToken("test-secret", 42),
    );
  });
});

describe("memberIdFromCookie", () => {
  test("mengembalikan id member dari cookie yang valid", async () => {
    const token = memberToken(env.adminSessionSecret, 42);
    const app = createTestApp();

    const response = await app.request("/", {
      headers: { cookie: `${MEMBER_COOKIE}=${token}` },
    });

    expect(await response.json()).toEqual({ memberId: 42 });
  });

  test("mengembalikan null untuk cookie yang salah", async () => {
    const app = createTestApp();

    const response = await app.request("/", {
      headers: { cookie: `${MEMBER_COOKIE}=token-palsu` },
    });

    expect(await response.json()).toEqual({ memberId: null });
  });
});