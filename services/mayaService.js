
const crypto = require("crypto");

const MAYA_ENVIRONMENT = process.env.MAYA_ENVIRONMENT || "sandbox";

const MAYA_BASE_URL =
    MAYA_ENVIRONMENT === "production"
        ? "https://pg.maya.ph"
        : "https://pg-sandbox.paymaya.com";

const REQUEST_TIMEOUT = 20000;

// BUILD PAYMENT REDIRECT URL
function createPaymentRedirectUrl(frontendOrigin, status, orderId) {
    const redirectUrl = new URL("/payment-result", frontendOrigin);

    redirectUrl.searchParams.set("status", status);
    redirectUrl.searchParams.set("orderId", orderId.toString());

    return redirectUrl.toString();
}

// MAYA PUBLIC KEY AUTHENTICATION
function getAuthorization() {
    const publicKey = process.env.MAYA_PUBLIC_KEY;

    if (!publicKey) {
        throw new Error("MAYA_PUBLIC_KEY is missing.");
    }

    return `Basic ${Buffer.from(`${publicKey}:`).toString("base64")}`;
}

// CREATE MAYA CHECKOUT SESSION
exports.createCheckout = async (order, customer) => {
    const frontendUrl = process.env.FRONTEND_URL;

    if (!["sandbox", "production"].includes(MAYA_ENVIRONMENT)) {
        throw new Error("Invalid MAYA_ENVIRONMENT.");
    }

    if (!frontendUrl) {
        throw new Error("FRONTEND_URL is missing.");
    }

    if (!order || !customer || !order._id) {
        throw new Error("Order or customer information is missing.");
    }

    const amount = Number(order.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Invalid checkout amount.");
    }

    let frontend;

    try {
        frontend = new URL(frontendUrl);
    } catch {
        throw new Error("Invalid FRONTEND_URL configuration.");
    }

    if (
        !["http:", "https:"].includes(frontend.protocol) ||
        frontend.username ||
        frontend.password
    ) {
        throw new Error("Invalid FRONTEND_URL configuration.");
    }

    if (
        MAYA_ENVIRONMENT === "production" &&
        frontend.protocol !== "https:"
    ) {
        throw new Error("Production Maya checkout requires HTTPS.");
    }

    const requestReferenceNumber =
        `STW-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;

    const checkoutData = {
        totalAmount: {
            value: amount.toFixed(2),
            currency: "PHP"
        },

        requestReferenceNumber,

        redirectUrl: {
            success: createPaymentRedirectUrl(
                frontend.origin,
                "success",
                order._id
            ),

            failure: createPaymentRedirectUrl(
                frontend.origin,
                "failure",
                order._id
            ),

            cancel: createPaymentRedirectUrl(
                frontend.origin,
                "cancel",
                order._id
            )
        }
    };

    let response;
    let result = {};

    try {
        response = await fetch(
            `${MAYA_BASE_URL}/checkout/v1/checkouts`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    Authorization: getAuthorization()
                },
                body: JSON.stringify(checkoutData),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT)
            }
        );

        const responseText = await response.text();

        try {
            result = responseText ? JSON.parse(responseText) : {};
        } catch {
            result = {};
        }

    } catch (error) {
        console.error("MAYA CHECKOUT CONNECTION ERROR:", error.message);

        throw new Error(
            "Unable to connect to Maya. Please try again later."
        );
    }

    if (!response.ok) {
        console.error("MAYA CHECKOUT ERROR:", response.status, result);

        throw new Error(
            result.message ||
            result.error ||
            "Unable to create a Maya checkout session."
        );
    }

    if (!result.checkoutId || !result.redirectUrl) {
        throw new Error("Maya returned an incomplete checkout response.");
    }

    let checkoutUrl;

    try {
        checkoutUrl = new URL(result.redirectUrl);
    } catch {
        throw new Error("Maya returned an invalid checkout URL.");
    }

    if (checkoutUrl.protocol !== "https:") {
        throw new Error("Maya returned an insecure checkout URL.");
    }

    return {
        checkoutId: result.checkoutId,
        redirectUrl: checkoutUrl.toString(),
        requestReferenceNumber
    };
};

// VERIFY MAYA CHECKOUT PAYMENT STATUS
exports.getCheckoutStatus = async (checkoutId) => {
    if (!checkoutId) {
        throw new Error("Maya checkout ID is missing.");
    }

    const response = await fetch(
        `${MAYA_BASE_URL}/payments/v1/payments/${encodeURIComponent(checkoutId)}/status`,
        {
            method: "GET",
            headers: {
                Accept: "application/json",
                Authorization: getAuthorization()
            },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT)
        }
    );

    const responseText = await response.text();

    let result = {};

    try {
        result = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error("Maya returned an invalid status response.");
    }

    if (!response.ok) {
        console.error(
            "MAYA STATUS API ERROR:",
            response.status,
            result
        );

        throw new Error(
            result.message ||
            result.error ||
            "Unable to verify payment status with Maya."
        );
    }

    const status = String(
        result.paymentStatus ||
        result.status ||
        ""
    ).toUpperCase();

    return {
        status,
        raw: result
    };
};
