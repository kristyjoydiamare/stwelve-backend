const jwt = require("jsonwebtoken");

describe("Authentication Tests", () => {
    const originalSecret = process.env.JWT_SECRET;

    beforeAll(() => {
        process.env.JWT_SECRET = "test_secret_key";
    });

    afterAll(() => {
        process.env.JWT_SECRET = originalSecret;
    });

    test("Should generate a valid JWT token", () => {
        const user = {
            id: "123456789012345678901234",
            role: "Customer"
        };

        const token = jwt.sign(user, process.env.JWT_SECRET, {
            expiresIn: "1h"
        });

        expect(typeof token).toBe("string");
        expect(token.length).toBeGreaterThan(0);
    });

    test("Should verify a valid JWT token", () => {
        const user = {
            id: "123456789012345678901234",
            role: "Customer"
        };

        const token = jwt.sign(user, process.env.JWT_SECRET);
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        expect(decoded.id).toBe(user.id);
        expect(decoded.role).toBe(user.role);
    });

    test("Should reject an invalid JWT token", () => {
        expect(() => {
            jwt.verify("invalid.token.value", process.env.JWT_SECRET);
        }).toThrow();
    });

    test("Should reject a token signed with another secret", () => {
        const token = jwt.sign(
            { id: "123456789012345678901234" },
            "another_secret"
        );

        expect(() => {
            jwt.verify(token, process.env.JWT_SECRET);
        }).toThrow();
    });
});
