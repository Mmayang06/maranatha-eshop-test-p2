import { describe, expect, test } from "bun:test";
import { adminPasswordMatches, adminToken } from "../../src/lib/auth";

describe("adminToken", () => {
  test("secret yang sama menghasilkan token yang sama", () => {
    expect(adminToken("secret-saya")).toBe(adminToken("secret-saya"));
  });

  test("secret yang berbeda menghasilkan token yang berbeda", () => {
    expect(adminToken("secret-saya")).not.toBe(adminToken("secret-lain"));
  });
});

describe("adminPasswordMatches", () => {
  test("mengembalikan true jika password cocok", () => {
    expect(adminPasswordMatches("password123", "password123")).toBe(true);
  });

  test("mengembalikan false jika password tidak cocok", () => {
    expect(adminPasswordMatches("password123", "password456")).toBe(false);
  });

  test("mengembalikan false tanpa error jika panjang password berbeda", () => {
    expect(adminPasswordMatches("pendek", "lebih-panjang")).toBe(false);
  });
});