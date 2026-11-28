const express = require("express");
const router = express.Router();

const fs = require("fs/promises");
const path = require("path");

const Product = require("../models/Product");
const Category = require("../models/Category");

const { protect, adminOnly } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

// =====================================
// HELPER: DELETE LOCAL PRODUCT IMAGES
// =====================================

async function deleteProductImages(images = []) {
    for (const image of images) {
        try {
            // Only delete files stored in the local uploads folder
            if (
                typeof image !== "string" ||
                !image.startsWith("/uploads/")
            ) {
                continue;
            }

            const filename = path.basename(image);
            const imagePath = path.join(
                __dirname,
                "../uploads",
                filename
            );

            await fs.unlink(imagePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error("Image cleanup error:", error.message);
            }
        }
    }
}

// =====================================
// HELPER: CLEAN UP NEWLY UPLOADED IMAGE
// =====================================

async function deleteUploadedFile(file) {
    if (!file) return;

    try {
        await fs.unlink(file.path);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Uploaded image cleanup error:", error.message);
        }
    }
}

// =====================================
// HELPER: PARSE PRODUCT DATA
// =====================================

function parseProductData(body) {
    const data = { ...body };

    if (typeof data.variations === "string") {
        try {
            data.variations = JSON.parse(data.variations);
        } catch {
            throw new Error("Invalid variations data.");
        }
    }

    if (typeof data.styleTags === "string") {
        try {
            data.styleTags = JSON.parse(data.styleTags);
        } catch {
            data.styleTags = data.styleTags
                .split(",")
                .map(tag => tag.trim())
                .filter(Boolean);
        }
    }

    if (typeof data.isFeatured === "string") {
        data.isFeatured = data.isFeatured === "true";
    }

    if (data.variations !== undefined) {
        if (!Array.isArray(data.variations)) {
            throw new Error("Variations must be an array.");
        }

        const combinations = new Set();

        data.variations = data.variations.map(variation => {
            const size = String(variation.size || "").trim();
            const color = String(variation.color || "").trim();

            if (!size || !color) {
                throw new Error(
                    "Every variation needs a size and color."
                );
            }

            if (
                variation.stock === "" ||
                variation.stock === null ||
                variation.stock === undefined ||
                String(variation.stock).trim() === ""
            ) {
                throw new Error("Stock is required.");
            }

            const stock = Number(variation.stock);

            if (!Number.isInteger(stock) || stock < 0) {
                throw new Error(
                    "Stock must be a whole number equal to or greater than zero."
                );
            }

            const combination =
                `${size.toLowerCase()}-${color.toLowerCase()}`;

            if (combinations.has(combination)) {
                throw new Error(
                    `Duplicate variation: ${size} / ${color}.`
                );
            }

            combinations.add(combination);

            return { size, color, stock };
        });
    }

    if (
        data.styleTags !== undefined &&
        !Array.isArray(data.styleTags)
    ) {
        throw new Error("Style tags must be an array.");
    }

    return data;
}

// =====================================
// HELPER: VALIDATE CATEGORY
// =====================================

async function validateCategory(categoryId) {
    if (!categoryId) {
        throw new Error("Please select a product category.");
    }

    if (!/^[a-fA-F0-9]{24}$/.test(String(categoryId))) {
        throw new Error("Invalid product category.");
    }

    const category = await Category.findOne({
        _id: categoryId,
        isActive: true
    });

    if (!category) {
        throw new Error(
            "Selected category does not exist or is inactive."
        );
    }

    return category;
}

// =====================================
// GET ALL PRODUCTS FOR ADMIN
// GET /api/products/admin/all
// =====================================

router.get("/admin/all", protect, adminOnly, async (req, res) => {
    try {
        const products = await Product.find()
            .populate("category", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: products.length,
            products
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve admin products.",
            error: error.message
        });
    }
});

// =====================================
// GET AVAILABLE PRODUCTS FOR CUSTOMERS
// GET /api/products
// =====================================

router.get("/", async (req, res) => {
    try {
        const products = await Product.find({
            status: "Available"
        })
            .populate("category", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: products.length,
            products
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve products.",
            error: error.message
        });
    }
});

// =====================================
// ADD PRODUCT
// POST /api/products
// ADMIN ONLY
// =====================================

router.post(
    "/",
    protect,
    adminOnly,
    upload.single("image"),
    async (req, res) => {
        try {
            const productData = parseProductData(req.body);

            if (
                !Array.isArray(productData.variations) ||
                productData.variations.length === 0
            ) {
                throw new Error(
                    "Please add at least one size and color variation."
                );
            }

            await validateCategory(productData.category);

            const product = await Product.create({
                name: productData.name,
                description: productData.description,
                category: productData.category,
                productType: productData.productType,
                price: productData.price,
                variations: productData.variations,

                images: req.file
                    ? [`/uploads/${req.file.filename}`]
                    : [],

                brand: productData.brand || "STWELVE COLLECTION",
                styleTags: productData.styleTags || [],
                status: productData.status || "Available",
                isFeatured: productData.isFeatured || false
            });

            const savedProduct = await Product.findById(product._id)
                .populate("category", "name");

            res.status(201).json({
                success: true,
                message: "Product added successfully!",
                product: savedProduct
            });
        } catch (error) {
            await deleteUploadedFile(req.file);

            res.status(400).json({
                success: false,
                message: "Unable to add product.",
                error: error.message
            });
        }
    }
);

// =====================================
// UPDATE PRODUCT
// PUT /api/products/:id
// ADMIN ONLY
// =====================================

router.put(
    "/:id",
    protect,
    adminOnly,
    upload.single("image"),
    async (req, res) => {
        let oldImages = [];

        try {
            if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
                throw new Error("Invalid product ID.");
            }

            const product = await Product.findById(req.params.id);

            if (!product) {
                await deleteUploadedFile(req.file);

                return res.status(404).json({
                    success: false,
                    message: "Product not found."
                });
            }

            const productData = parseProductData(req.body);

            // Validate category only when it is being changed
            if (productData.category !== undefined) {
                await validateCategory(productData.category);
            }

            // Do not allow an empty variation list
            if (
                productData.variations !== undefined &&
                productData.variations.length === 0
            ) {
                throw new Error(
                    "Please add at least one size and color variation."
                );
            }

            const allowedFields = [
                "name",
                "description",
                "category",
                "productType",
                "price",
                "variations",
                "brand",
                "styleTags",
                "status",
                "isFeatured"
            ];

            allowedFields.forEach(field => {
                if (productData[field] !== undefined) {
                    product[field] = productData[field];
                }
            });

            // Save the old images before replacing them
            if (req.file) {
                oldImages = [...product.images];

                product.images = [
                    `/uploads/${req.file.filename}`
                ];
            }

            await product.save();

            const updatedProduct = await Product.findById(product._id)
                .populate("category", "name");

            // Delete old images only after successful update
            if (req.file) {
                await deleteProductImages(oldImages);
            }

            res.status(200).json({
                success: true,
                message: "Product updated successfully!",
                product: updatedProduct
            });
        } catch (error) {
            await deleteUploadedFile(req.file);

            res.status(400).json({
                success: false,
                message: "Unable to update product.",
                error: error.message
            });
        }
    }
);

// =====================================
// DELETE PRODUCT
// DELETE /api/products/:id
// ADMIN ONLY
// PERMANENT DELETION
// =====================================

router.delete("/:id", protect, adminOnly, async (req, res) => {
    try {
        if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID."
            });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        const productImages = [...product.images];

        await Product.findByIdAndDelete(req.params.id);

        // Remove associated local image files
        await deleteProductImages(productImages);

        res.status(200).json({
            success: true,
            message: "Product deleted successfully!"
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete product.",
            error: error.message
        });
    }
});

module.exports = router;
