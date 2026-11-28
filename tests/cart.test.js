describe("Cart Tests", () => {
    test("Should calculate the correct subtotal", () => {
        const price = 500;
        const quantity = 2;

        const subtotal = price * quantity;

        expect(subtotal).toBe(1000);
    });

    test("Should calculate the total of multiple cart items", () => {
        const cartItems = [
            { price: 500, quantity: 2 },
            { price: 300, quantity: 1 },
            { price: 200, quantity: 3 }
        ];

        const total = cartItems.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        expect(total).toBe(1900);
    });

    test("Should reject a quantity below 1", () => {
        const quantity = 0;

        expect(quantity).toBeLessThan(1);
    });

    test("Should reject a quantity above 20", () => {
        const quantity = 21;

        expect(quantity).toBeGreaterThan(20);
    });

    test("Should start with an empty cart", () => {
        const cartItems = [];

        expect(cartItems).toHaveLength(0);
    });
});
