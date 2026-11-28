const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

class CartService {
    async getCart(customerId) {
        let cart = await Cart.findOne({ customer: customerId });

        if (!cart) {
            cart = await Cart.create({
                customer: customerId,
                items: []
            });
        }

        await cart.populate("items.product", "name price images status variations");

        return cart;
    }

    async addItem(customerId, productId, variationId, quantity) {
        this.validateIds(productId, variationId);
        this.validateQuantity(quantity);

        const product = await Product.findOne({
            _id: productId,
            status: "Available"
        });

        if (!product) {
            throw new Error("Product is unavailable.");
        }

        const variation = product.variations.id(variationId);

        if (!variation) {
            throw new Error("Product variation not found.");
        }

        const cart = await Cart.findOneAndUpdate(
            { customer: customerId },
            { $setOnInsert: { customer: customerId, items: [] } },
            { new: true, upsert: true }
        );

        const existingItem = cart.items.find(
            item =>
                item.product.toString() === productId &&
                item.variationId.toString() === variationId
        );

        const newQuantity = existingItem
            ? existingItem.quantity + quantity
            : quantity;

        if (newQuantity > 20) {
            throw new Error("Maximum quantity per variation is 20.");
        }

        if (newQuantity > variation.stock) {
            throw new Error(
                `Only ${variation.stock} items are available.`
            );
        }

        if (existingItem) {
            existingItem.quantity = newQuantity;
        } else {
            cart.items.push({
                product: productId,
                variationId,
                quantity
            });
        }

        await cart.save();

        return this.getCart(customerId);
    }

    async updateItem(customerId, itemId, quantity) {
        this.validateQuantity(quantity);

        const cart = await Cart.findOne({ customer: customerId });

        if (!cart) {
            throw new Error("Cart not found.");
        }

        const item = cart.items.id(itemId);

        if (!item) {
            throw new Error("Cart item not found.");
        }

        const product = await Product.findOne({
            _id: item.product,
            status: "Available"
        });

        if (!product) {
            throw new Error("Product is unavailable.");
        }

        const variation = product.variations.id(item.variationId);

        if (!variation || quantity > variation.stock) {
            throw new Error("Requested quantity exceeds available stock.");
        }

        item.quantity = quantity;

        await cart.save();

        return this.getCart(customerId);
    }

    async removeItem(customerId, itemId) {
        const cart = await Cart.findOne({ customer: customerId });

        if (!cart) {
            throw new Error("Cart not found.");
        }

        const item = cart.items.id(itemId);

        if (!item) {
            throw new Error("Cart item not found.");
        }

        item.deleteOne();

        await cart.save();

        return this.getCart(customerId);
    }

    async clearCart(customerId) {
        const cart = await Cart.findOneAndUpdate(
            { customer: customerId },
            { $set: { items: [] } },
            { new: true }
        );

        return cart || await Cart.create({
            customer: customerId,
            items: []
        });
    }

    validateIds(productId, variationId) {
        if (
            !mongoose.Types.ObjectId.isValid(productId) ||
            !mongoose.Types.ObjectId.isValid(variationId)
        ) {
            throw new Error("Invalid product or variation ID.");
        }
    }

    validateQuantity(quantity) {
        if (
            !Number.isInteger(Number(quantity)) ||
            Number(quantity) < 1 ||
            Number(quantity) > 20
        ) {
            throw new Error("Quantity must be between 1 and 20.");
        }
    }
}

module.exports = new CartService();
