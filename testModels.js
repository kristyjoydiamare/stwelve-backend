
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");

const User = require("./models/User");
const Product = require("./models/Product");
const Category = require("./models/Category");
const Inventory = require("./models/Inventory");
const Order = require("./models/Order");

const testModels = async () => {
    let user, category, product, inventory, order;

    try {
        await connectDB();

        console.log("\n===== TESTING DATABASE MODELS =====\n");

        // 1. Test User
        user = await User.create({
            name: "Test Customer",
            email: `test${Date.now()}@example.com`,
            password: "TEST_ONLY_PASSWORD"
        });

        console.log("1. User model: SUCCESS");

        // 2. Test Category
        const uniqueId = Date.now();

        category = await Category.create({
            name: `Test Tops ${uniqueId}`,
            slug: `test-tops-${uniqueId}`,
            description: "Test clothing category"
        });

        console.log("2. Category model: SUCCESS");

        // 3. Test Product
        product = await Product.create({
            name: "Test Oversized Shirt",
            description: "Test streetwear product",
            category: category._id,
            productType: "Tops",
            price: 750,
            styleTags: ["Streetwear", "Oversized"]
        });

        console.log("3. Product model: SUCCESS");

        // 4. Test Inventory
        inventory = await Inventory.create({
            product: product._id,
            size: "L",
            color: "Black",
            quantity: 10,
            lowStockThreshold: 5,
            sku: `TEST-${uniqueId}`
        });

        console.log("4. Inventory model: SUCCESS");

        // 5. Test Order
        order = await Order.create({
            orderNumber: `TEST-ORDER-${uniqueId}`,
            customer: user._id,

            items: [{
                product: product._id,
                productName: product.name,
                size: "L",
                color: "Black",
                quantity: 2,
                price: 750,
                subtotal: 1500
            }],

            shippingAddress: {
                fullName: "Test Customer",
                phone: "09123456789",
                address: "Test Street",
                city: "Iligan City",
                postalCode: "9200"
            },

            paymentMethod: "Cash on Delivery",
            totalAmount: 1500
        });

        console.log("5. Order model: SUCCESS");

        // Test model relationships
        const checkedProduct = await Product.findById(product._id)
            .populate("category");

        const checkedInventory = await Inventory.findById(inventory._id)
            .populate("product");

        const checkedOrder = await Order.findById(order._id)
            .populate("customer")
            .populate("items.product");

        if (!checkedProduct.category) {
            throw new Error("Product-Category relationship failed");
        }

        if (!checkedInventory.product) {
            throw new Error("Inventory-Product relationship failed");
        }

        if (!checkedOrder.customer || !checkedOrder.items[0].product) {
            throw new Error("Order relationships failed");
        }

        console.log("\nAll model relationships: SUCCESS");

    } catch (error) {
        console.error("\nTEST FAILED:", error.message);

    } finally {
        // Delete only the temporary test records
        try {
            if (order) await Order.deleteOne({ _id: order._id });
            if (inventory) await Inventory.deleteOne({ _id: inventory._id });
            if (product) await Product.deleteOne({ _id: product._id });
            if (category) await Category.deleteOne({ _id: category._id });
            if (user) await User.deleteOne({ _id: user._id });

            console.log("\nTemporary test records cleaned up.");
        } catch (cleanupError) {
            console.error("Cleanup error:", cleanupError.message);
        }

        await mongoose.disconnect();
        console.log("Database connection closed.");
    }
};

testModels();
