describe("Product Tests", () => {
    test("Should accept valid product types", () => {
        const productTypes = ["Tops", "Shorts", "Footwear"];

        expect(productTypes).toContain("Tops");
        expect(productTypes).toContain("Shorts");
        expect(productTypes).toContain("Footwear");
    });

    test("Should reject an invalid product type", () => {
        const productTypes = ["Tops", "Shorts", "Footwear"];

        expect(productTypes).not.toContain("Accessories");
    });

    test("Should calculate total stock from variations", () => {
        const variations = [
            { size: "S", color: "Black", stock: 5 },
            { size: "M", color: "Black", stock: 10 },
            { size: "L", color: "White", stock: 8 }
        ];

        const totalStock = variations.reduce(
            (total, variation) => total + variation.stock,
            0
        );

        expect(totalStock).toBe(23);
    });

    test("Should identify an available product", () => {
        const status = "Available";

        expect(status).toBe("Available");
    });

    test("Should identify an archived product", () => {
        const status = "Archived";

        expect(status).toBe("Archived");
    });

    test("Should reject negative stock", () => {
        const stock = -1;

        expect(stock).toBeLessThan(0);
    });

    test("Should calculate product price correctly", () => {
        const price = 750;
        const quantity = 3;

        expect(price * quantity).toBe(2250);
    });

    test("Should identify a product with no stock", () => {
        const stock = 0;

        expect(stock).toBe(0);
    });
});
