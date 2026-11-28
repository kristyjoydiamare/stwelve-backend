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

// CREATE MAYA CHECKOUT SESSION
exports.createCheckout = async (order, customer) => {
    const publicKey = process.env.MAYA_PUBLIC_KEY;
    const frontendUrl = process.env.FRONTEND_URL;

    // VALIDATE ENVIRONMENT
    if (!["sandbox", "production"].includes(MAYA_ENVIRONMENT)) {
        throw new Error(
            "Invalid MAYA_ENVIRONMENT. Use sandbox or production."
        );
    }

    // VALIDATE CONFIGURATION
    if (!publicKey || !frontendUrl) {
        throw new Error(
            "Maya configuration is incomplete. Check your backend .env file."
        );
    }

    if (!order || !customer || !order._id) {
        throw new Error("Order or customer information is missing.");
    }

    // VALIDATE AMOUNT
    const amount = Number(order.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Invalid checkout amount.");
    }

    // VALIDATE FRONTEND URL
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
        throw new Error(
            "Production Maya checkout requires an HTTPS frontend URL."
        );
    }

    // GENERATE MAYA REQUEST REFERENCE NUMBER
    const requestReferenceNumber =
        `STW-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;

    // MAYA PUBLIC KEY AUTHENTICATION
    const authorization = Buffer.from(
        `${publicKey}:`
    ).toString("base64");

    // CHECKOUT REQUEST DATA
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
                    Authorization: `Basic ${authorization}`
                },

                body: JSON.stringify(checkoutData),

                signal: AbortSignal.timeout(REQUEST_TIMEOUT)
            }
        );

        const responseText = await response.text();

        try {
            result = responseText
                ? JSON.parse(responseText)
                : {};
        } catch {
            result = {};
        }

    } catch (error) {
        if (
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        ) {
            console.error("MAYA CHECKOUT REQUEST TIMED OUT.");

            throw new Error(
                "Maya checkout request timed out. Please check the payment status before trying again."
            );
        }

        console.error("MAYA CONNECTION ERROR:", error.message);

        throw new Error(
            "Unable to connect to Maya. Please try again later."
        );
    }

    // HANDLE MAYA API ERRORS
    if (!response.ok) {
        console.error(
            "MAYA CHECKOUT ERROR:",
            response.status,
            result.message || result.error || "Unknown Maya error"
        );

        throw new Error(
            result.message ||
            result.error ||
            "Unable to create a Maya checkout session."
        );
    }

    // VALIDATE MAYA RESPONSE
    if (!result.checkoutId || !result.redirectUrl) {
        console.error(
            "MAYA RETURNED AN INVALID CHECKOUT RESPONSE."
        );

        throw new Error(
            "Maya did not return a valid checkout session."
        );
    }

    // VALIDATE MAYA REDIRECT URL
    let checkoutUrl;

    try {
        checkoutUrl = new URL(result.redirectUrl);
    } catch {
        throw new Error("Maya returned an invalid checkout URL.");
    }

    if (checkoutUrl.protocol !== "https:") {
        throw new Error("Maya returned an insecure checkout URL.");
    }

    // RETURN CHECKOUT INFORMATION
    return {
        checkoutId: result.checkoutId,
        redirectUrl: checkoutUrl.toString(),
        requestReferenceNumber
    };
};
