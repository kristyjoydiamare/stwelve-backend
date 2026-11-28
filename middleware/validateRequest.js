const validateRequest = (schema) => {
    return (req, res, next) => {
        try {
            if (!schema || typeof schema !== "object") {
                return res.status(500).json({
                    success: false,
                    message: "Invalid validation schema."
                });
            }

            const errors = [];

            for (const [field, rules] of Object.entries(schema)) {
                const value = req.body[field];

                if (rules.required && (
                    value === undefined ||
                    value === null ||
                    String(value).trim() === ""
                )) {
                    errors.push(`${field} is required.`);
                    continue;
                }

                if (value === undefined || value === null) {
                    continue;
                }

                if (rules.type === "string" && typeof value !== "string") {
                    errors.push(`${field} must be a string.`);
                }

                if (rules.type === "number" && (
                    typeof value !== "number" ||
                    !Number.isFinite(value)
                )) {
                    errors.push(`${field} must be a valid number.`);
                }

                if (rules.minLength && typeof value === "string" &&
                    value.length < rules.minLength) {
                    errors.push(`${field} is too short.`);
                }

                if (rules.maxLength && typeof value === "string" &&
                    value.length > rules.maxLength) {
                    errors.push(`${field} is too long.`);
                }

                if (rules.min !== undefined &&
                    typeof value === "number" &&
                    value < rules.min) {
                    errors.push(`${field} is below the minimum value.`);
                }

                if (rules.max !== undefined &&
                    typeof value === "number" &&
                    value > rules.max) {
                    errors.push(`${field} exceeds the maximum value.`);
                }

                if (rules.enum && !rules.enum.includes(value)) {
                    errors.push(`${field} has an invalid value.`);
                }
            }

            if (errors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: "Validation failed.",
                    errors
                });
            }

            next();
        } catch (error) {
            console.error("VALIDATION ERROR:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to validate request."
            });
        }
    };
};

module.exports = validateRequest;
