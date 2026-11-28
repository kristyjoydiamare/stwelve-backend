const Product = require("../models/Product");
const Order = require("../models/Order");

// SHARED HELPERS
function normalize(value) {
    return String(value || "").trim().toLowerCase();
}

function getAvailableStock(product) {
    return (product.variations || []).reduce(
        (total, variation) => total + Number(variation.stock || 0),
        0
    );
}

function getAvailableColors(product) {
    return [
        ...new Set(
            (product.variations || [])
                .filter((variation) => Number(variation.stock) > 0)
                .map((variation) => normalize(variation.color))
                .filter(Boolean)
        )
    ];
}

function getAvailableProducts(products) {
    return products.filter(
        (product) =>
            product.status === "Available" &&
            getAvailableStock(product) > 0
    );
}

function scoreProduct(product, preferences = {}) {
    let score = 0;

    const tags = (product.styleTags || []).map(normalize);
    const preferredStyle = normalize(preferences.style);
    const preferredColor = normalize(preferences.color);
    const colors = getAvailableColors(product);

    if (preferredStyle && tags.includes(preferredStyle)) {
        score += 5;
    }

    if (
        preferredStyle &&
        tags.some((tag) => tag.includes(preferredStyle))
    ) {
        score += 2;
    }

    if (preferredColor && colors.includes(preferredColor)) {
        score += 5;
    }

    if (product.isFeatured) {
        score += 2;
    }

    return score;
}

// 1. PRODUCT RECOMMENDATIONS
exports.getRecommendations = async (preferences = {}) => {
    const filter = { status: "Available" };

    if (preferences.category) {
        filter.category = preferences.category;
    }

    if (preferences.productType) {
        filter.productType = preferences.productType;
    }

    if (preferences.maxPrice !== undefined) {
        const maxPrice = Number(preferences.maxPrice);

        if (Number.isFinite(maxPrice) && maxPrice >= 0) {
            filter.price = { $lte: maxPrice };
        }
    }

    const products = await Product.find(filter)
        .select(
            "name description price images productType category styleTags variations isFeatured status"
        )
        .lean();

    return getAvailableProducts(products)
        .sort(
            (a, b) =>
                scoreProduct(b, preferences) -
                scoreProduct(a, preferences)
        )
        .slice(0, 8);
};

// 2. AI OUTFIT GENERATOR
exports.generateOutfit = async (preferences = {}) => {
    const products = await Product.find({
        status: "Available",
        productType: { $in: ["Tops", "Shorts", "Footwear"] }
    })
        .select(
            "name description price images productType category styleTags variations isFeatured status"
        )
        .lean();

    const available = getAvailableProducts(products);

    const groups = {
        Tops: available.filter((p) => p.productType === "Tops"),
        Shorts: available.filter((p) => p.productType === "Shorts"),
        Footwear: available.filter((p) => p.productType === "Footwear")
    };

    if (!groups.Tops.length || !groups.Shorts.length || !groups.Footwear.length) {
        throw new Error(
            "Not enough available stock to create a complete outfit. Please check your Tops, Shorts, and Footwear inventory."
        );
    }

    const maxBudget =
        preferences.maxBudget !== undefined &&
        preferences.maxBudget !== ""
            ? Number(preferences.maxBudget)
            : Infinity;

    if (
        maxBudget !== Infinity &&
        (!Number.isFinite(maxBudget) || maxBudget < 0)
    ) {
        throw new Error("Please enter a valid outfit budget.");
    }

    const sortByScore = (items) =>
        [...items].sort(
            (a, b) =>
                scoreProduct(b, preferences) -
                scoreProduct(a, preferences)
        );

    const tops = sortByScore(groups.Tops).slice(0, 15);
    const shorts = sortByScore(groups.Shorts).slice(0, 15);
    const footwear = sortByScore(groups.Footwear).slice(0, 15);

    let bestOutfit = null;
    let bestScore = -Infinity;

    for (const top of tops) {
        for (const short of shorts) {
            for (const shoe of footwear) {
                const totalPrice =
                    Number(top.price) +
                    Number(short.price) +
                    Number(shoe.price);

                if (totalPrice > maxBudget) continue;

                const outfitScore =
                    scoreProduct(top, preferences) +
                    scoreProduct(short, preferences) +
                    scoreProduct(shoe, preferences);

                if (outfitScore > bestScore) {
                    bestScore = outfitScore;
                    bestOutfit = {
                        top,
                        shorts: short,
                        footwear: shoe,
                        totalPrice
                    };
                }
            }
        }
    }

    if (!bestOutfit) {
        throw new Error(
            "No complete outfit matches your budget. Try increasing your budget."
        );
    }

    return {
        outfit: bestOutfit,
        message: "Your STWELVE outfit has been generated!"
    };
};

// 3. AI PERSONALIZED SHOPPING
exports.getPersonalizedRecommendations = async (customerId) => {
    if (!customerId) {
        throw new Error("Customer account could not be identified.");
    }

    const orders = await Order.find({
        customer: customerId,
        orderStatus: { $ne: "Cancelled" }
    })
        .sort({ createdAt: -1 })
        .limit(30)
        .select("items createdAt")
        .lean();

    const purchasedProductIds = new Set();
    const categoryCounts = {};
    const typeCounts = {};
    const styleCounts = {};

    for (const order of orders) {
        for (const item of order.items || []) {
            if (item.product) {
                purchasedProductIds.add(String(item.product));
            }

            const product = await Product.findById(item.product)
                .select("category productType styleTags")
                .lean();

            if (!product) continue;

            if (product.category) {
                const categoryId = String(product.category);
                categoryCounts[categoryId] =
                    (categoryCounts[categoryId] || 0) + Number(item.quantity || 1);
            }

            if (product.productType) {
                typeCounts[product.productType] =
                    (typeCounts[product.productType] || 0) + Number(item.quantity || 1);
            }

            for (const tag of product.styleTags || []) {
                const key = normalize(tag);
                styleCounts[key] = (styleCounts[key] || 0) + 1;
            }
        }
    }

    const products = await Product.find({
        status: "Available"
    })
        .select(
            "name description price images productType category styleTags variations isFeatured status"
        )
        .lean();

    const available = getAvailableProducts(products).filter(
        (product) => !purchasedProductIds.has(String(product._id))
    );

    const recommendations = available.map((product) => {
        let score = scoreProduct(product);

        const categoryId = product.category
            ? String(product.category)
            : "";

        score += (categoryCounts[categoryId] || 0) * 2;
        score += (typeCounts[product.productType] || 0) * 2;

        for (const tag of product.styleTags || []) {
            score += styleCounts[normalize(tag)] || 0;
        }

        return { product, score };
    });

    recommendations.sort((a, b) => b.score - a.score);

    return {
        basedOnOrders: orders.length,
        recommendations: recommendations
            .slice(0, 8)
            .map((item) => item.product)
    };
};

// 4. AI SALES PREDICTION
exports.getSalesPrediction = async () => {
    const now = new Date();
    const currentPeriodStart = new Date(now);
    currentPeriodStart.setDate(currentPeriodStart.getDate() - 30);

    const previousPeriodStart = new Date(currentPeriodStart);
    previousPeriodStart.setDate(previousPeriodStart.getDate() - 30);

    const orders = await Order.find({
        orderStatus: { $nin: ["Cancelled"] },
        createdAt: { $gte: previousPeriodStart }
    })
        .select("items totalAmount createdAt orderStatus")
        .lean();

    const currentDemand = {};
    const previousDemand = {};
    let currentSales = 0;
    let previousSales = 0;

    for (const order of orders) {
        const orderDate = new Date(order.createdAt);
        const isCurrent = orderDate >= currentPeriodStart;

        if (isCurrent) {
            currentSales += Number(order.totalAmount || 0);
        } else {
            previousSales += Number(order.totalAmount || 0);
        }

        for (const item of order.items || []) {
            const productId = String(item.product || item.productName);
            const quantity = Number(item.quantity || 0);

            if (!productId || !quantity) continue;

            const target = isCurrent ? currentDemand : previousDemand;
            target[productId] = (target[productId] || 0) + quantity;
        }
    }

    const productIds = [
        ...new Set([
            ...Object.keys(currentDemand),
            ...Object.keys(previousDemand)
        ])
    ];

    const products = await Product.find({
        _id: { $in: productIds.filter((id) => /^[0-9a-fA-F]{24}$/.test(id)) }
    })
        .select("name price images productType variations")
        .lean();

    const productMap = new Map(
        products.map((product) => [String(product._id), product])
    );

    const predictions = productIds.map((id) => {
        const recent = currentDemand[id] || 0;
        const previous = previousDemand[id] || 0;

        // Simple trend-based estimate for the next 30 days.
        const predictedDemand = Math.max(
            0,
            Math.round(recent + (recent - previous) * 0.5)
        );

        const product = productMap.get(id);

        return {
            productId: id,
            productName: product?.name || "Product no longer available",
            productType: product?.productType || "Unknown",
            current30DayDemand: recent,
            previous30DayDemand: previous,
            predictedNext30DayDemand: predictedDemand,
            trend:
                predictedDemand > recent
                    ? "Increasing"
                    : predictedDemand < recent
                    ? "Decreasing"
                    : "Stable",
            availableStock: product ? getAvailableStock(product) : 0
        };
    });

    predictions.sort(
        (a, b) =>
            b.predictedNext30DayDemand - a.predictedNext30DayDemand
    );

    const growthRate =
        previousSales > 0
            ? ((currentSales - previousSales) / previousSales) * 100
            : null;

    return {
        period: "Last 30 days compared with the previous 30 days",
        currentSales: Number(currentSales.toFixed(2)),
        previousSales: Number(previousSales.toFixed(2)),
        salesGrowthPercentage:
            growthRate === null ? null : Number(growthRate.toFixed(2)),
        predictedNext30DaysSales: Number(
            (currentSales + (currentSales - previousSales) * 0.5).toFixed(2)
        ),
        products: predictions
    };
};
// 5. PRODUCT DESCRIPTION GENERATOR
exports.generateDescription = async ({
    productName,
    category,
    style
}) => {
    const name = String(productName || "").trim();
    const productCategory = String(category || "").trim();
    const productStyle = style
        ? String(style).trim()
        : "modern and versatile";

    return `${name} is a ${productCategory} piece from STWELVE COLLECTION. Designed with a ${productStyle} style, it is a versatile addition to your wardrobe.`;
};
