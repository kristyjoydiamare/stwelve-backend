const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        username: {
            type: String,
            trim: true,
            lowercase: true,
            unique: true,
            sparse: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true
        },

        phone: {
            type: String,
            default: "",
            trim: true
        },

        address: {
            type: String,
            default: "",
            trim: true
        },

        city: {
            type: String,
            default: "",
            trim: true
        },

        postalCode: {
            type: String,
            default: "",
            trim: true
        },

        role: {
            type: String,
            enum: ["Admin", "Customer"],
            default: "Customer"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
