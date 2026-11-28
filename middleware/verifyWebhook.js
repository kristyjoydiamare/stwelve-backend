const crypto = require("crypto");

const verifyWebhook = (req, res, next) => {
    try {
        const secret = process.env.WEBHOOK_SECRET;
        const signature = req.headers["x-webhook-signature"];

        if (!secret) {
            return res.status(500).json({
                success: false,
                message: "Webhook secret is not configured."
            });
        }

        if (!signature || !req.rawBody) {
            return res.status(401).json({
                success: false,
                message: "Missing webhook signature or raw request body."
            });
        }

        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(req.rawBody)
            .digest("hex");

        const received = Buffer.from(signature, "hex");
        const expected = Buffer.from(expectedSignature, "hex");

        if (
            received.length !== expected.length ||
            !crypto.timingSafeEqual(received, expected)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid webhook signature."
            });
        }

        next();
    } catch (error) {
        console.error("WEBHOOK VERIFICATION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify webhook."
        });
    }
};

module.exports = verifyWebhook;
