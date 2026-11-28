const aiService = require("../services/aiService");
// 1. PRODUCT RECOMMENDATIONS
exports.getRecommendations = async (req, res) => {
    try {
        const preferences = req.body?.preferences || req.query || {};

        const recommendations =
            await aiService.getRecommendations(preferences);

        return res.status(200).json({
            success: true,
            message: "Product recommendations generated successfully.",
            recommendations
        });
    } catch (error) {
        console.error("AI RECOMMENDATION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate recommendations."
        });
    }
};
// 2. AI OUTFIT GENERATOR
exports.generateOutfit = async (req, res) => {
    try {
        const preferences = req.body || {};

        const result = await aiService.generateOutfit(preferences);

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error("AI OUTFIT GENERATOR ERROR:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to generate an outfit."
        });
    }
};

// ==========================================
// 3. PERSONALIZED RECOMMENDATIONS
// ==========================================

exports.getPersonalizedRecommendations = async (req, res) => {
    try {
        const customerId = req.user?._id || req.user?.id;

        if (!customerId) {
            return res.status(401).json({
                success: false,
                message: "Please log in to get personalized recommendations."
            });
        }

        const result =
            await aiService.getPersonalizedRecommendations(customerId);

        return res.status(200).json({
            success: true,
            message: "Personalized recommendations generated successfully.",
            ...result
        });
    } catch (error) {
        console.error("PERSONALIZED AI ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate personalized recommendations."
        });
    }
};

// ==========================================
// 4. ADMIN SALES PREDICTION
// ==========================================

exports.getSalesPrediction = async (req, res) => {
    try {
        const prediction = await aiService.getSalesPrediction();

        return res.status(200).json({
            success: true,
            message: "Sales prediction generated successfully.",
            prediction
        });
    } catch (error) {
        console.error("AI SALES PREDICTION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate sales predictions."
        });
    }
};

// ==========================================
// 5. PRODUCT DESCRIPTION GENERATOR
// ==========================================

exports.generateDescription = async (req, res) => {
    try {
        const { productName, category, style } = req.body;

        if (!productName || !category) {
            return res.status(400).json({
                success: false,
                message: "Product name and category are required."
            });
        }

        const description =
            await aiService.generateDescription({
                productName,
                category,
                style
            });

        return res.status(200).json({
            success: true,
            description
        });
    } catch (error) {
        console.error("AI DESCRIPTION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate product description."
        });
    }
};
