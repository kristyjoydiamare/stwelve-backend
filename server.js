const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

// ==========================================
// ROUTE IMPORTS
// ==========================================

const authRoutes = require("./routes/authRoutes");
const protectedRoutes = require("./routes/protectedRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const mayaRoutes = require("./routes/mayaRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const cartRoutes = require("./routes/cartRoutes");
const couponRoutes = require("./routes/couponRoutes");
const aiRoutes = require("./routes/aiRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const stockReservationRoutes = require("./routes/stockReservationRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

// ==========================================
// EXPRESS APP
// ==========================================

const app = express();

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors());

app.use(express.json());

app.use((req, res, next) => {
    console.log(
        "INCOMING REQUEST:",
        req.method,
        req.originalUrl
    );

    next();
});

// ==========================================
// STATIC FILES
// ==========================================

app.use("/uploads", express.static("uploads"));

// ==========================================
// API ROUTES
// ==========================================

const API_ROUTES = [
    ["/auth", authRoutes],
    ["/protected", protectedRoutes],
    ["/dashboard", dashboardRoutes],
    ["/products", productRoutes],
    ["/orders", orderRoutes],
    ["/maya", mayaRoutes],
    ["/categories", categoryRoutes],
    ["/cart", cartRoutes],
    ["/coupons", couponRoutes],
    ["/ai", aiRoutes],
    ["/payments", paymentRoutes],
    ["/reservations", stockReservationRoutes],
    ["/notifications", notificationRoutes]
];

// VERSIONED API (NEW)
API_ROUTES.forEach(([path, router]) => {
    app.use(`/api/v1${path}`, router);
});

// ORIGINAL API (BACKWARD COMPATIBILITY)
API_ROUTES.forEach(([path, router]) => {
    app.use(`/api${path}`, router);
});

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Welcome to STWELVE COLLECTION API!",
        status: "Server is running",
        version: "v1"
    });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/v1/health", (req, res) => {
    res.json({
        success: true,
        message: "STWELVE COLLECTION backend is working!",
        version: "v1"
    });
});

// BACKWARD-COMPATIBLE HEALTH CHECK
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "STWELVE COLLECTION backend is working!"
    });
});
// ==========================================
// API VERSION ROOT
// ==========================================

app.get("/api/v1", (req, res) => {
    res.json({
        success: true,
        message: "Welcome to STWELVE COLLECTION API!",
        status: "Server is running",
        version: "v1"
    });
});
// ==========================================
// 404 API HANDLER
// ==========================================

app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
    console.error("SERVER ERROR:", err);

    res.status(err.status || 500).json({
        success: false,
        message:
            err.status && err.status < 500
                ? err.message
                : "Internal server error."
    });
});

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log("------------------------------------");
            console.log("STWELVE COLLECTION SERVER STARTED");
            console.log(`PORT: ${PORT}`);
            console.log("------------------------------------");
            console.log("VERSIONED API: /api/v1");
            console.log("LEGACY API: /api");
            console.log("HEALTH: /api/v1/health");
            console.log("------------------------------------");
        });

    } catch (error) {
        console.error(
            "FAILED TO START SERVER:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
