import { describe, expect, test } from "bun:test";
import { createOrderSchema } from "shared";

const validOrder = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jl. Merdeka nomor 10",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("menolak email yang tidak valid", () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      customerEmail: "ini-bukan-email",
    });

    expect(result.success).toBe(false);
  });

  test("menolak qty lebih dari 99", () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      items: [{ productId: 1, qty: 100 }],
    });

    expect(result.success).toBe(false);
  });

  test("menolak alamat yang kurang dari 10 karakter", () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      shippingAddress: "Pendek",
    });

    expect(result.success).toBe(false);
  });

  test("menghapus field harga tambahan dari client", () => {
    const result = createOrderSchema.parse({
      ...validOrder,
      items: [{ productId: 1, qty: 2, price: 999999 }],
    });

    expect(result.items[0]).toEqual({ productId: 1, qty: 2 });
  });
});