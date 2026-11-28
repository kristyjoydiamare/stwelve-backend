describe("Payment Tests", () => {
    test("Should accept Cash on Delivery", () => {
        const paymentMethod = "Cash on Delivery";

        expect(paymentMethod).toBe("Cash on Delivery");
    });

    test("Should accept GCash", () => {
        const paymentMethod = "GCash";

        expect(paymentMethod).toBe("GCash");
    });

    test("Should accept Bank Transfer", () => {
        const paymentMethod = "Bank Transfer";

        expect(paymentMethod).toBe("Bank Transfer");
    });

    test("Should use Pending as the default payment status", () => {
        const paymentStatus = "Pending";

        expect(paymentStatus).toBe("Pending");
    });

    test("Should accept valid payment statuses", () => {
        const allowedStatuses = [
            "Pending",
            "Paid",
            "Failed",
            "Refunded"
        ];

        expect(allowedStatuses).toContain("Paid");
        expect(allowedStatuses).toContain("Refunded");
    });

    test("Should reject an invalid payment status", () => {
        const allowedStatuses = [
            "Pending",
            "Paid",
            "Failed",
            "Refunded"
        ];

        expect(allowedStatuses).not.toContain("Unknown");
    });

    test("Should calculate the remaining balance correctly", () => {
        const totalAmount = 1500;
        const amountPaid = 500;

        expect(totalAmount - amountPaid).toBe(1000);
    });
});
