const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// AUTHENTICATE ANY LOGGED-IN USER
async function authenticateUser(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Account not found."
            });
        }

        req.user = user;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired login session."
        });
    }
}


// AUTHENTICATION MIDDLEWARE
async function authenticateAdmin(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Account not found."
            });
        }

        if (user.role !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator access required."
            });
        }

        req.user = user;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired login session."
        });
    }
}

// REGISTER
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please complete all required fields."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "Customer"
        });

        res.status(201).json({
            success: true,
            message: "Account registered successfully!",
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Registration failed.",
            error: error.message
        });
    }
});

// LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        res.status(200).json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                name: user.name,
                username: user.username || "",
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Login failed.",
            error: error.message
        });
    }
});

// GET ADMIN PROFILE
router.get("/profile", authenticateAdmin, async (req, res) => {
    try {
        res.status(200).json({
            success: true,
            user: {
                id: req.user._id,
                name: req.user.name,
                username: req.user.username || "",
                email: req.user.email,
                role: req.user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load profile."
        });
    }
});

// UPDATE ADMIN PROFILE
router.put("/profile", authenticateAdmin, async (req, res) => {
    try {
        const { name, username, email } = req.body;

        if (!name || !email || !username) {
            return res.status(400).json({
                success: false,
                message: "Name, username, and email are required."
            });
        }

        const normalizedName = name.trim();
        const normalizedUsername = username.trim().toLowerCase();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || !normalizedUsername || !normalizedEmail) {
            return res.status(400).json({
                success: false,
                message: "Please complete all profile fields."
            });
        }

        if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
            return res.status(400).json({
                success: false,
                message: "Username must be 3–30 characters and use only letters, numbers, dots, underscores, or hyphens."
            });
        }

        const existingUser = await User.findOne({
            _id: { $ne: req.user._id },
            $or: [
                { email: normalizedEmail },
                { username: normalizedUsername }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "That email or username is already in use."
            });
        }

        req.user.name = normalizedName;
        req.user.username = normalizedUsername;
        req.user.email = normalizedEmail;

        await req.user.save();

        res.status(200).json({
            success: true,
            message: "Profile updated successfully!",
            user: {
                id: req.user._id,
                name: req.user.name,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to update profile.",
            error: error.message
        });
    }
});

// CHANGE ADMIN PASSWORD
router.put("/change-password", authenticateAdmin, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Please enter your current and new password."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 6 characters."
            });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            req.user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Your current password is incorrect."
            });
        }

        req.user.password = await bcrypt.hash(newPassword, 10);
        await req.user.save();

        res.status(200).json({
            success: true,
            message: "Password changed successfully. Please log in again."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to change password."
        });
    }
});

// GET CUSTOMER PROFILE
router.get("/customer-profile", authenticateUser, async (req, res) => {
    try {
        res.status(200).json({
            success: true,
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone || "",
                address: req.user.address || "",
                city: req.user.city || "",
                postalCode: req.user.postalCode || "",
                role: req.user.role
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load customer profile."
        });
    }
});

// UPDATE CUSTOMER PROFILE
router.put("/customer-profile", authenticateUser, async (req, res) => {
    try {
        const { name, email, phone, address, city, postalCode } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required."
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || !normalizedEmail) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid name and email."
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail,
            _id: { $ne: req.user._id }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email is already being used."
            });
        }

        req.user.name = normalizedName;
        req.user.email = normalizedEmail;
        req.user.phone = phone || "";
        req.user.address = address || "";
        req.user.city = city || "";
        req.user.postalCode = postalCode || "";

        await req.user.save();

        res.status(200).json({
            success: true,
            message: "Customer profile updated successfully!",
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone,
                address: req.user.address,
                city: req.user.city,
                postalCode: req.user.postalCode,
                role: req.user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to update customer profile.",
            error: error.message
        });
    }
});

// CHANGE CUSTOMER PASSWORD
router.put("/customer-change-password", authenticateUser, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Please enter both passwords."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 6 characters."
            });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            req.user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        req.user.password = await bcrypt.hash(newPassword, 10);
        await req.user.save();

        res.status(200).json({
            success: true,
            message: "Password changed successfully. Please log in again."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to change customer password."
        });
    }
});

// LOGOUT
router.post("/logout", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Logout successful. Please remove your saved token."
    });
});

module.exports = router;
