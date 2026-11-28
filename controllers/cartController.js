const cartService = require("../services/cartService");

exports.getCart = async (req, res) => {
    try {
        const cart = await cartService.getCart(req.user.id);

        return res.status(200).json({
            success: true,
            cart
        });
    } catch (error) {
        console.error("GET CART ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve cart."
        });
    }
};

exports.addItem = async (req, res) => {
    try {
        const { productId, variationId, quantity } = req.body;

        const cart = await cartService.addItem(
            req.user.id,
            productId,
            variationId,
            Number(quantity)
        );

        return res.status(200).json({
            success: true,
            message: "Product added to cart.",
            cart
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

exports.updateItem = async (req, res) => {
    try {
        const cart = await cartService.updateItem(
            req.user.id,
            req.params.itemId,
            Number(req.body.quantity)
        );

        return res.status(200).json({
            success: true,
            message: "Cart quantity updated.",
            cart
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

exports.removeItem = async (req, res) => {
    try {
        const cart = await cartService.removeItem(
            req.user.id,
            req.params.itemId
        );

        return res.status(200).json({
            success: true,
            message: "Item removed from cart.",
            cart
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

exports.clearCart = async (req, res) => {
    try {
        const cart = await cartService.clearCart(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Cart cleared.",
            cart
        });
    } catch (error) {
        console.error("CLEAR CART ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to clear cart."
        });
    }
};
