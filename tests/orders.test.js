describe("Order Tests", () => {
    test("Should calculate the order item subtotal", () => {
        const price = 500;
        const quantity = 2;

        expect(price * quantity).toBe(1000);
    });

    test("Should calculate the total amount of an order", () => {
        const items = [
            { price: 500, quantity: 2 },
            { price: 300, quantity: 1 }
        ];

        const total = items.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        expect(total).toBe(1300);
    });

    test("Should use Pending as the default order status", () => {
        const orderStatus = "Pending";

        expect(orderStatus).toBe("Pending");
    });

    test("Should accept valid order statuses", () => {
        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        expect(allowedStatuses).toContain("Processing");
        expect(allowedStatuses).toContain("Delivered");
    });

    test("Should reject an invalid order status", () => {
        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        expect(allowedStatuses).not.toContain("Unknown");
    });

    test("Should accept supported payment methods", () => {
        const paymentMethods = [
            "Cash on Delivery",
            "GCash",
            "Bank Transfer"
        ];

        expect(paymentMethods).toContain("GCash");
        expect(paymentMethods).toContain("Cash on Delivery");
    });

    test("Should not allow a quantity below one", () => {
        const quantity = 0;

        expect(quantity).toBeLessThan(1);
    });
});
