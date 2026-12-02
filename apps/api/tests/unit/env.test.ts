import { describe, expect, test } from "bun:test";
import { envFromProcess } from "../../src/env";

const testEnv: Record<string, string> = {
  ADMIN_PASSWORD: "test-admin",
  ADMIN_SESSION_SECRET: "test-secret",
  SHIPPING_FLAT_FEE: "15000",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "PT Test",
  S3_BUCKET: "maranatha",
  S3_REGION: "ap-southeast-1",
  S3_ENDPOINT: "http://localhost:9000",
  S3_PUBLIC_BASE_URL: "https://cdn.test",
  S3_ACCESS_KEY_ID: "test-access-key",
  S3_SECRET_ACCESS_KEY: "test-secret-key",
};

function withTestEnv<T>(missingKey: string | undefined, run: () => T): T {
  const previousValues = new Map<string, string | undefined>();

  for (const [key, value] of Object.entries(testEnv)) {
    previousValues.set(key, process.env[key]);

    if (key === missingKey) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    return run();
  } finally {
    for (const [key, value] of previousValues) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

describe("envFromProcess", () => {
  test("membaca konfigurasi env lengkap", () => {
    const env = withTestEnv(undefined, () => envFromProcess());

    expect(env).toEqual({
      adminPassword: "test-admin",
      adminSessionSecret: "test-secret",
      shippingFlatFee: 15000,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "PT Test",
      s3Bucket: "maranatha",
      s3Region: "ap-southeast-1",
      s3Endpoint: "http://localhost:9000",
      s3PublicBaseUrl: "https://cdn.test",
      awsAccessKeyId: "test-access-key",
      awsSecretAccessKey: "test-secret-key",
    });
  });

  test("melempar error jika env wajib tidak ada", () => {
    expect(() =>
      withTestEnv("BANK_NAME", () => envFromProcess()),
    ).toThrow("env BANK_NAME is required");
  });
});