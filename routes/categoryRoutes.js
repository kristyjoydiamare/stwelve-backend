const express = require("express");
const router = express.Router();

const Category = require("../models/Category");
const Product = require("../models/Product");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// GET ALL CATEGORIES
router.get("/", async (req, res) => {
    try {
        const categories = await Category.find().sort({ name: 1 });

        res.status(200).json({
            success: true,
            count: categories.length,
            categories
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve categories.",
            error: error.message
        });
    }
});

// ADD CATEGORY
router.post("/", protect, adminOnly, async (req, res) => {
    try {
        const { name, description } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const slug = name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        const category = await Category.create({
            name: name.trim(),
            slug,
            description: description || ""
        });

        res.status(201).json({
            success: true,
            message: "Category created successfully!",
            category
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.code === 11000
                ? "This category already exists."
                : "Unable to create category.",
            error: error.message
        });
    }
});

// UPDATE CATEGORY
router.put("/:id", protect, adminOnly, async (req, res) => {
    try {
        const { name, description } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const slug = name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        const category = await Category.findByIdAndUpdate(
            req.params.id,
            {
                name: name.trim(),
                slug,
                description: description || ""
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Category updated successfully!",
            category
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.code === 11000
                ? "This category name already exists."
                : "Unable to update category.",
            error: error.message
        });
    }
});

// DELETE CATEGORY
router.delete("/:id", protect, adminOnly, async (req, res) => {
    try {
        const category = await Category.findById(req.params.id);

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        // Prevent deleting categories assigned to products
        const assignedProduct = await Product.exists({
            category: req.params.id
        });

        if (assignedProduct) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete this category because it is assigned to existing products. Reassign those products first."
            });
        }

        await Category.findByIdAndDelete(req.params.id);

        res.status(200).json({
            success: true,
            message: "Category deleted successfully!"
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete category.",
            error: error.message
        });
    }
});

module.exports = router;
