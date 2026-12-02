import { describe, expect, test } from "bun:test";
import type { Env } from "../../src/env";
import { createS3Presigner } from "../../src/lib/s3";

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "https://cdn.test",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("createS3Presigner", () => {
  test("menolak content type yang tidak diizinkan", async () => {
    const presigner = createS3Presigner(env);

    await expect(
      presigner.createPresignedUpload({
        filename: "dokumen.pdf",
        contentType: "application/pdf",
      }),
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
  });

  test("membuat public URL dengan key products/<uuid>-<nama>", async () => {
    const presigner = createS3Presigner(env);

    const result = await presigner.createPresignedUpload({
      filename: "foto.jpg",
      contentType: "image/jpeg",
    });

    expect(result.publicUrl).toMatch(
      /^https:\/\/cdn\.test\/products\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-foto\.jpg$/i,
    );
  });
});