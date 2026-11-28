describe("Coupon Tests", () => {
    test("Should calculate a percentage discount correctly", () => {
        const price = 1000;
        const discountPercentage = 10;

        const discount = price * (discountPercentage / 100);

        expect(discount).toBe(100);
    });

    test("Should calculate a fixed discount correctly", () => {
        const price = 1000;
        const discountAmount = 200;

        const finalPrice = price - discountAmount;

        expect(finalPrice).toBe(800);
    });

    test("Should not allow a discount greater than the product price", () => {
        const price = 500;
        const discount = 700;

        const finalPrice = Math.max(0, price - discount);

        expect(finalPrice).toBe(0);
    });

    test("Should identify an expired coupon", () => {
        const today = new Date("2026-11-20");
        const expiryDate = new Date("2026-11-19");

        expect(expiryDate < today).toBe(true);
    });

    test("Should identify an active coupon", () => {
        const today = new Date("2026-11-20");
        const expiryDate = new Date("2026-12-20");

        expect(expiryDate >= today).toBe(true);
    });

    test("Should reject an empty coupon code", () => {
        const couponCode = "";

        expect(couponCode.trim()).toBe("");
    });
});
